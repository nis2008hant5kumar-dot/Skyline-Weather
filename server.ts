import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { City, Country, State } from "country-state-city";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

interface GroundedSource {
  url: string;
  title?: string;
}

interface WeatherPayload {
  city: string;
  state?: string;
  country: string;
  temp: number;
  tempMin: number;
  tempMax: number;
  feelsLike: number;
  humidity: number;
  weather: string;
  iconCode?: string;
  windSpeed: number;
  windDeg?: number;
  pressure?: number;
  visibility?: number;
  clouds?: number;
  sunrise?: number;
  sunset?: number;
  coord?: { lat: number; lon: number };
  source: "openweathermap" | "google_search";
  sources?: GroundedSource[];
}

interface ForecastSlot {
  dt: number;
  timeLabel: string;
  temp: number;
  humidity: number;
  windSpeed: number;
  weather: string;
  pop: number;
}

interface ForecastPayload {
  city: string;
  available: boolean;
  items: ForecastSlot[];
}

interface BriefPayload {
  city: string;
  summary: string;
  outlook: string;
  advisory: string;
  airQualityNote: string;
  practicalTip: string;
  sources: GroundedSource[];
  generatedAt: string;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const weatherCache = new Map<string, CacheEntry<WeatherPayload>>();
const forecastCache = new Map<string, CacheEntry<ForecastPayload>>();
const briefCache = new Map<string, CacheEntry<BriefPayload>>();

function getOpenWeatherKey(): string | null {
  const raw = process.env.OPENWEATHER_API_KEY?.trim();
  if (!raw) return null;
  const key = raw.replace(/^["']|["']$/g, "").trim();
  if (
    !key ||
    key === "MY_OPENWEATHER_API_KEY" ||
    key.startsWith("[PASTE") ||
    key.length < 10
  ) {
    return null;
  }
  return key;
}

function extractGroundedSources(interaction: { steps?: Array<Record<string, unknown>> }): GroundedSource[] {
  const seen = new Set<string>();
  const sources: GroundedSource[] = [];
  for (const step of interaction.steps ?? []) {
    if (step && step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (
          block &&
          typeof block === "object" &&
          (block as { type?: string }).type === "text" &&
          Array.isArray((block as { annotations?: unknown[] }).annotations)
        ) {
          for (const ann of (block as { annotations: Array<Record<string, unknown>> }).annotations) {
            if (
              ann &&
              ann.type === "url_citation" &&
              typeof ann.url === "string" &&
              ann.url.startsWith("http") &&
              !seen.has(ann.url)
            ) {
              seen.add(ann.url);
              sources.push({
                url: ann.url,
                title: typeof ann.title === "string" ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return sources.slice(0, 6);
}

function parseJsonObject<T>(rawText: string | undefined): T | null {
  if (!rawText) return null;
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(candidate.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

function toFiniteNumber(val: unknown, fallback: number): number {
  const num = typeof val === "number" ? val : Number(val);
  return Number.isFinite(num) ? Math.round(num * 10) / 10 : fallback;
}

function summarizeError(err: unknown): string {
  if (err instanceof Error) {
    return err.message.split("\n")[0].slice(0, 220);
  }
  return String(err).split("\n")[0].slice(0, 220);
}

function mapGeminiError(err: unknown): { status: number; message: string; code: string } {
  const text = err instanceof Error ? err.message : String(err);
  if (/OpenWeatherMap.*(?:401|403|Invalid API key)/i.test(text)) {
    return {
      status: 503,
      code: "OWM_AUTH_ERROR",
      message: "OpenWeatherMap authentication failed. Please check OPENWEATHER_API_KEY in Settings > Secrets.",
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(text)) {
    return {
      status: 503,
      code: "AUTH_ERROR",
      message: "Weather search authentication failed. Please check GEMINI_API_KEY or OPENWEATHER_API_KEY in Settings > Secrets.",
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(text)) {
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      message: "Search-grounded brief quota is currently reached. Please wait a moment and click Retry Outlook, or select a billing-enabled key in Settings > Secrets.",
    };
  }
  return {
    status: 502,
    code: "UPSTREAM_ERROR",
    message: "Unable to fetch live weather right now. Please try again in a moment.",
  };
}

let briefRateLimitUntil = 0;
const BRIEF_COOLDOWN_MS = 60 * 1000;

interface GeoResult {
  name: string;
  lat: number;
  lon: number;
  country: string;
  state?: string;
}

function normalizeText(value: string | undefined): string {
  return (value || "").trim().toLowerCase();
}

function parseOptionalCoord(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

async function fetchDirectGeocode(
  query: string,
  apiKey: string
): Promise<GeoResult[]> {
  const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(query)}&limit=5&appid=${encodeURIComponent(apiKey)}`;
  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`OpenWeatherMap Geocoding HTTP ${response.status}: ${body.slice(0, 140)}`);
  }
  const data = (await response.json()) as unknown;
  if (!Array.isArray(data)) return [];
  return data
    .filter(
      (item): item is GeoResult =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as GeoResult).lat === "number" &&
        typeof (item as GeoResult).lon === "number"
    )
    .map((item) => ({
      name: item.name || query,
      lat: item.lat,
      lon: item.lon,
      country: (item.country || "").toUpperCase(),
      state: typeof item.state === "string" ? item.state : undefined,
    }));
}

async function fetchReverseGeocode(
  lat: number,
  lon: number,
  apiKey: string
): Promise<GeoResult | null> {
  try {
    const url = `https://api.openweathermap.org/geo/1.0/reverse?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&limit=1&appid=${encodeURIComponent(apiKey)}`;
    const response = await fetch(url);
    if (!response.ok) return null;
    const data = (await response.json()) as unknown;
    if (!Array.isArray(data) || data.length === 0) return null;
    const first = data[0] as Partial<GeoResult>;
    if (typeof first.lat !== "number" || typeof first.lon !== "number") return null;
    return {
      name: first.name || "",
      lat: first.lat,
      lon: first.lon,
      country: (first.country || "").toUpperCase(),
      state: typeof first.state === "string" ? first.state : undefined,
    };
  } catch {
    return null;
  }
}

function pickBestGeoMatch(
  results: GeoResult[],
  city: string,
  state?: string,
  countryCode?: string
): GeoResult | null {
  if (results.length === 0) return null;
  const targetCity = normalizeText(city);
  const targetState = normalizeText(state);
  const targetCountry = normalizeText(countryCode);

  let pool = results;
  if (targetCountry) {
    const inCountry = results.filter((r) => normalizeText(r.country) === targetCountry);
    if (inCountry.length > 0) {
      pool = inCountry;
    }
  }

  if (targetState) {
    const exactState = pool.find((r) => normalizeText(r.state) === targetState);
    if (exactState) return exactState;
    const partialState = pool.find(
      (r) =>
        normalizeText(r.state).includes(targetState) ||
        targetState.includes(normalizeText(r.state))
    );
    if (partialState && normalizeText(partialState.state).length > 0) {
      return partialState;
    }
  }

  const exactName = pool.find((r) => normalizeText(r.name) === targetCity);
  return exactName || pool[0];
}

const COUNTRY_NAME_TO_CAPITAL: Record<string, { city: string; state?: string; country: string }> = {
  india: { city: "New Delhi", state: "Delhi", country: "IN" },
  usa: { city: "Washington", state: "District of Columbia", country: "US" },
  "united states": { city: "Washington", state: "District of Columbia", country: "US" },
  "united states of america": { city: "Washington", state: "District of Columbia", country: "US" },
  uk: { city: "London", state: "England", country: "GB" },
  "united kingdom": { city: "London", state: "England", country: "GB" },
  england: { city: "London", state: "England", country: "GB" },
  japan: { city: "Tokyo", country: "JP" },
  canada: { city: "Ottawa", state: "Ontario", country: "CA" },
  australia: { city: "Canberra", state: "Australian Capital Territory", country: "AU" },
  germany: { city: "Berlin", country: "DE" },
  france: { city: "Paris", country: "FR" },
  italy: { city: "Rome", country: "IT" },
  spain: { city: "Madrid", country: "ES" },
  brazil: { city: "Brasilia", country: "BR" },
  china: { city: "Beijing", country: "CN" },
  russia: { city: "Moscow", country: "RU" },
  uae: { city: "Dubai", country: "AE" },
  "united arab emirates": { city: "Abu Dhabi", country: "AE" },
  singapore: { city: "Singapore", country: "SG" },
  iceland: { city: "Reykjavik", country: "IS" },
  nepal: { city: "Kathmandu", country: "NP" },
  pakistan: { city: "Islamabad", country: "PK" },
  bangladesh: { city: "Dhaka", country: "BD" },
  "sri lanka": { city: "Colombo", country: "LK" },
};

async function resolveLocationToCoords(
  city: string,
  apiKey: string,
  state?: string,
  countryCode?: string,
  fallbackLat?: number | null,
  fallbackLon?: number | null
): Promise<GeoResult | null> {
  const cleanCityInput = city.trim();
  const mappedCountry = COUNTRY_NAME_TO_CAPITAL[cleanCityInput.toLowerCase()];
  const cleanCity = mappedCountry && !state ? mappedCountry.city : cleanCityInput;
  const cleanState = state?.trim() || (mappedCountry ? mappedCountry.state || "" : "");
  const cleanCountry =
    countryCode?.trim().toUpperCase() || (mappedCountry ? mappedCountry.country : "");

  const queries: string[] = [];
  if (cleanCountry) {
    queries.push(`${cleanCity},${cleanCountry}`);
    if (cleanState) {
      queries.push(`${cleanCity},${cleanState},${cleanCountry}`);
    }
  } else if (cleanState) {
    queries.push(`${cleanCity},${cleanState}`);
  }
  queries.push(cleanCity);

  for (const q of queries) {
    const results = await fetchDirectGeocode(q, apiKey);
    if (results.length > 0) {
      const match = pickBestGeoMatch(results, cleanCity, cleanState, cleanCountry);
      if (match) {
        // When a country filter is explicitly requested on a specific city+country query, avoid returning a wrong country silently
        if (cleanCountry && q !== cleanCity && match.country && match.country !== cleanCountry) {
          continue;
        }
        return {
          ...match,
          state: match.state || (cleanState || undefined),
          country: match.country || cleanCountry,
        };
      }
    }
  }

  // Last-resort coordinate fallback when chosen directly from the Country → State → City dataset
  if (fallbackLat !== null && fallbackLat !== undefined && fallbackLon !== null && fallbackLon !== undefined) {
    const rev = await fetchReverseGeocode(fallbackLat, fallbackLon, apiKey);
    return {
      name: cleanCity || rev?.name || "Selected Location",
      lat: fallbackLat,
      lon: fallbackLon,
      country: cleanCountry || rev?.country || "",
      state: cleanState || rev?.state || undefined,
    };
  }

  return null;
}

async function fetchWeatherByCoords(
  lat: number,
  lon: number,
  apiKey: string,
  preferredMeta?: { name?: string; state?: string; country?: string }
): Promise<WeatherPayload> {
  const url = `https://api.openweathermap.org/data/2.5/weather?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&units=metric&appid=${encodeURIComponent(apiKey)}`;
  const [weatherResponse, reverseGeo] = await Promise.all([
    fetch(url),
    preferredMeta?.name && preferredMeta?.country
      ? Promise.resolve(null)
      : fetchReverseGeocode(lat, lon, apiKey),
  ]);

  if (!weatherResponse.ok) {
    const body = await weatherResponse.text().catch(() => "");
    throw new Error(`OpenWeatherMap HTTP ${weatherResponse.status}: ${body.slice(0, 160)}`);
  }

  const json = (await weatherResponse.json()) as {
    name?: string;
    sys?: { country?: string; sunrise?: number; sunset?: number };
    coord?: { lat?: number; lon?: number };
    clouds?: { all?: number };
    main?: {
      temp?: number;
      temp_min?: number;
      temp_max?: number;
      feels_like?: number;
      humidity?: number;
      pressure?: number;
    };
    weather?: Array<{ description?: string; icon?: string }>;
    wind?: { speed?: number; deg?: number };
    visibility?: number;
  };

  const temp = toFiniteNumber(json.main?.temp, 0);
  const resolvedCity =
    reverseGeo?.name || preferredMeta?.name || json.name || "Unknown Location";
  const resolvedState = reverseGeo?.state || preferredMeta?.state || undefined;
  const resolvedCountry =
    reverseGeo?.country || preferredMeta?.country || json.sys?.country || "";

  return {
    city: resolvedCity,
    state: resolvedState,
    country: resolvedCountry,
    temp,
    tempMin: toFiniteNumber(json.main?.temp_min, temp),
    tempMax: toFiniteNumber(json.main?.temp_max, temp),
    feelsLike: toFiniteNumber(json.main?.feels_like, temp),
    humidity: Math.round(toFiniteNumber(json.main?.humidity, 50)),
    weather: json.weather?.[0]?.description || "clear sky",
    iconCode:
      typeof json.weather?.[0]?.icon === "string"
        ? json.weather[0].icon
        : undefined,
    windSpeed: toFiniteNumber(json.wind?.speed, 0),
    windDeg:
      typeof json.wind?.deg === "number" && Number.isFinite(json.wind.deg)
        ? Math.round(json.wind.deg)
        : undefined,
    pressure: typeof json.main?.pressure === "number" ? json.main.pressure : undefined,
    visibility: typeof json.visibility === "number" ? Math.round(json.visibility / 100) / 10 : undefined,
    clouds: typeof json.clouds?.all === "number" ? json.clouds.all : undefined,
    sunrise: typeof json.sys?.sunrise === "number" ? json.sys.sunrise : undefined,
    sunset: typeof json.sys?.sunset === "number" ? json.sys.sunset : undefined,
    coord: {
      lat: Math.round((json.coord?.lat ?? lat) * 100) / 100,
      lon: Math.round((json.coord?.lon ?? lon) * 100) / 100,
    },
    source: "openweathermap",
    sources: [
      {
        url: "https://openweathermap.org/",
        title: "OpenWeatherMap REST API",
      },
    ],
  };
}

async function fetchForecastByCoords(
  lat: number,
  lon: number,
  fallbackCityName: string,
  apiKey: string
): Promise<ForecastPayload> {
  const url = `https://api.openweathermap.org/data/2.5/forecast?lat=${encodeURIComponent(String(lat))}&lon=${encodeURIComponent(String(lon))}&appid=${encodeURIComponent(apiKey)}&units=metric&cnt=8`;
  const response = await fetch(url);
  if (!response.ok) {
    return { city: fallbackCityName, available: false, items: [] };
  }
  const json = (await response.json()) as {
    city?: { name?: string };
    list?: Array<{
      dt?: number;
      dt_txt?: string;
      main?: { temp?: number; humidity?: number };
      wind?: { speed?: number };
      weather?: Array<{ description?: string }>;
      pop?: number;
    }>;
  };
  const items: ForecastSlot[] = (json.list ?? []).slice(0, 6).map((entry) => {
    const dt = typeof entry.dt === "number" ? entry.dt : 0;
    const rawTime = typeof entry.dt_txt === "string" ? entry.dt_txt.slice(11, 16) : "";
    return {
      dt,
      timeLabel: rawTime || (dt ? new Date(dt * 1000).toISOString().slice(11, 16) : "—"),
      temp: toFiniteNumber(entry.main?.temp, 0),
      humidity: Math.round(toFiniteNumber(entry.main?.humidity, 50)),
      windSpeed: toFiniteNumber(entry.wind?.speed, 0),
      weather: entry.weather?.[0]?.description || "clear",
      pop: Math.round((typeof entry.pop === "number" ? entry.pop : 0) * 100),
    };
  });
  return {
    city: json.city?.name || fallbackCityName,
    available: items.length > 0,
    items,
  };
}

async function fetchFromGeminiSearch(city: string): Promise<WeatherPayload | { notFound: true }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("API_KEY_INVALID: GEMINI_API_KEY is not configured on the server.");
  }

  const prompt = `Search for the exact current, live weather right now in "${city}".
Respond ONLY with a single valid JSON object (no surrounding commentary, no markdown headings).

If "${city}" is not a real city, town, or recognizable geographic place, respond with:
{"found": false}

Otherwise respond with:
{
  "found": true,
  "city": "Official city name",
  "country": "Two-letter ISO country code (e.g. GB, US, IN, JP, IS, AE)",
  "temp": number (current temperature in Celsius),
  "tempMin": number (today's low temperature in Celsius),
  "tempMax": number (today's high temperature in Celsius),
  "feelsLike": number (current feels-like temperature in Celsius),
  "humidity": number (relative humidity percentage 0-100),
  "weather": "concise lowercase weather description (e.g. clear sky, light rain, heavy snow, partly cloudy, thunderstorm)",
  "windSpeed": number (wind speed in meters per second m/s; convert km/h by dividing by 3.6, mph by multiplying by 0.44704),
  "pressure": number (atmospheric pressure in hPa, optional),
  "visibility": number (visibility in km, optional)
}`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    tools: [{ type: "google_search" }],
    store: false,
  });

  const parsed = parseJsonObject<{
    found?: boolean;
    city?: string;
    country?: string;
    temp?: number;
    tempMin?: number;
    tempMax?: number;
    feelsLike?: number;
    humidity?: number;
    weather?: string;
    windSpeed?: number;
    pressure?: number;
    visibility?: number;
  }>(interaction.output_text);

  if (!parsed) {
    throw new Error("Could not parse structured weather response from Google Search.");
  }

  if (parsed.found === false) {
    return { notFound: true };
  }

  const temp = toFiniteNumber(parsed.temp, 18);
  const sources = extractGroundedSources(interaction as unknown as { steps?: Array<Record<string, unknown>> });

  return {
    city: typeof parsed.city === "string" && parsed.city.trim() ? parsed.city.trim() : city,
    country: typeof parsed.country === "string" ? parsed.country.trim().toUpperCase().slice(0, 3) : "",
    temp,
    tempMin: toFiniteNumber(parsed.tempMin, temp - 2),
    tempMax: toFiniteNumber(parsed.tempMax, temp + 2),
    feelsLike: toFiniteNumber(parsed.feelsLike, temp),
    humidity: Math.max(0, Math.min(100, Math.round(toFiniteNumber(parsed.humidity, 55)))),
    weather: typeof parsed.weather === "string" && parsed.weather.trim()
      ? parsed.weather.trim().toLowerCase()
      : "partly cloudy",
    windSpeed: Math.max(0, toFiniteNumber(parsed.windSpeed, 2.5)),
    pressure: typeof parsed.pressure === "number" && Number.isFinite(parsed.pressure)
      ? Math.round(parsed.pressure)
      : undefined,
    visibility: typeof parsed.visibility === "number" && Number.isFinite(parsed.visibility)
      ? Math.round(parsed.visibility * 10) / 10
      : undefined,
    source: "google_search",
    sources,
  };
}

async function fetchWeatherBrief(
  city: string,
  country: string,
  tempLabel: string,
  condition: string
): Promise<BriefPayload> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("API_KEY_INVALID: GEMINI_API_KEY is not configured on the server.");
  }

  const location = country ? `${city}, ${country}` : city;
  const prompt = `Search for today's live weather advisories, air quality, UV index, and 24-hour forecast for ${location} (current snapshot: ${tempLabel}, ${condition}).
Respond ONLY with a single valid JSON object with concise, accurate plain-English strings (1-2 short sentences each, no markdown formatting):
{
  "summary": "Brief plain-language snapshot of current conditions and comfort level.",
  "outlook": "What to expect over the next 12 to 24 hours (rain chances, temperature swings, wind).",
  "advisory": "Any active weather alerts or watches right now, or explicitly state if none are active.",
  "airQualityNote": "Current air quality / UV context reported today.",
  "practicalTip": "One practical tip for clothing, commuting, or outdoor plans."
}`;

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    input: prompt,
    tools: [{ type: "google_search" }],
    store: false,
  });

  const parsed = parseJsonObject<{
    summary?: string;
    outlook?: string;
    advisory?: string;
    airQualityNote?: string;
    practicalTip?: string;
  }>(interaction.output_text);

  const sources = extractGroundedSources(interaction as unknown as { steps?: Array<Record<string, unknown>> });

  if (!parsed) {
    return {
      city: location,
      summary: (interaction.output_text || `Live weather snapshot for ${location}.`).slice(0, 320),
      outlook: "Check cited forecast sources below for detailed hourly updates.",
      advisory: "No structured advisory returned.",
      airQualityNote: "Air quality details available via linked local weather reports.",
      practicalTip: "Plan clothing layers around the current high/low temperature swing.",
      sources,
      generatedAt: new Date().toISOString(),
    };
  }

  return {
    city: location,
    summary: parsed.summary || `Current conditions in ${location}: ${condition}.`,
    outlook: parsed.outlook || "See cited sources for the full hourly forecast.",
    advisory: parsed.advisory || "No active weather advisories reported.",
    airQualityNote: parsed.airQualityNote || "Air quality data not reported right now.",
    practicalTip: parsed.practicalTip || "Dress comfortably for local wind and humidity.",
    sources,
    generatedAt: new Date().toISOString(),
  };
}

const app = express();
app.use(express.json());

// Cascading location endpoints backed by country-state-city (fast & offline-safe)
const cachedCountries = Country.getAllCountries()
  .map((c) => ({
    name: c.name,
    isoCode: c.isoCode,
    flag: c.flag || "",
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

app.get("/api/locations/countries", (_req, res) => {
  res.json(cachedCountries);
});

app.get("/api/locations/states", (req, res) => {
  const countryCode =
    typeof req.query.country === "string"
      ? req.query.country.trim().toUpperCase()
      : "";
  if (!countryCode || countryCode.length > 3) {
    res.status(400).json({ error: "Valid country ISO code is required." });
    return;
  }
  const states = State.getStatesOfCountry(countryCode)
    .map((s) => ({
      name: s.name,
      isoCode: s.isoCode,
      countryCode: s.countryCode,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  res.json(states);
});

app.get("/api/locations/cities", (req, res) => {
  const countryCode =
    typeof req.query.country === "string"
      ? req.query.country.trim().toUpperCase()
      : "";
  const stateCode =
    typeof req.query.state === "string" ? req.query.state.trim() : "";

  if (!countryCode || countryCode.length > 3) {
    res.status(400).json({ error: "Valid country ISO code is required." });
    return;
  }

  const rawCities = stateCode
    ? City.getCitiesOfState(countryCode, stateCode)
    : City.getCitiesOfCountry(countryCode) ?? [];

  const cities = rawCities
    .map((c) => ({
      name: c.name,
      stateCode: c.stateCode,
      countryCode: c.countryCode,
      latitude: c.latitude ? Number(c.latitude) : undefined,
      longitude: c.longitude ? Number(c.longitude) : undefined,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  res.json(cities);
});

app.get("/api/weather", async (req, res) => {
  const rawCity = typeof req.query.city === "string" ? req.query.city.trim() : "";
  const rawState = typeof req.query.state === "string" ? req.query.state.trim() : "";
  const rawCountry =
    typeof req.query.country === "string" ? req.query.country.trim().toUpperCase() : "";
  const queryLat = parseOptionalCoord(req.query.lat);
  const queryLon = parseOptionalCoord(req.query.lon);
  const forceRefresh = req.query.refresh === "1";

  const hasCoordsOnly =
    queryLat !== null &&
    queryLon !== null &&
    rawCity.length === 0;

  if (!hasCoordsOnly && (rawCity.length < 2 || rawCity.length > 100)) {
    res.status(400).json({
      error: "Please enter a valid city name (at least 2 characters) or provide coordinates.",
    });
    return;
  }

  const cacheKey = hasCoordsOnly
    ? `coord:${queryLat!.toFixed(2)},${queryLon!.toFixed(2)}`
    : `${rawCity.toLowerCase()}|${rawState.toLowerCase()}|${rawCountry}`;

  const cached = weatherCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  try {
    const owmKey = getOpenWeatherKey();
    let result: WeatherPayload | { notFound: true };

    if (owmKey) {
      if (hasCoordsOnly) {
        result = await fetchWeatherByCoords(queryLat!, queryLon!, owmKey);
      } else {
        const resolved = await resolveLocationToCoords(
          rawCity,
          owmKey,
          rawState || undefined,
          rawCountry || undefined,
          queryLat,
          queryLon
        );
        if (!resolved) {
          result = { notFound: true };
        } else {
          result = await fetchWeatherByCoords(resolved.lat, resolved.lon, owmKey, {
            name: resolved.name,
            state: resolved.state,
            country: resolved.country,
          });
        }
      }
    } else {
      const searchLabel = hasCoordsOnly
        ? `${queryLat!.toFixed(3)}, ${queryLon!.toFixed(3)}`
        : [rawCity, rawState, rawCountry].filter(Boolean).join(", ");
      result = await fetchFromGeminiSearch(searchLabel);
    }

    if ("notFound" in result) {
      const displayTarget = [rawCity, rawState, rawCountry].filter(Boolean).join(", ");
      res.status(404).json({
        error: `No weather data found for "${displayTarget || rawCity}". Please verify the location and try again.`,
      });
      return;
    }

    weatherCache.set(cacheKey, {
      data: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    res.json(result);
  } catch (err) {
    const mapped = mapGeminiError(err);
    console.warn(`[GET /api/weather] HTTP ${mapped.status}: ${summarizeError(err)}`);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

app.get("/api/forecast", async (req, res) => {
  const rawCity = typeof req.query.city === "string" ? req.query.city.trim() : "";
  const rawState = typeof req.query.state === "string" ? req.query.state.trim() : "";
  const rawCountry =
    typeof req.query.country === "string" ? req.query.country.trim().toUpperCase() : "";
  const queryLat = parseOptionalCoord(req.query.lat);
  const queryLon = parseOptionalCoord(req.query.lon);
  const forceRefresh = req.query.refresh === "1";

  const hasCoords = queryLat !== null && queryLon !== null;
  if (!hasCoords && (rawCity.length < 2 || rawCity.length > 100)) {
    res.status(400).json({ error: "City or coordinates are required." });
    return;
  }

  const cacheKey = hasCoords
    ? `coord:${queryLat!.toFixed(2)},${queryLon!.toFixed(2)}`
    : `${rawCity.toLowerCase()}|${rawState.toLowerCase()}|${rawCountry}`;

  const cached = forecastCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  const owmKey = getOpenWeatherKey();
  if (!owmKey) {
    res.json({ city: rawCity || "Selected Location", available: false, items: [] });
    return;
  }

  try {
    let lat = queryLat;
    let lon = queryLon;
    let label = rawCity || "Selected Location";

    if (lat === null || lon === null) {
      const resolved = await resolveLocationToCoords(
        rawCity,
        owmKey,
        rawState || undefined,
        rawCountry || undefined
      );
      if (!resolved) {
        res.json({ city: label, available: false, items: [] });
        return;
      }
      lat = resolved.lat;
      lon = resolved.lon;
      label = resolved.name;
    }

    const forecast = await fetchForecastByCoords(lat, lon, label, owmKey);
    forecastCache.set(cacheKey, {
      data: forecast,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    res.json(forecast);
  } catch (err) {
    console.warn(`[GET /api/forecast] ${summarizeError(err)}`);
    res.json({ city: rawCity || "Selected Location", available: false, items: [] });
  }
});

app.get("/api/weather-brief", async (req, res) => {
  const rawCity = typeof req.query.city === "string" ? req.query.city.trim() : "";
  const rawCountry = typeof req.query.country === "string" ? req.query.country.trim() : "";
  const rawTemp = typeof req.query.temp === "string" ? req.query.temp.trim() : "";
  const rawCondition = typeof req.query.condition === "string" ? req.query.condition.trim() : "";
  const forceRefresh = req.query.refresh === "1";

  if (rawCity.length < 2 || rawCity.length > 100) {
    res.status(400).json({ error: "City parameter is required." });
    return;
  }

  const cacheKey = `${rawCity.toLowerCase()}|${rawCountry.toLowerCase()}`;
  const cached = briefCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    res.json(cached.data);
    return;
  }

  if (!forceRefresh && Date.now() < briefRateLimitUntil) {
    res.status(429).json({
      code: "QUOTA_EXCEEDED",
      error: "Search-grounded brief quota is currently reached. Please wait a moment and click Retry Outlook, or select a billing-enabled key in Settings > Secrets.",
    });
    return;
  }

  try {
    const brief = await fetchWeatherBrief(
      rawCity,
      rawCountry,
      rawTemp || "current",
      rawCondition || "current conditions"
    );
    briefRateLimitUntil = 0;
    briefCache.set(cacheKey, {
      data: brief,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    res.json(brief);
  } catch (err) {
    const mapped = mapGeminiError(err);
    if (mapped.status === 429) {
      briefRateLimitUntil = Date.now() + BRIEF_COOLDOWN_MS;
    }
    console.warn(`[GET /api/weather-brief] HTTP ${mapped.status}: ${summarizeError(err)}`);
    res.status(mapped.status).json({ error: mapped.message, code: mapped.code });
  }
});

// Ensure API routes always respond with JSON (never HTML fallback pages)
app.all("/api/*", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith("/api/")) {
    console.error("[API unhandled error]:", err);
    res.status(500).json({ error: "Internal server error." });
    return;
  }
  next(err);
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Skyline Weather server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
