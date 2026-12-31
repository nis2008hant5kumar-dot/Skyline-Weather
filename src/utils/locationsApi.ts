import type { CityOption, CountryOption, StateOption } from "../types/weather";

let cachedCountriesPromise: Promise<CountryOption[]> | null = null;
const cachedStatesMap = new Map<string, StateOption[]>();
const cachedCitiesMap = new Map<string, CityOption[]>();

// Compact offline fallback used only when /api/locations/* is temporarily unreachable
const FALLBACK_COUNTRIES: CountryOption[] = [
  { name: "Australia", isoCode: "AU", flag: "🇦🇺" },
  { name: "Bangladesh", isoCode: "BD", flag: "🇧🇩" },
  { name: "Brazil", isoCode: "BR", flag: "🇧🇷" },
  { name: "Canada", isoCode: "CA", flag: "🇨🇦" },
  { name: "China", isoCode: "CN", flag: "🇨🇳" },
  { name: "France", isoCode: "FR", flag: "🇫🇷" },
  { name: "Germany", isoCode: "DE", flag: "🇩🇪" },
  { name: "Iceland", isoCode: "IS", flag: "🇮🇸" },
  { name: "India", isoCode: "IN", flag: "🇮🇳" },
  { name: "Italy", isoCode: "IT", flag: "🇮🇹" },
  { name: "Japan", isoCode: "JP", flag: "🇯🇵" },
  { name: "Nepal", isoCode: "NP", flag: "🇳🇵" },
  { name: "Pakistan", isoCode: "PK", flag: "🇵🇰" },
  { name: "Russia", isoCode: "RU", flag: "🇷🇺" },
  { name: "Singapore", isoCode: "SG", flag: "🇸🇬" },
  { name: "Spain", isoCode: "ES", flag: "🇪🇸" },
  { name: "Sri Lanka", isoCode: "LK", flag: "🇱🇰" },
  { name: "United Arab Emirates", isoCode: "AE", flag: "🇦🇪" },
  { name: "United Kingdom", isoCode: "GB", flag: "🇬🇧" },
  { name: "United States", isoCode: "US", flag: "🇺🇸" },
];

const FALLBACK_STATES: Record<string, StateOption[]> = {
  IN: [
    { name: "Bihar", isoCode: "BR", countryCode: "IN" },
    { name: "Delhi", isoCode: "DL", countryCode: "IN" },
    { name: "Karnataka", isoCode: "KA", countryCode: "IN" },
    { name: "Maharashtra", isoCode: "MH", countryCode: "IN" },
    { name: "Tamil Nadu", isoCode: "TN", countryCode: "IN" },
    { name: "West Bengal", isoCode: "WB", countryCode: "IN" },
  ],
  US: [
    { name: "California", isoCode: "CA", countryCode: "US" },
    { name: "Florida", isoCode: "FL", countryCode: "US" },
    { name: "Illinois", isoCode: "IL", countryCode: "US" },
    { name: "New York", isoCode: "NY", countryCode: "US" },
    { name: "Texas", isoCode: "TX", countryCode: "US" },
    { name: "Washington", isoCode: "WA", countryCode: "US" },
  ],
  GB: [
    { name: "England", isoCode: "ENG", countryCode: "GB" },
    { name: "Scotland", isoCode: "SCT", countryCode: "GB" },
    { name: "Wales", isoCode: "WLS", countryCode: "GB" },
  ],
  JP: [
    { name: "Osaka", isoCode: "27", countryCode: "JP" },
    { name: "Tokyo", isoCode: "13", countryCode: "JP" },
  ],
  CA: [
    { name: "British Columbia", isoCode: "BC", countryCode: "CA" },
    { name: "Ontario", isoCode: "ON", countryCode: "CA" },
    { name: "Quebec", isoCode: "QC", countryCode: "CA" },
  ],
  AU: [
    { name: "New South Wales", isoCode: "NSW", countryCode: "AU" },
    { name: "Victoria", isoCode: "VIC", countryCode: "AU" },
  ],
};

const FALLBACK_CITIES: Record<string, CityOption[]> = {
  "IN|BR": [
    { name: "Patna", stateCode: "BR", countryCode: "IN", latitude: 25.59, longitude: 85.14 },
    { name: "Gaya", stateCode: "BR", countryCode: "IN", latitude: 24.8, longitude: 85.0 },
    { name: "Muzaffarpur", stateCode: "BR", countryCode: "IN", latitude: 26.12, longitude: 85.39 },
  ],
  "IN|DL": [
    { name: "New Delhi", stateCode: "DL", countryCode: "IN", latitude: 28.61, longitude: 77.21 },
  ],
  "IN|KA": [
    { name: "Bengaluru", stateCode: "KA", countryCode: "IN", latitude: 12.97, longitude: 77.59 },
  ],
  "IN|MH": [
    { name: "Mumbai", stateCode: "MH", countryCode: "IN", latitude: 19.08, longitude: 72.88 },
    { name: "Pune", stateCode: "MH", countryCode: "IN", latitude: 18.52, longitude: 73.86 },
  ],
  "IN|TN": [
    { name: "Chennai", stateCode: "TN", countryCode: "IN", latitude: 13.08, longitude: 80.27 },
  ],
  "IN|WB": [
    { name: "Kolkata", stateCode: "WB", countryCode: "IN", latitude: 22.57, longitude: 88.36 },
  ],
  "US|NY": [
    { name: "New York", stateCode: "NY", countryCode: "US", latitude: 40.71, longitude: -74.01 },
  ],
  "US|CA": [
    { name: "Los Angeles", stateCode: "CA", countryCode: "US", latitude: 34.05, longitude: -118.24 },
    { name: "San Francisco", stateCode: "CA", countryCode: "US", latitude: 37.77, longitude: -122.42 },
  ],
  "US|WA": [
    { name: "Seattle", stateCode: "WA", countryCode: "US", latitude: 47.61, longitude: -122.33 },
  ],
  "GB|ENG": [
    { name: "London", stateCode: "ENG", countryCode: "GB", latitude: 51.51, longitude: -0.13 },
    { name: "Manchester", stateCode: "ENG", countryCode: "GB", latitude: 53.48, longitude: -2.24 },
  ],
  "GB|SCT": [
    { name: "Edinburgh", stateCode: "SCT", countryCode: "GB", latitude: 55.95, longitude: -3.19 },
  ],
  "JP|13": [
    { name: "Tokyo", stateCode: "13", countryCode: "JP", latitude: 35.68, longitude: 139.69 },
  ],
  "AE|": [
    { name: "Dubai", stateCode: "", countryCode: "AE", latitude: 25.2, longitude: 55.27 },
    { name: "Abu Dhabi", stateCode: "", countryCode: "AE", latitude: 24.45, longitude: 54.38 },
  ],
  "IS|": [
    { name: "Reykjavik", stateCode: "", countryCode: "IS", latitude: 64.15, longitude: -21.94 },
  ],
  "SG|": [
    { name: "Singapore", stateCode: "", countryCode: "SG", latitude: 1.35, longitude: 103.82 },
  ],
};

async function fetchJsonWithRetry<T>(url: string): Promise<T | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("application/json")) {
        return (await res.json()) as T;
      }
      if (
        attempt < 2 &&
        (res.status === 502 || res.status === 503 || res.status === 504 || res.status === 429)
      ) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, 450 * (attempt + 1))
        );
        continue;
      }
      return null;
    } catch {
      if (attempt < 2) {
        await new Promise((resolve) =>
          window.setTimeout(resolve, 450 * (attempt + 1))
        );
        continue;
      }
      return null;
    }
  }
  return null;
}

export async function fetchCountries(): Promise<CountryOption[]> {
  if (cachedCountriesPromise) {
    return cachedCountriesPromise;
  }

  cachedCountriesPromise = (async () => {
    const fromApi = await fetchJsonWithRetry<CountryOption[]>(
      "/api/locations/countries"
    );
    if (Array.isArray(fromApi) && fromApi.length > 0) {
      return fromApi;
    }
    // Allow a fresh API attempt on next mount if backend was briefly down
    cachedCountriesPromise = null;
    return FALLBACK_COUNTRIES;
  })();

  return cachedCountriesPromise;
}

export async function fetchStates(countryCode: string): Promise<StateOption[]> {
  const iso = countryCode.trim().toUpperCase();
  if (!iso) return [];

  const cached = cachedStatesMap.get(iso);
  if (cached) return cached;

  const fromApi = await fetchJsonWithRetry<StateOption[]>(
    `/api/locations/states?country=${encodeURIComponent(iso)}`
  );
  if (Array.isArray(fromApi)) {
    cachedStatesMap.set(iso, fromApi);
    return fromApi;
  }

  return FALLBACK_STATES[iso] ?? [];
}

export async function fetchCities(
  countryCode: string,
  stateCode?: string
): Promise<CityOption[]> {
  const iso = countryCode.trim().toUpperCase();
  const state = (stateCode || "").trim();
  if (!iso) return [];

  const key = `${iso}|${state}`;
  const cached = cachedCitiesMap.get(key);
  if (cached) return cached;

  const params = new URLSearchParams({ country: iso });
  if (state) params.set("state", state);

  const fromApi = await fetchJsonWithRetry<CityOption[]>(
    `/api/locations/cities?${params.toString()}`
  );
  if (Array.isArray(fromApi)) {
    cachedCitiesMap.set(key, fromApi);
    return fromApi;
  }

  return FALLBACK_CITIES[key] ?? [];
}
