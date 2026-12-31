import type { WeatherInfo } from "../types/weather";

export type AtmosphereScene =
  | "clear-day"
  | "clear-night"
  | "rain"
  | "thunderstorm"
  | "clouds"
  | "clouds-night"
  | "snow"
  | "fog";

export type PreviewWeatherOption =
  | "live"
  | "clear-day"
  | "thunderstorm"
  | "clouds"
  | "snow"
  | "fast-wind";

export const WIND_ACTIVATE_THRESHOLD_MS = 6.5; // ~23.4 km/h
export const WIND_DEACTIVATE_THRESHOLD_MS = 5.0; // ~18.0 km/h (hysteresis gap)

export const SKY_PREVIEW_OPTIONS: Array<{
  id: Exclude<PreviewWeatherOption, "live">;
  label: string;
  shortLabel: string;
}> = [
  { id: "clear-day", label: "Sunny + Birds", shortLabel: "Sunny" },
  { id: "thunderstorm", label: "Rain / Storm", shortLabel: "Storm" },
  { id: "clouds", label: "Cloudy / Mist", shortLabel: "Cloudy" },
  { id: "snow", label: "Snow", shortLabel: "Snow" },
  { id: "fast-wind", label: "Fast Wind", shortLabel: "Wind" },
];

export interface ResolvedAtmosphere {
  scene: AtmosphereScene;
  isThunderstorm: boolean;
  windOverlayActive: boolean;
  /** Normalized wind intensity in [0, 1] used to scale speed/density smoothly */
  windStrength: number;
  /** Direction vector X in [-1, 1] derived from real meteorological wind.deg (or default +1) */
  windDirX: number;
  isPreview: boolean;
}

/**
 * Converts meteorological bearing (degrees FROM which wind blows: 0=N, 90=E, 180=S, 270=W)
 * to horizontal screen travel direction (+1 = moving right, -1 = moving left).
 */
export function windDegToDirectionX(windDeg?: number): number {
  if (typeof windDeg !== "number" || !Number.isFinite(windDeg)) {
    return 1; // gentle left-to-right drift when bearing is unavailable
  }
  const rad = ((windDeg + 180) * Math.PI) / 180;
  const sinVal = Math.sin(rad);
  // Keep readable diagonal angle even for nearly vertical north/south winds
  if (Math.abs(sinVal) < 0.25) {
    return sinVal >= 0 ? 0.35 : -0.35;
  }
  return sinVal;
}

export function resolveAtmosphereScene(
  info: WeatherInfo | null,
  preview: PreviewWeatherOption = "live",
  previousWindActive = false
): ResolvedAtmosphere {
  const realWindSpeed =
    info && typeof info.windSpeed === "number" && Number.isFinite(info.windSpeed)
      ? Math.max(0, info.windSpeed)
      : 0;
  const windDirX = windDegToDirectionX(info?.windDeg);

  // Hysteresis check prevents flickering around the wind activation threshold
  const autoWindActive = previousWindActive
    ? realWindSpeed > WIND_DEACTIVATE_THRESHOLD_MS
    : realWindSpeed >= WIND_ACTIVATE_THRESHOLD_MS;

  const autoWindStrength = autoWindActive
    ? Math.min(1, Math.max(0.28, (realWindSpeed - 4) / 14))
    : Math.min(0.22, realWindSpeed / 22);

  // Base live scene derived from actual weather data (comparisons in raw Celsius!)
  const liveScene = computeLiveBaseScene(info);

  if (preview === "fast-wind") {
    return {
      scene: liveScene,
      isThunderstorm: liveScene === "thunderstorm",
      windOverlayActive: true,
      windStrength: Math.max(0.82, autoWindStrength),
      windDirX: windDirX || 1,
      isPreview: true,
    };
  }

  if (preview !== "live") {
    return {
      scene: preview,
      isThunderstorm: preview === "thunderstorm",
      windOverlayActive: autoWindActive,
      windStrength: preview === "thunderstorm" ? Math.max(0.62, autoWindStrength) : autoWindStrength,
      windDirX,
      isPreview: true,
    };
  }

  return {
    scene: liveScene,
    isThunderstorm: liveScene === "thunderstorm",
    windOverlayActive: autoWindActive,
    windStrength: autoWindStrength,
    windDirX,
    isPreview: false,
  };
}

function computeLiveBaseScene(info: WeatherInfo | null): AtmosphereScene {
  if (!info) return "clear-day";

  const desc = info.weather.toLowerCase();
  const icon = (info.iconCode || "").toLowerCase();
  const isNight =
    icon.endsWith("n") ||
    (() => {
      if (info.sunrise && info.sunset) {
        const nowSec = Date.now() / 1000;
        return nowSec < info.sunrise || nowSec > info.sunset;
      }
      return false;
    })();

  // Priority 1: Thunderstorm
  if (
    desc.includes("thunder") ||
    desc.includes("lightning") ||
    icon.startsWith("11")
  ) {
    return "thunderstorm";
  }

  // Priority 2: Snow / Freezing (<= 0°C in raw Celsius!)
  if (
    info.temp <= 0 ||
    desc.includes("snow") ||
    desc.includes("blizzard") ||
    desc.includes("sleet") ||
    desc.includes("freezing") ||
    desc.includes("frost") ||
    desc.includes("ice") ||
    icon.startsWith("13")
  ) {
    return "snow";
  }

  // Priority 3: Rain / Drizzle
  if (
    desc.includes("rain") ||
    desc.includes("drizzle") ||
    desc.includes("shower") ||
    icon.startsWith("09") ||
    icon.startsWith("10")
  ) {
    return "rain";
  }

  // Priority 4: Mist / Fog / Haze
  if (
    desc.includes("mist") ||
    desc.includes("fog") ||
    desc.includes("haze") ||
    desc.includes("smoke") ||
    desc.includes("dust") ||
    desc.includes("sand") ||
    icon.startsWith("50")
  ) {
    return "fog";
  }

  // Priority 5: Cloudy
  if (
    desc.includes("cloud") ||
    desc.includes("overcast") ||
    icon.startsWith("02") ||
    icon.startsWith("03") ||
    icon.startsWith("04")
  ) {
    return isNight ? "clouds-night" : "clouds";
  }

  // Priority 6: Clear Day / Clear Night
  return isNight ? "clear-night" : "clear-day";
}

export interface AtmosphereThemeConfig {
  scene: AtmosphereScene;
  isDark: boolean;
  label: string;
  gradient: string;
  surfaceTint: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textShadow: string;
  accent: string;
  accentHover: string;
  accentContrast: string;
  tempHot: string;
  tempCold: string;
  tempNeutral: string;
}

const SCENE_BASE: Record<AtmosphereScene, AtmosphereThemeConfig> = {
  "clear-day": {
    scene: "clear-day",
    isDark: false,
    label: "Sunny Sky",
    gradient:
      "linear-gradient(155deg, #1b6eb5 0%, #3d98d6 40%, #8bc9e8 74%, #f4dfc0 100%)",
    surfaceTint: "255, 255, 255",
    textPrimary: "#0f172a",
    textSecondary: "#1e293b",
    textMuted: "#334155",
    textShadow: "0 1px 0 rgba(255, 255, 255, 0.25)",
    accent: "#1d4ed8",
    accentHover: "#1e40af",
    accentContrast: "#ffffff",
    tempHot: "#b91c1c",
    tempCold: "#1e3a8a",
    tempNeutral: "#0f172a",
  },
  rain: {
    scene: "rain",
    isDark: true,
    label: "Rain & Drizzle",
    gradient:
      "linear-gradient(170deg, #0d1929 0%, #1d324a 48%, #344d69 84%, #4b6580 100%)",
    surfaceTint: "15, 23, 42",
    textPrimary: "#f8fafc",
    textSecondary: "#e2e8f0",
    textMuted: "#cbd5e1",
    textShadow: "0 1px 3px rgba(2, 6, 23, 0.45)",
    accent: "#60a5fa",
    accentHover: "#3b82f6",
    accentContrast: "#0f172a",
    tempHot: "#fca5a5",
    tempCold: "#93c5fd",
    tempNeutral: "#f8fafc",
  },
  thunderstorm: {
    scene: "thunderstorm",
    isDark: true,
    label: "Rain / Storm",
    gradient:
      "linear-gradient(175deg, #070d18 0%, #131e33 46%, #263650 84%, #374b69 100%)",
    surfaceTint: "15, 23, 42",
    textPrimary: "#f8fafc",
    textSecondary: "#e2e8f0",
    textMuted: "#cbd5e1",
    textShadow: "0 1px 4px rgba(2, 6, 23, 0.55)",
    accent: "#93c5fd",
    accentHover: "#60a5fa",
    accentContrast: "#0f172a",
    tempHot: "#fca5a5",
    tempCold: "#93c5fd",
    tempNeutral: "#f8fafc",
  },
  "clear-night": {
    scene: "clear-night",
    isDark: true,
    label: "Clear Night",
    gradient:
      "linear-gradient(170deg, #050914 0%, #0e1938 48%, #1d2f5e 84%, #314475 100%)",
    surfaceTint: "15, 23, 42",
    textPrimary: "#f8fafc",
    textSecondary: "#e2e8f0",
    textMuted: "#cbd5e1",
    textShadow: "0 1px 3px rgba(2, 6, 23, 0.5)",
    accent: "#93c5fd",
    accentHover: "#60a5fa",
    accentContrast: "#0f172a",
    tempHot: "#fca5a5",
    tempCold: "#93c5fd",
    tempNeutral: "#f8fafc",
  },
  clouds: {
    scene: "clouds",
    isDark: false,
    label: "Cloudy / Mist",
    gradient:
      "linear-gradient(165deg, #5d7b94 0%, #8ea8bd 46%, #c6d6e1 80%, #e5edf2 100%)",
    surfaceTint: "255, 255, 255",
    textPrimary: "#0f172a",
    textSecondary: "#1e293b",
    textMuted: "#334155",
    textShadow: "0 1px 0 rgba(255, 255, 255, 0.25)",
    accent: "#1d4ed8",
    accentHover: "#1e40af",
    accentContrast: "#ffffff",
    tempHot: "#b91c1c",
    tempCold: "#1e3a8a",
    tempNeutral: "#0f172a",
  },
  "clouds-night": {
    scene: "clouds-night",
    isDark: true,
    label: "Overcast Night",
    gradient:
      "linear-gradient(170deg, #0b1220 0%, #1a273b 50%, #2f425c 86%, #415570 100%)",
    surfaceTint: "15, 23, 42",
    textPrimary: "#f8fafc",
    textSecondary: "#e2e8f0",
    textMuted: "#cbd5e1",
    textShadow: "0 1px 3px rgba(2, 6, 23, 0.45)",
    accent: "#93c5fd",
    accentHover: "#60a5fa",
    accentContrast: "#0f172a",
    tempHot: "#fca5a5",
    tempCold: "#93c5fd",
    tempNeutral: "#f8fafc",
  },
  snow: {
    scene: "snow",
    isDark: false,
    label: "Snow",
    gradient:
      "linear-gradient(165deg, #4b7aa3 0%, #7ba7cc 44%, #bed8ec 78%, #eef6fc 100%)",
    surfaceTint: "255, 255, 255",
    textPrimary: "#0f172a",
    textSecondary: "#1e293b",
    textMuted: "#334155",
    textShadow: "0 1px 0 rgba(255, 255, 255, 0.3)",
    accent: "#1d4ed8",
    accentHover: "#1e40af",
    accentContrast: "#ffffff",
    tempHot: "#b91c1c",
    tempCold: "#1e3a8a",
    tempNeutral: "#0f172a",
  },
  fog: {
    scene: "fog",
    isDark: false,
    label: "Mist & Fog",
    gradient:
      "linear-gradient(165deg, #687c8c 0%, #98aab8 46%, #ccd6de 80%, #eaf0f4 100%)",
    surfaceTint: "255, 255, 255",
    textPrimary: "#0f172a",
    textSecondary: "#1e293b",
    textMuted: "#334155",
    textShadow: "0 1px 0 rgba(255, 255, 255, 0.28)",
    accent: "#1e40af",
    accentHover: "#1e3a8a",
    accentContrast: "#ffffff",
    tempHot: "#b91c1c",
    tempCold: "#1e3a8a",
    tempNeutral: "#0f172a",
  },
};

export interface GlassTokens extends AtmosphereThemeConfig {
  blurPx: number;
  glassBg: string;
  glassBgStrong: string;
  glassBgHeader: string;
  glassBgInput: string;
  glassBgMenu: string;
  glassBorder: string;
  glassDivider: string;
  glassShadow: string;
}

/**
 * Calibrated for true see-through glassmorphism:
 * - Default intensity 50 yields exact spec values:
 *   bright: rgba(255, 255, 255, 0.14), dark: rgba(15, 23, 42, 0.28)
 *   blur: 10px, border: 1px solid rgba(255, 255, 255, 0.30)
 */
export function getGlassTokens(
  scene: AtmosphereScene,
  intensity = 50
): GlassTokens {
  const base = SCENE_BASE[scene];
  const clamped = Math.max(10, Math.min(90, intensity));
  const delta = (clamped - 50) / 40; // -1.0 .. +1.0

  const blurPx = Math.round(10 + delta * 5); // 5px .. 15px (10px at default!)

  const bgAlpha = base.isDark
    ? Number(Math.max(0.16, Math.min(0.46, 0.28 + delta * 0.12)).toFixed(2))
    : Number(Math.max(0.08, Math.min(0.32, 0.14 + delta * 0.10)).toFixed(2));

  const headerAlpha = base.isDark
    ? Number(Math.max(0.18, Math.min(0.48, 0.30 + delta * 0.12)).toFixed(2))
    : Number(Math.max(0.10, Math.min(0.34, 0.18 + delta * 0.10)).toFixed(2));

  const strongAlpha = base.isDark
    ? Number(Math.min(0.58, bgAlpha + 0.14).toFixed(2))
    : Number(Math.min(0.42, bgAlpha + 0.14).toFixed(2));

  const inputAlpha = base.isDark
    ? Number(Math.max(0.18, Math.min(0.48, 0.30 + delta * 0.10)).toFixed(2))
    : Number(Math.max(0.14, Math.min(0.42, 0.22 + delta * 0.10)).toFixed(2));

  // Menus/drawers need slightly stronger translucency so floating text stays readable
  const menuAlpha = base.isDark ? 0.80 : 0.78;

  return {
    ...base,
    blurPx,
    glassBg: `rgba(${base.surfaceTint}, ${bgAlpha})`,
    glassBgStrong: `rgba(${base.surfaceTint}, ${strongAlpha})`,
    glassBgHeader: `rgba(${base.surfaceTint}, ${headerAlpha})`,
    glassBgInput: `rgba(${base.surfaceTint}, ${inputAlpha})`,
    glassBgMenu: `rgba(${base.surfaceTint}, ${menuAlpha})`,
    glassBorder: base.isDark
      ? "rgba(255, 255, 255, 0.26)"
      : "rgba(255, 255, 255, 0.38)",
    glassDivider: base.isDark
      ? "rgba(255, 255, 255, 0.18)"
      : "rgba(15, 23, 42, 0.14)",
    glassShadow: base.isDark
      ? "0 8px 28px rgba(2, 6, 23, 0.28)"
      : "0 8px 24px rgba(15, 23, 42, 0.08)",
  };
}
