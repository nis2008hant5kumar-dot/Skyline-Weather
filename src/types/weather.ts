export type TemperatureUnit = "C" | "F";

export type WeatherTier = "freezing" | "rainy" | "hot" | "cool";

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface WeatherInfo {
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

export interface WeatherQuery {
  city?: string;
  state?: string;
  country?: string;
  lat?: number;
  lon?: number;
}

export interface CountryOption {
  name: string;
  isoCode: string;
  flag: string;
}

export interface StateOption {
  name: string;
  isoCode: string;
  countryCode: string;
}

export interface CityOption {
  name: string;
  stateCode: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
}

export interface SavedLocation {
  id: string;
  countryCode: string;
  countryName?: string;
  stateCode?: string;
  stateName?: string;
  city: string;
  lat?: number;
  lon?: number;
}

export interface AppSettings {
  activeCountryCode: string;
  savedCountryCodes: string[];
  savedLocations: SavedLocation[];
  filterByActiveCountry: boolean;
  autoDetectOnStartup: boolean;
  unit: TemperatureUnit;
  animationsEnabled: boolean;
  glassIntensity: number;
}

export interface ForecastSlot {
  dt: number;
  timeLabel: string;
  temp: number;
  humidity: number;
  windSpeed: number;
  weather: string;
  pop: number;
}

export interface WeatherBrief {
  city: string;
  summary: string;
  outlook: string;
  advisory: string;
  airQualityNote: string;
  practicalTip: string;
  sources: GroundedSource[];
  generatedAt: string;
}

export function getWeatherTier(info: WeatherInfo): WeatherTier {
  const desc = info.weather.toLowerCase();
  if (
    info.temp <= 0 ||
    desc.includes("snow") ||
    desc.includes("blizzard") ||
    desc.includes("sleet") ||
    desc.includes("freezing") ||
    desc.includes("frost") ||
    desc.includes("ice")
  ) {
    return "freezing";
  }
  if (
    info.humidity > 80 ||
    desc.includes("rain") ||
    desc.includes("storm") ||
    desc.includes("thunder") ||
    desc.includes("drizzle") ||
    desc.includes("shower")
  ) {
    return "rainy";
  }
  if (info.temp > 15) {
    return "hot";
  }
  return "cool";
}

export function convertTemp(tempC: number, unit: TemperatureUnit): number {
  if (unit === "F") {
    return (tempC * 9) / 5 + 32;
  }
  return tempC;
}

export function formatTemp(tempC: number, unit: TemperatureUnit, decimals = 1): string {
  return `${convertTemp(tempC, unit).toFixed(decimals)}°${unit}`;
}

export function formatWind(speedMs: number, unit: TemperatureUnit): string {
  if (unit === "F") {
    return `${(speedMs * 2.23694).toFixed(1)} mph`;
  }
  return `${speedMs.toFixed(1)} m/s`;
}
