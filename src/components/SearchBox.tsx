import { useState, type FormEvent, type ChangeEvent } from "react";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import CircularProgress from "@mui/material/CircularProgress";
import SearchIcon from "@mui/icons-material/Search";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import type { WeatherInfo, WeatherQuery } from "../types/weather";

interface SearchBoxProps {
  onWeatherSuccess: (info: WeatherInfo) => void;
  onWeatherError: (message: string | null) => void;
  onLoadingChange: (loading: boolean) => void;
  onUseCurrentLocation: () => void;
  loading: boolean;
  locating: boolean;
  activeCountryCode?: string;
  activeCountryName?: string;
  filterByActiveCountry?: boolean;
}

export async function getWeatherInfo(
  input: string | WeatherQuery,
  forceRefresh = false
): Promise<WeatherInfo> {
  const queryObj: WeatherQuery =
    typeof input === "string" ? { city: input.trim() } : input;

  const params = new URLSearchParams();
  if (queryObj.city?.trim()) params.set("city", queryObj.city.trim());
  if (queryObj.state?.trim()) params.set("state", queryObj.state.trim());
  if (queryObj.country?.trim()) params.set("country", queryObj.country.trim().toUpperCase());
  if (typeof queryObj.lat === "number" && Number.isFinite(queryObj.lat)) {
    params.set("lat", String(queryObj.lat));
  }
  if (typeof queryObj.lon === "number" && Number.isFinite(queryObj.lon)) {
    params.set("lon", String(queryObj.lon));
  }
  if (forceRefresh) params.set("refresh", "1");

  const url = `/api/weather?${params.toString()}`;

  let response: Response | null = null;
  let lastNetworkError: unknown = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      const contentType = response.headers.get("content-type") || "";
      const isTransientGateway =
        (response.status === 502 ||
          response.status === 503 ||
          response.status === 504) &&
        !contentType.includes("application/json");
      if (isTransientGateway && attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
        continue;
      }
      break;
    } catch (networkError) {
      lastNetworkError = networkError;
      if (attempt === 0) {
        await new Promise((resolve) => window.setTimeout(resolve, 900));
        continue;
      }
    }
  }

  if (!response) {
    console.error("Network failure while fetching weather data:", lastNetworkError);
    throw new Error(
      "Network connection failed while contacting the weather service. Please check your connection and try again."
    );
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      response.status >= 500
        ? "The weather service is starting up or temporarily unavailable. Please try again in a moment."
        : "Received an unexpected response from the weather service. Please refresh the page."
    );
  }

  let data: Record<string, unknown> = {};
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch (parseError) {
    console.error("Failed to parse weather JSON response:", parseError);
    throw new Error("Received an unreadable response from the weather server.");
  }

  if (!response.ok) {
    const label =
      [queryObj.city, queryObj.state, queryObj.country]
        .filter(Boolean)
        .join(", ") ||
      (typeof queryObj.lat === "number" && typeof queryObj.lon === "number"
        ? "your current location"
        : "that location");
    const serverMessage =
      typeof data.error === "string"
        ? data.error
        : response.status === 404
        ? `Weather API endpoint returned 404 for ${label}. Make sure the /api serverless functions are deployed and OPENWEATHER_API_KEY is set.`
        : `Weather request failed (HTTP ${response.status}).`;
    throw new Error(serverMessage);
  }

  const coordObj =
    data.coord && typeof data.coord === "object"
      ? (data.coord as { lat?: unknown; lon?: unknown })
      : undefined;

  const sanitized: WeatherInfo = {
    city: typeof data.city === "string" ? data.city : queryObj.city || "Unknown Location",
    state: typeof data.state === "string" && data.state.trim() ? data.state : undefined,
    country: typeof data.country === "string" ? data.country : "",
    temp: typeof data.temp === "number" ? data.temp : Number(data.temp),
    tempMin: typeof data.tempMin === "number" ? data.tempMin : Number(data.tempMin),
    tempMax: typeof data.tempMax === "number" ? data.tempMax : Number(data.tempMax),
    feelsLike:
      typeof data.feelsLike === "number" ? data.feelsLike : Number(data.temp),
    humidity: typeof data.humidity === "number" ? data.humidity : Number(data.humidity),
    weather: typeof data.weather === "string" ? data.weather : "clear sky",
    iconCode: typeof data.iconCode === "string" ? data.iconCode : undefined,
    windSpeed:
      typeof data.windSpeed === "number" ? data.windSpeed : Number(data.windSpeed || 0),
    windDeg:
      typeof data.windDeg === "number" && Number.isFinite(data.windDeg)
        ? data.windDeg
        : undefined,
    pressure: typeof data.pressure === "number" ? data.pressure : undefined,
    visibility: typeof data.visibility === "number" ? data.visibility : undefined,
    clouds: typeof data.clouds === "number" ? data.clouds : undefined,
    sunrise: typeof data.sunrise === "number" ? data.sunrise : undefined,
    sunset: typeof data.sunset === "number" ? data.sunset : undefined,
    coord:
      coordObj &&
      typeof coordObj.lat === "number" &&
      typeof coordObj.lon === "number"
        ? { lat: coordObj.lat, lon: coordObj.lon }
        : undefined,
    source:
      data.source === "openweathermap" ? "openweathermap" : "google_search",
    sources: Array.isArray(data.sources)
      ? (data.sources as Array<{ url: string; title?: string }>)
      : [],
  };

  return sanitized;
}

export default function SearchBox({
  onWeatherSuccess,
  onWeatherError,
  onLoadingChange,
  onUseCurrentLocation,
  loading,
  locating,
  activeCountryCode,
  activeCountryName,
  filterByActiveCountry = false,
}: SearchBoxProps) {
  const [city, setCity] = useState("");
  const [touched, setTouched] = useState(false);

  const trimmed = city.trim();
  const isOnlyWhitespace = city.length > 0 && trimmed.length === 0;
  const isTooShort = trimmed.length > 0 && trimmed.length < 2;
  const showValidationError =
    (touched && trimmed.length === 0) || isOnlyWhitespace || isTooShort;

  const helperMessage = isOnlyWhitespace
    ? "City name cannot be only spaces."
    : isTooShort
    ? "Please enter at least 2 characters."
    : touched && trimmed.length === 0
    ? "Please enter a city name."
    : filterByActiveCountry && activeCountryName
    ? `Filtering searches to ${activeCountryName}.`
    : "";

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    setCity(event.target.value);
    if (!touched && event.target.value.length > 0) {
      setTouched(true);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);

    if (trimmed.length < 2) {
      return;
    }

    onWeatherError(null);
    onLoadingChange(true);

    try {
      const info = await getWeatherInfo({
        city: trimmed,
        country: filterByActiveCountry ? activeCountryCode : undefined,
      });
      onWeatherSuccess(info);
      setCity("");
      setTouched(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to fetch weather for that location.";
      onWeatherError(message);
    } finally {
      onLoadingChange(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="w-full">
      <div className="flex flex-col md:flex-row md:items-end gap-3 w-full">
        {/* Static label above input — zero notch/border overlap */}
        <div className="flex-1 min-w-0">
          <label htmlFor="city-search-input" className="field-label">
            Search city
          </label>
          <TextField
            id="city-search-input"
            hiddenLabel
            placeholder={
              filterByActiveCountry && activeCountryName
                ? `Search a city in ${activeCountryName}`
                : "e.g. Patna, Tokyo, Reykjavik, Dubai"
            }
            variant="outlined"
            size="small"
            fullWidth
            value={city}
            onChange={handleChange}
            onBlur={() => {
              if (city.length > 0) setTouched(true);
            }}
            error={showValidationError}
            disabled={loading}
            slotProps={{
              htmlInput: {
                autoComplete: "off",
              },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon fontSize="small" color="inherit" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{
              "& .MuiOutlinedInput-root": {
                height: 42,
              },
            }}
          />
        </div>

        <div className="flex items-stretch gap-2.5 shrink-0">
          <Button
            type="submit"
            variant="contained"
            color="primary"
            disabled={loading || isOnlyWhitespace || isTooShort}
            startIcon={
              loading && !locating ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
            sx={{
              height: 42,
              minHeight: 42,
              minWidth: { sm: 132 },
              flex: { xs: 1, sm: "none" },
              whiteSpace: "nowrap",
            }}
          >
            {loading && !locating ? "Searching" : "Get Weather"}
          </Button>

          <Button
            type="button"
            variant="outlined"
            color="primary"
            disabled={loading}
            onClick={onUseCurrentLocation}
            startIcon={
              locating ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <MyLocationIcon fontSize="small" />
              )
            }
            sx={{
              height: 42,
              minHeight: 42,
              whiteSpace: "nowrap",
            }}
          >
            {locating ? "Locating" : "Use My Current Location"}
          </Button>
        </div>
      </div>

      {helperMessage && (
        <p
          role={showValidationError ? "alert" : undefined}
          className="mt-1.5 ml-0.5 text-xs font-medium"
          style={{
            color: showValidationError
              ? "var(--glass-error-text, #dc2626)"
              : "var(--glass-text-secondary, currentColor)",
          }}
        >
          {helperMessage}
        </p>
      )}
    </form>
  );
}
