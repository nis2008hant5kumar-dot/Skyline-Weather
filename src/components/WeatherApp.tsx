import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Switch from "@mui/material/Switch";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import RefreshIcon from "@mui/icons-material/Refresh";
import SettingsIcon from "@mui/icons-material/Settings";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import ThunderstormIcon from "@mui/icons-material/Thunderstorm";
import CloudIcon from "@mui/icons-material/Cloud";
import AirIcon from "@mui/icons-material/Air";
import SearchBox, { getWeatherInfo } from "./SearchBox";
import LocationSelector from "./LocationSelector";
import SettingsDrawer from "./SettingsDrawer";
import InfoBox from "./InfoBox";
import LiveAdvisoryPanel from "./LiveAdvisoryPanel";
import ButtonTest from "./ButtonTest";
import WeatherBackground from "./WeatherBackground";
import { createGlassTheme } from "../theme/muiTheme";
import {
  getGlassTokens,
  SKY_PREVIEW_OPTIONS,
  resolveAtmosphereScene,
  type PreviewWeatherOption,
} from "../utils/weatherAtmosphere";
import { fetchCountries } from "../utils/locationsApi";
import {
  getWeatherTier,
  type AppSettings,
  type CountryOption,
  type ForecastSlot,
  type SavedLocation,
  type WeatherBrief,
  type WeatherInfo,
  type WeatherQuery,
  type WeatherTier,
} from "../types/weather";

const SETTINGS_STORAGE_KEY = "skyline_weather_settings";
const RECENT_STORAGE_KEY = "skyline_recent_cities";

const DEFAULT_SETTINGS: AppSettings = {
  activeCountryCode: "IN",
  savedCountryCodes: ["IN", "GB", "US", "JP"],
  savedLocations: [],
  filterByActiveCountry: false,
  autoDetectOnStartup: false,
  unit: "C",
  animationsEnabled: true,
  glassIntensity: 50,
};

const COUNTRY_DEFAULT_CITIES: Record<string, { city: string; state?: string }> = {
  IN: { city: "Patna", state: "Bihar" },
  GB: { city: "London" },
  US: { city: "New York", state: "New York" },
  JP: { city: "Tokyo" },
  CA: { city: "Toronto", state: "Ontario" },
  AU: { city: "Sydney", state: "New South Wales" },
  DE: { city: "Berlin" },
  FR: { city: "Paris" },
  AE: { city: "Dubai" },
  IS: { city: "Reykjavik" },
  SG: { city: "Singapore" },
  BR: { city: "Sao Paulo" },
};

const TIER_CARDS: Array<{
  tier: WeatherTier;
  title: string;
  rule: string;
  description: string;
  sampleQuery: WeatherQuery;
  sampleLabel: string;
  previewScene: PreviewWeatherOption;
}> = [
  {
    tier: "freezing",
    title: "Freezing & Snow",
    rule: "Temp ≤ 0°C or snow",
    description:
      "Displays icy-blue frost skies, drifting snowflakes, and the winter snowflake icon.",
    sampleQuery: { city: "Reykjavik", country: "IS" },
    sampleLabel: "Load Reykjavik",
    previewScene: "snow",
  },
  {
    tier: "rainy",
    title: "Rain & Storm",
    rule: "Humidity > 80% or rain",
    description:
      "Switches to deep slate skies with angled rain streaks, mist, and storm lightning.",
    sampleQuery: { city: "Seattle", state: "Washington", country: "US" },
    sampleLabel: "Load Seattle",
    previewScene: "thunderstorm",
  },
  {
    tier: "hot",
    title: "Warm & Sunny",
    rule: "Temp > 15°C (Red > 30°C)",
    description:
      "Renders glowing sunbeams, sunlit motes, and highlights temps above 30°C in red.",
    sampleQuery: { city: "Dubai", country: "AE" },
    sampleLabel: "Load Dubai",
    previewScene: "clear-day",
  },
  {
    tier: "cool",
    title: "Cool & Mild",
    rule: "0°C < Temp ≤ 15°C",
    description:
      "Shows drifting translucent cloud layers and calm glass contrast for mild conditions.",
    sampleQuery: { city: "London", country: "GB" },
    sampleLabel: "Load London",
    previewScene: "clouds",
  },
];

function loadInitialSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const saved =
      Array.isArray(parsed.savedCountryCodes) &&
      parsed.savedCountryCodes.length > 0
        ? parsed.savedCountryCodes.filter(
            (c): c is string => typeof c === "string" && c.length >= 2
          )
        : DEFAULT_SETTINGS.savedCountryCodes;
    const active =
      typeof parsed.activeCountryCode === "string" &&
      parsed.activeCountryCode.length >= 2
        ? parsed.activeCountryCode
        : saved[0] || DEFAULT_SETTINGS.activeCountryCode;
    const savedLocations: SavedLocation[] = Array.isArray(parsed.savedLocations)
      ? parsed.savedLocations.filter(
          (loc): loc is SavedLocation =>
            Boolean(loc) &&
            typeof loc === "object" &&
            typeof loc.id === "string" &&
            typeof loc.countryCode === "string" &&
            typeof loc.city === "string" &&
            loc.city.trim().length > 0
        )
      : [];
    return {
      activeCountryCode: active,
      savedCountryCodes: saved.includes(active) ? saved : [active, ...saved],
      savedLocations,
      filterByActiveCountry: Boolean(parsed.filterByActiveCountry),
      autoDetectOnStartup: Boolean(parsed.autoDetectOnStartup),
      unit: parsed.unit === "F" ? "F" : "C",
      animationsEnabled:
        typeof parsed.animationsEnabled === "boolean"
          ? parsed.animationsEnabled
          : true,
      glassIntensity:
        typeof parsed.glassIntensity === "number" &&
        parsed.glassIntensity >= 10 &&
        parsed.glassIntensity <= 90
          ? parsed.glassIntensity
          : 50,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function formatTimestamp(date: Date | null): string {
  if (!date) return "—";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function renderTierCardIcon(tier: WeatherTier, color: string) {
  switch (tier) {
    case "freezing":
      return <AcUnitIcon sx={{ fontSize: 22, color }} />;
    case "rainy":
      return <ThunderstormIcon sx={{ fontSize: 22, color }} />;
    case "hot":
      return <WbSunnyIcon sx={{ fontSize: 22, color }} />;
    case "cool":
    default:
      return <CloudIcon sx={{ fontSize: 22, color }} />;
  }
}

function renderPreviewIcon(id: Exclude<PreviewWeatherOption, "live">) {
  switch (id) {
    case "clear-day":
      return <WbSunnyIcon sx={{ fontSize: 15 }} />;
    case "thunderstorm":
      return <ThunderstormIcon sx={{ fontSize: 15 }} />;
    case "clouds":
      return <CloudIcon sx={{ fontSize: 15 }} />;
    case "snow":
      return <AcUnitIcon sx={{ fontSize: 15 }} />;
    case "fast-wind":
      return <AirIcon sx={{ fontSize: 15 }} />;
  }
}

export default function WeatherApp() {
  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [countries, setCountries] = useState<CountryOption[]>([]);
  const [previewWeather, setPreviewWeather] =
    useState<PreviewWeatherOption>("live");

  const [weatherInfo, setWeatherInfo] = useState<WeatherInfo | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [locating, setLocating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [forecast, setForecast] = useState<ForecastSlot[]>([]);
  const [forecastLoading, setForecastLoading] = useState<boolean>(false);

  const [brief, setBrief] = useState<WeatherBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState<boolean>(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<"forecast" | "components">(
    "forecast"
  );
  const [recentCities, setRecentCities] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, 5);
        }
      }
    } catch {
      // ignore localStorage read errors
    }
    return ["Patna", "London", "Dubai", "Tokyo"];
  });

  const activeRequestId = useRef(0);
  const hasInitialized = useRef(false);
  const prevWindActiveRef = useRef(false);

  // Derive active dynamic weather scene, independent wind overlay (with hysteresis), and glass tokens
  const atmosphere = useMemo(
    () =>
      resolveAtmosphereScene(
        weatherInfo,
        previewWeather,
        prevWindActiveRef.current
      ),
    [weatherInfo, previewWeather]
  );

  useEffect(() => {
    prevWindActiveRef.current = atmosphere.windOverlayActive;
  }, [atmosphere.windOverlayActive]);

  const activeScene = atmosphere.scene;

  const glass = useMemo(
    () => getGlassTokens(activeScene, settings.glassIntensity),
    [activeScene, settings.glassIntensity]
  );

  const muiTheme = useMemo(() => createGlassTheme(glass), [glass]);

  const cssVars = useMemo(
    () =>
      ({
        "--glass-bg": glass.glassBg,
        "--glass-bg-strong": glass.glassBgStrong,
        "--glass-bg-input": glass.glassBgInput,
        "--glass-border": glass.glassBorder,
        "--glass-shadow": glass.glassShadow,
        "--glass-blur": `${glass.blurPx}px`,
        "--glass-text-secondary": glass.textSecondary,
        "--glass-text-shadow": glass.textShadow,
        "--glass-error-text": glass.isDark ? "#fca5a5" : "#b91c1c",
      }) as CSSProperties,
    [glass]
  );

  // Persist settings to localStorage whenever they change
  useEffect(() => {
    try {
      window.localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(settings)
      );
    } catch {
      // ignore localStorage write errors
    }
  }, [settings]);

  // Fetch global countries list (with retry + lazy client fallback)
  useEffect(() => {
    let cancelled = false;
    fetchCountries().then((data) => {
      if (!cancelled && Array.isArray(data) && data.length > 0) {
        setCountries(data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const countryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of countries) {
      map.set(c.isoCode, c.name);
    }
    return map;
  }, [countries]);

  const activeCountryName =
    countryNameMap.get(settings.activeCountryCode) || settings.activeCountryCode;

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const getDefaultQueryForCountry = useCallback(
    (isoCode: string): WeatherQuery => {
      const known = COUNTRY_DEFAULT_CITIES[isoCode];
      if (known) {
        return { city: known.city, state: known.state, country: isoCode };
      }
      const countryName = countryNameMap.get(isoCode) || isoCode;
      return { city: countryName, country: isoCode };
    },
    [countryNameMap]
  );

  const loadForecast = useCallback(
    async (info: WeatherInfo, forceRefresh = false) => {
      const reqId = activeRequestId.current;
      setForecastLoading(true);
      try {
        const params = new URLSearchParams();
        if (info.coord) {
          params.set("lat", String(info.coord.lat));
          params.set("lon", String(info.coord.lon));
        }
        if (info.city) params.set("city", info.city);
        if (info.state) params.set("state", info.state);
        if (info.country) params.set("country", info.country);
        if (forceRefresh) {
          params.set("refresh", "1");
        }
        const res = await fetch(`/api/forecast?${params.toString()}`, {
          headers: { Accept: "application/json" },
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          if (reqId === activeRequestId.current) setForecast([]);
          return;
        }
        const data = (await res.json()) as { items?: ForecastSlot[] };
        if (reqId !== activeRequestId.current) return;
        setForecast(Array.isArray(data.items) ? data.items : []);
      } catch {
        if (reqId === activeRequestId.current) {
          setForecast([]);
        }
      } finally {
        if (reqId === activeRequestId.current) {
          setForecastLoading(false);
        }
      }
    },
    []
  );

  const loadWeatherBrief = useCallback(
    async (info: WeatherInfo, forceRefresh = false) => {
      const reqId = activeRequestId.current;
      setBriefLoading(true);
      setBriefError(null);

      try {
        const params = new URLSearchParams({
          city: info.state ? `${info.city}, ${info.state}` : info.city,
          country: info.country,
          temp: `${info.temp.toFixed(1)}°C`,
          condition: info.weather,
        });
        if (forceRefresh) {
          params.set("refresh", "1");
        }
        const res = await fetch(`/api/weather-brief?${params.toString()}`, {
          headers: { Accept: "application/json" },
        });
        const contentType = res.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          if (reqId !== activeRequestId.current) return;
          setBriefError(
            "Web weather brief is temporarily unavailable. Please try again in a moment."
          );
          return;
        }
        const data = (await res.json()) as Partial<WeatherBrief> & {
          error?: string;
        };
        if (reqId !== activeRequestId.current) return;

        if (!res.ok) {
          setBriefError(
            data.error || "Unable to load web weather brief right now."
          );
          return;
        }

        setBrief({
          city: data.city || info.city,
          summary: data.summary || "",
          outlook: data.outlook || "",
          advisory: data.advisory || "",
          airQualityNote: data.airQualityNote || "",
          practicalTip: data.practicalTip || "",
          sources: Array.isArray(data.sources) ? data.sources : [],
          generatedAt: data.generatedAt || new Date().toISOString(),
        });
      } catch {
        if (reqId !== activeRequestId.current) return;
        setBriefError(
          "Could not reach the web outlook service. Please try again shortly."
        );
      } finally {
        if (reqId === activeRequestId.current) {
          setBriefLoading(false);
        }
      }
    },
    []
  );

  // Module 5: Central updater callback passed down to SearchBox & LocationSelector
  const updateInfo = useCallback(
    (newInfo: WeatherInfo, forceRefresh = false) => {
      activeRequestId.current += 1;
      setWeatherInfo(newInfo);
      setLastUpdated(new Date());
      setError(null);
      setBrief(null);
      setBriefError(null);
      setPreviewWeather("live");
      setRecentCities((prev) => {
        const next = [
          newInfo.city,
          ...prev.filter(
            (c) => c.toLowerCase() !== newInfo.city.toLowerCase()
          ),
        ].slice(0, 5);
        try {
          window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore localStorage write errors
        }
        return next;
      });
      void loadForecast(newInfo, forceRefresh);
    },
    [loadForecast]
  );

  const loadWeather = useCallback(
    async (query: string | WeatherQuery, forceRefresh = false) => {
      setError(null);
      setNotice(null);
      setLoading(true);
      setActiveView("forecast");
      try {
        const info = await getWeatherInfo(query, forceRefresh);
        updateInfo(info, forceRefresh);
      } catch (err) {
        const label =
          typeof query === "string"
            ? query
            : [query.city, query.state, query.country].filter(Boolean).join(", ");
        const message =
          err instanceof Error
            ? err.message
            : `Unable to load weather for "${label || "location"}".`;
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [updateInfo]
  );

  // Requirement #4: Auto-Detect Current Location (Geolocation + Reverse Geocoding)
  const detectCurrentLocation = useCallback(
    (fallbackOnError = false) => {
      if (!("geolocation" in navigator)) {
        setNotice(
          "Geolocation is not supported by this browser. Showing your saved default location instead."
        );
        if (fallbackOnError) {
          void loadWeather(getDefaultQueryForCountry(settings.activeCountryCode));
        }
        return;
      }

      setError(null);
      setNotice(null);
      setLocating(true);
      setLoading(true);
      setActiveView("forecast");

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          try {
            const info = await getWeatherInfo({
              lat: latitude,
              lon: longitude,
            });
            updateInfo(info, false);
          } catch (err) {
            const msg =
              err instanceof Error
                ? err.message
                : "Could not retrieve weather for your current coordinates.";
            setError(msg);
            if (fallbackOnError) {
              void loadWeather(
                getDefaultQueryForCountry(settings.activeCountryCode)
              );
            }
          } finally {
            setLocating(false);
            setLoading(false);
          }
        },
        (geoError) => {
          setLocating(false);
          setLoading(false);
          let message =
            "Unable to detect your current location. Showing your saved default location.";
          if (geoError.code === geoError.PERMISSION_DENIED) {
            message =
              "Location permission was denied. Please enable location access in your browser, or use the search bar and Country → State → City selector.";
          } else if (geoError.code === geoError.TIMEOUT) {
            message =
              "Location request timed out. Please try again or pick a location manually.";
          } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
            message =
              "Your current position is unavailable right now. Please search manually.";
          }
          setNotice(message);
          if (fallbackOnError) {
            void loadWeather(
              getDefaultQueryForCountry(settings.activeCountryCode)
            );
          }
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        }
      );
    },
    [
      getDefaultQueryForCountry,
      loadWeather,
      settings.activeCountryCode,
      updateInfo,
    ]
  );

  // Module 5 Exercise: Load initial location on mount
  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;
    if (settings.autoDetectOnStartup) {
      detectCurrentLocation(true);
    } else {
      void loadWeather(getDefaultQueryForCountry(settings.activeCountryCode));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeTier: WeatherTier | null = weatherInfo
    ? getWeatherTier(weatherInfo)
    : null;

  const handleUnitToggle = () => {
    updateSettings({ unit: settings.unit === "C" ? "F" : "C" });
  };

  const handleRefresh = () => {
    if (weatherInfo?.coord) {
      void loadWeather(
        {
          lat: weatherInfo.coord.lat,
          lon: weatherInfo.coord.lon,
        },
        true
      );
    } else if (weatherInfo?.city) {
      void loadWeather(
        {
          city: weatherInfo.city,
          state: weatherInfo.state,
          country: weatherInfo.country,
        },
        true
      );
    } else {
      void loadWeather(
        getDefaultQueryForCountry(settings.activeCountryCode),
        true
      );
    }
  };

  const handleNavToTiers = () => {
    setActiveView("forecast");
    window.setTimeout(() => {
      document
        .getElementById("weather-tiers")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };

  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />

      {/* Full-Viewport Dynamic Animated Weather Background (z-index: 0) */}
      <WeatherBackground
        scene={atmosphere.scene}
        isThunderstorm={atmosphere.isThunderstorm}
        windOverlayActive={atmosphere.windOverlayActive}
        windStrength={atmosphere.windStrength}
        windDirX={atmosphere.windDirX}
        animationsEnabled={settings.animationsEnabled}
      />

      {/* Transparent Glassmorphic Foreground Shell (z-index: 1) */}
      <div
        className="relative z-10 min-h-screen flex flex-col"
        style={{
          ...cssVars,
          color: glass.textPrimary,
          textShadow: glass.textShadow,
        }}
      >
        {/* Frosted Glass Top Navigation Bar */}
        <header
          className="sticky top-0 z-30"
          style={{
            backgroundColor: glass.glassBgHeader,
            backdropFilter: `blur(${glass.blurPx}px)`,
            WebkitBackdropFilter: `blur(${glass.blurPx}px)`,
            borderBottom: `1px solid ${glass.glassBorder}`,
            transition:
              "background-color 320ms ease, border-color 320ms ease",
          }}
        >
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
            {/* Zone 1: Single wordmark */}
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("forecast");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
              style={{
                fontFamily: "var(--font-display)",
                color: glass.textPrimary,
              }}
            >
              Skyline Weather
            </a>

            {/* Zone 2: Concise single-line nav links */}
            <nav
              aria-label="Primary"
              className="flex items-center gap-5 sm:gap-6 text-sm font-medium"
            >
              <button
                type="button"
                onClick={() => setActiveView("forecast")}
                className="whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors border-b-2"
                style={{
                  color:
                    activeView === "forecast"
                      ? glass.textPrimary
                      : glass.textSecondary,
                  borderBottomColor:
                    activeView === "forecast" ? glass.accent : "transparent",
                }}
              >
                Forecast
              </button>
              <button
                type="button"
                onClick={handleNavToTiers}
                className="hidden sm:inline-block whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors border-b-2 border-transparent"
                style={{ color: glass.textSecondary }}
              >
                Weather Tiers
              </button>
              <button
                type="button"
                onClick={() => setActiveView("components")}
                className="whitespace-nowrap shrink-0 cursor-pointer pb-0.5 transition-colors border-b-2"
                style={{
                  color:
                    activeView === "components"
                      ? glass.textPrimary
                      : glass.textSecondary,
                  borderBottomColor:
                    activeView === "components" ? glass.accent : "transparent",
                }}
              >
                Button Lab
              </button>
            </nav>

            {/* Zone 3: Refresh + Settings drawer trigger */}
            <div className="flex items-center gap-2 shrink-0">
              <Tooltip title="Settings">
                <IconButton
                  aria-label="Open settings"
                  onClick={() => setSettingsOpen(true)}
                  sx={{
                    color: glass.textPrimary,
                    backgroundColor: glass.glassBgInput,
                    border: `1px solid ${glass.glassBorder}`,
                    borderRadius: "10px",
                    width: 38,
                    height: 38,
                    "&:hover": { backgroundColor: glass.glassBgStrong },
                  }}
                >
                  <SettingsIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Button
                variant="contained"
                color="primary"
                size="small"
                startIcon={<RefreshIcon fontSize="small" />}
                disabled={loading}
                onClick={handleRefresh}
                sx={{
                  minHeight: 38,
                  px: 2,
                  whiteSpace: "nowrap",
                }}
              >
                Refresh
              </Button>
            </div>
          </div>
        </header>

        <main id="top" className="flex-1">
          {activeView === "components" ? (
            <ButtonTest glass={glass} />
          ) : (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
              {/* Search & Controls Glass Container */}
              <section className="glass-surface rounded-2xl p-4 sm:p-5 space-y-3.5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <Typography
                      variant="h4"
                      component="h1"
                      sx={{
                        color: glass.textPrimary,
                        fontSize: { xs: "1.55rem", sm: "1.95rem" },
                        lineHeight: 1.15,
                      }}
                    >
                      Global Weather Lookup
                    </Typography>
                    <div
                      className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm"
                      style={{ color: glass.textSecondary }}
                    >
                      <span>
                        Last Updated:{" "}
                        <span
                          className="tabular-nums font-medium font-mono"
                          style={{ color: glass.textPrimary }}
                        >
                          {formatTimestamp(lastUpdated)}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Default country:{" "}
                        <button
                          type="button"
                          onClick={() => setSettingsOpen(true)}
                          className="font-medium underline-offset-2 hover:underline cursor-pointer"
                          style={{ color: glass.textPrimary }}
                        >
                          {activeCountryName}
                        </button>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Sky:{" "}
                        <strong style={{ color: glass.textPrimary }}>
                          {glass.label}
                          {atmosphere.windOverlayActive ? " + Wind" : ""}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Module 6 Exercise: Celsius / Fahrenheit Switch */}
                  <div className="flex items-center gap-1 self-start lg:self-center shrink-0">
                    <span
                      className="text-sm font-medium"
                      style={{
                        color:
                          settings.unit === "C"
                            ? glass.textPrimary
                            : glass.textMuted,
                      }}
                    >
                      °C
                    </span>
                    <Switch
                      checked={settings.unit === "F"}
                      onChange={handleUnitToggle}
                      color="primary"
                      slotProps={{
                        input: {
                          "aria-label":
                            "Toggle temperature unit between Celsius and Fahrenheit",
                        },
                      }}
                    />
                    <span
                      className="text-sm font-medium"
                      style={{
                        color:
                          settings.unit === "F"
                            ? glass.textPrimary
                            : glass.textMuted,
                      }}
                    >
                      °F
                    </span>
                  </div>
                </div>

                {/* Instant 5-Mode Sky Preview Switcher */}
                <div
                  className="flex flex-wrap items-center gap-2 pt-2.5"
                  style={{ borderTop: `1px solid ${glass.glassDivider}` }}
                  role="group"
                  aria-label="Sky Preview"
                >
                  <span
                    className="text-xs font-semibold mr-1 whitespace-nowrap"
                    style={{ color: glass.textSecondary }}
                  >
                    Sky Preview
                  </span>
                  {SKY_PREVIEW_OPTIONS.map((opt) => {
                    const active = previewWeather === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setPreviewWeather(opt.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-all whitespace-nowrap"
                        style={{
                          backgroundColor: active
                            ? glass.accent
                            : glass.glassBgInput,
                          backdropFilter: `blur(${glass.blurPx}px)`,
                          WebkitBackdropFilter: `blur(${glass.blurPx}px)`,
                          color: active
                            ? glass.accentContrast
                            : glass.textPrimary,
                          border: `1px solid ${
                            active ? glass.accent : glass.glassBorder
                          }`,
                        }}
                      >
                        {renderPreviewIcon(opt.id)}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                  {atmosphere.isPreview && (
                    <div className="inline-flex items-center gap-2 ml-auto">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: glass.accent }}
                      >
                        Preview Mode
                      </span>
                      <button
                        type="button"
                        onClick={() => setPreviewWeather("live")}
                        className="px-2.5 py-1 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap"
                        style={{
                          backgroundColor: glass.glassBgStrong,
                          border: `1px solid ${glass.glassBorder}`,
                          color: glass.textPrimary,
                        }}
                      >
                        Live Weather
                      </button>
                    </div>
                  )}
                </div>

                {/* Search Bar + GPS Button */}
                <SearchBox
                  onWeatherSuccess={(info) => updateInfo(info, false)}
                  onWeatherError={(msg) => {
                    setError(msg);
                    if (msg) setNotice(null);
                  }}
                  onLoadingChange={setLoading}
                  onUseCurrentLocation={() => detectCurrentLocation(false)}
                  loading={loading}
                  locating={locating}
                  activeCountryCode={settings.activeCountryCode}
                  activeCountryName={activeCountryName}
                  filterByActiveCountry={settings.filterByActiveCountry}
                />

                {/* Cascading Country -> State -> City Selector */}
                <div className="pt-1 space-y-2">
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 text-xs"
                    style={{ color: glass.textSecondary }}
                  >
                    <span className="font-medium">
                      Browse by Country → State → City
                    </span>
                    <span>
                      Saved:{" "}
                      {settings.savedCountryCodes.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() =>
                            updateSettings({ activeCountryCode: code })
                          }
                          className="ml-2 cursor-pointer transition-colors"
                          style={{
                            color:
                              code === settings.activeCountryCode
                                ? glass.accent
                                : glass.textSecondary,
                            fontWeight:
                              code === settings.activeCountryCode ? 600 : 400,
                            textDecoration:
                              code === settings.activeCountryCode
                                ? "underline"
                                : "none",
                            textUnderlineOffset: "3px",
                          }}
                        >
                          {countryNameMap.get(code) || code}
                        </button>
                      ))}
                    </span>
                  </div>
                  <LocationSelector
                    countries={countries}
                    savedCountryCodes={settings.savedCountryCodes}
                    activeCountryCode={settings.activeCountryCode}
                    disabled={loading}
                    onSelectLocation={(query) => void loadWeather(query, false)}
                  />
                </div>

                {/* Unboxed Recent Cities */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm pt-1">
                  <span
                    className="text-xs font-medium"
                    style={{ color: glass.textSecondary }}
                  >
                    Recent cities:
                  </span>
                  {recentCities.map((city) => {
                    const isActive =
                      weatherInfo?.city.toLowerCase() === city.toLowerCase();
                    return (
                      <button
                        key={city}
                        type="button"
                        disabled={loading}
                        onClick={() => void loadWeather({ city }, false)}
                        className="cursor-pointer whitespace-nowrap shrink-0 transition-colors border-b"
                        style={{
                          color: isActive ? glass.accent : glass.textPrimary,
                          borderBottomColor: isActive
                            ? glass.accent
                            : "transparent",
                          fontWeight: isActive ? 600 : 400,
                        }}
                      >
                        {city}
                      </button>
                    );
                  })}
                </div>

                {/* Geolocation / Permission Notice */}
                {notice && (
                  <Alert severity="warning" onClose={() => setNotice(null)}>
                    {notice}
                  </Alert>
                )}

                {/* Module 6: MUI Alert for API errors (e.g. 404 City Not Found) */}
                {error && (
                  <Alert severity="error" onClose={() => setError(null)}>
                    {error}
                  </Alert>
                )}
              </section>

              {/* Primary 2-Column Balanced Glass Split */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 flex flex-col">
                  <InfoBox
                    info={weatherInfo}
                    unit={settings.unit}
                    loading={loading}
                    glass={glass}
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col">
                  <LiveAdvisoryPanel
                    weatherInfo={weatherInfo}
                    unit={settings.unit}
                    forecast={forecast}
                    forecastLoading={forecastLoading}
                    brief={brief}
                    loading={briefLoading}
                    error={briefError}
                    glass={glass}
                    onLoadBrief={() => {
                      if (weatherInfo) {
                        void loadWeatherBrief(weatherInfo, true);
                      }
                    }}
                  />
                </div>
              </section>

              {/* Full-Width Weather Tiers & Live Atmosphere Preview */}
              <section
                id="weather-tiers"
                className="pt-6 space-y-5"
                style={{ borderTop: `1px solid ${glass.glassDivider}` }}
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div>
                    <Typography
                      variant="h5"
                      component="h2"
                      sx={{ color: glass.textPrimary, fontSize: "1.25rem" }}
                    >
                      Weather Tiers &amp; Live Background Preview
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: glass.textSecondary, mt: 0.5 }}
                    >
                      Preview any atmospheric animation and glass theme instantly, or load a live city for that tier.
                    </Typography>
                  </div>

                  {/* Quick Live Preview Switcher */}
                  <div className="flex flex-wrap lg:flex-nowrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-pressed={previewWeather === "live"}
                      onClick={() => setPreviewWeather("live")}
                      className="px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                      style={{
                        backgroundColor:
                          previewWeather === "live"
                            ? glass.accent
                            : glass.glassBgInput,
                        backdropFilter: `blur(${glass.blurPx}px)`,
                        WebkitBackdropFilter: `blur(${glass.blurPx}px)`,
                        color:
                          previewWeather === "live"
                            ? glass.accentContrast
                            : glass.textPrimary,
                        border: `1px solid ${
                          previewWeather === "live"
                            ? glass.accent
                            : glass.glassBorder
                        }`,
                      }}
                    >
                      Live Weather
                    </button>
                    {SKY_PREVIEW_OPTIONS.map((opt) => {
                      const active = previewWeather === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setPreviewWeather(opt.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap"
                          style={{
                            backgroundColor: active
                              ? glass.accent
                              : glass.glassBgInput,
                            backdropFilter: `blur(${glass.blurPx}px)`,
                            WebkitBackdropFilter: `blur(${glass.blurPx}px)`,
                            color: active
                              ? glass.accentContrast
                              : glass.textPrimary,
                            border: `1px solid ${
                              active ? glass.accent : glass.glassBorder
                            }`,
                          }}
                        >
                          {renderPreviewIcon(opt.id)}
                          <span>{opt.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {TIER_CARDS.map((card) => {
                    const isCurrent = activeTier === card.tier;
                    const isPreviewingThis =
                      previewWeather === card.previewScene;
                    return (
                      <div
                        key={card.tier}
                        className="glass-surface flex flex-col justify-between p-5 rounded-2xl"
                        style={{
                          borderColor:
                            isCurrent || isPreviewingThis
                              ? glass.accent
                              : glass.glassBorder,
                        }}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            {renderTierCardIcon(
                              card.tier,
                              isCurrent || isPreviewingThis
                                ? glass.accent
                                : glass.textSecondary
                            )}
                            <span
                              className="text-xs font-medium"
                              style={{
                                color: isPreviewingThis
                                  ? glass.accent
                                  : isCurrent
                                  ? glass.accent
                                  : glass.textSecondary,
                              }}
                            >
                              {isPreviewingThis
                                ? "Previewing"
                                : isCurrent
                                ? "Active tier"
                                : card.rule}
                            </span>
                          </div>
                          <Typography
                            variant="subtitle1"
                            sx={{
                              fontFamily: "var(--font-display)",
                              fontWeight: 600,
                              color: glass.textPrimary,
                              fontSize: "0.975rem",
                            }}
                          >
                            {card.title}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              color: glass.textSecondary,
                              fontSize: "0.825rem",
                              lineHeight: 1.5,
                              mt: 0.75,
                            }}
                          >
                            {card.description}
                          </Typography>
                        </div>

                        <div
                          className="mt-4 pt-3 flex items-center justify-between gap-2"
                          style={{
                            borderTop: `1px solid ${glass.glassDivider}`,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewWeather(card.previewScene)}
                            className="text-xs font-semibold hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
                            style={{ color: glass.accent }}
                          >
                            Preview Sky
                          </button>
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() =>
                              void loadWeather(card.sampleQuery, false)
                            }
                            className="text-xs font-medium hover:underline underline-offset-2 cursor-pointer whitespace-nowrap"
                            style={{ color: glass.textSecondary }}
                          >
                            {card.sampleLabel}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}
        </main>

        <SettingsDrawer
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          countries={countries}
          settings={settings}
          onUpdateSettings={updateSettings}
          onSelectLocation={(query) => {
            void loadWeather(query, false);
          }}
          onDetectLocation={() => detectCurrentLocation(false)}
          locating={locating}
          previewWeather={previewWeather}
          onPreviewWeatherChange={setPreviewWeather}
          glass={glass}
        />

        <footer
          className="mt-12"
          style={{
            backgroundColor: glass.glassBgHeader,
            backdropFilter: `blur(${glass.blurPx}px)`,
            WebkitBackdropFilter: `blur(${glass.blurPx}px)`,
            borderTop: `1px solid ${glass.glassBorder}`,
          }}
        >
          <div
            className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs"
            style={{ color: glass.textSecondary }}
          >
            <span>Skyline Weather · Built with React &amp; Material UI</span>
            <span>OpenWeatherMap Geocoding &amp; Weather REST API</span>
          </div>
        </footer>
      </div>
    </ThemeProvider>
  );
}
