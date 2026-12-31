import Card from "@mui/material/Card";
import CardMedia from "@mui/material/CardMedia";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Skeleton from "@mui/material/Skeleton";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import ThunderstormIcon from "@mui/icons-material/Thunderstorm";
import CloudIcon from "@mui/icons-material/Cloud";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import AirIcon from "@mui/icons-material/Air";
import ThermostatIcon from "@mui/icons-material/Thermostat";
import CompressIcon from "@mui/icons-material/Compress";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import {
  formatTemp,
  formatWind,
  getWeatherTier,
  type TemperatureUnit,
  type WeatherInfo,
  type WeatherTier,
} from "../types/weather";
import { getWeatherBannerUri } from "../utils/weatherBanners";
import type { GlassTokens } from "../utils/weatherAtmosphere";

interface InfoBoxProps {
  info: WeatherInfo | null;
  unit: TemperatureUnit;
  loading: boolean;
  glass: GlassTokens;
}

const TIER_META: Record<WeatherTier, { label: string }> = {
  freezing: { label: "Freezing / Snow" },
  rainy: { label: "Rain / Storm" },
  hot: { label: "Warm / Sunny" },
  cool: { label: "Cool / Mild" },
};

function renderTierIcon(tier: WeatherTier, size = 34) {
  switch (tier) {
    case "freezing":
      return <AcUnitIcon sx={{ fontSize: size, color: "#e0f2fe" }} />;
    case "rainy":
      return <ThunderstormIcon sx={{ fontSize: size, color: "#fef3c7" }} />;
    case "hot":
      return <WbSunnyIcon sx={{ fontSize: size, color: "#fde047" }} />;
    case "cool":
    default:
      return <CloudIcon sx={{ fontSize: size, color: "#f1f5f9" }} />;
  }
}

export default function InfoBox({ info, unit, loading, glass }: InfoBoxProps) {
  if (loading && !info) {
    return (
      <Card className="h-full flex flex-col overflow-hidden rounded-2xl">
        <Skeleton variant="rectangular" height={224} animation="wave" />
        <CardContent sx={{ p: 3, flex: 1 }}>
          <Skeleton variant="text" width="45%" height={36} />
          <Skeleton variant="text" width="30%" height={24} sx={{ mb: 2 }} />
          <Skeleton variant="text" width="52%" height={68} />
          <div
            className="mt-6 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-4"
            style={{ borderTop: `1px solid ${glass.glassDivider}` }}
          >
            <Skeleton variant="rounded" height={54} />
            <Skeleton variant="rounded" height={54} />
            <Skeleton variant="rounded" height={54} />
            <Skeleton variant="rounded" height={54} />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!info) {
    return (
      <Card className="h-full flex flex-col items-center justify-center p-10 text-center rounded-2xl">
        <CloudIcon sx={{ fontSize: 48, color: glass.textMuted, mb: 2 }} />
        <Typography variant="h6" sx={{ color: glass.textPrimary, mb: 1 }}>
          No city selected
        </Typography>
        <Typography variant="body2" sx={{ color: glass.textSecondary, maxWidth: 320 }}>
          Enter a city name or choose a Country, State, and City above to view live weather.
        </Typography>
      </Card>
    );
  }

  const tier = getWeatherTier(info);
  const bannerUri = getWeatherBannerUri(tier, info.temp);

  // Module 4 exercise: red if > 30°C, blue if < 10°C (tuned for light/dark glass contrast)
  const tempColor =
    info.temp > 30
      ? glass.tempHot
      : info.temp < 10
      ? glass.tempCold
      : glass.tempNeutral;
  const tempCategory =
    info.temp <= 0
      ? "Freezing"
      : info.temp < 10
      ? "Cold"
      : info.temp > 30
      ? "Hot"
      : info.temp > 22
      ? "Warm"
      : "Mild";

  const conditionDisplay =
    info.weather.charAt(0).toUpperCase() + info.weather.slice(1);

  return (
    <Card
      className="h-full flex flex-col overflow-hidden rounded-2xl"
      sx={{
        opacity: loading ? 0.72 : 1,
        transition: "opacity 180ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div className="relative">
        <CardMedia
          component="img"
          image={bannerUri}
          alt={`${conditionDisplay} atmospheric banner for ${info.city}`}
          sx={{
            height: 212,
            width: "100%",
            objectFit: "cover",
            display: "block",
            opacity: glass.isDark ? 0.52 : 0.62,
            maskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.72) 62%, rgba(0,0,0,0.18) 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.72) 62%, rgba(0,0,0,0.18) 100%)",
            transition: "opacity 320ms ease",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 px-6 pb-5 pt-14 flex items-end justify-between gap-4"
          style={{
            background: glass.isDark
              ? "linear-gradient(to top, rgba(15, 23, 42, 0.56), rgba(15, 23, 42, 0))"
              : "linear-gradient(to top, rgba(15, 23, 42, 0.42), rgba(15, 23, 42, 0))",
          }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-white">
              <Typography
                variant="h4"
                component="h2"
                className="truncate"
                sx={{
                  color: "#ffffff",
                  fontSize: { xs: "1.6rem", sm: "1.95rem" },
                  lineHeight: 1.15,
                  letterSpacing: "-0.02em",
                }}
              >
                {info.city}
              </Typography>
              {(info.state || info.country) && (
                <Typography
                  component="span"
                  sx={{
                    color: "rgba(255, 255, 255, 0.88)",
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.9rem",
                    fontWeight: 500,
                    letterSpacing: "0.02em",
                  }}
                >
                  {[info.state, info.country].filter(Boolean).join(", ")}
                </Typography>
              )}
            </div>
            <Typography
              variant="body2"
              sx={{
                color: "rgba(255, 255, 255, 0.88)",
                mt: 0.5,
                fontSize: "0.9rem",
              }}
            >
              {conditionDisplay} · {TIER_META[tier].label}
            </Typography>
          </div>
          <div
            className="shrink-0 flex items-center justify-center w-12 h-12 rounded-xl"
            style={{
              backgroundColor: "rgba(255, 255, 255, 0.18)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              border: "1px solid rgba(255, 255, 255, 0.25)",
            }}
            aria-label={TIER_META[tier].label}
          >
            {renderTierIcon(tier, 30)}
          </div>
        </div>
      </div>

      <CardContent
        sx={{
          p: { xs: 2.5, sm: 3.5 },
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 3,
        }}
      >
        {/* Main Temperature Readout */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <Typography
              variant="body2"
              sx={{
                color: glass.textSecondary,
                fontSize: "0.82rem",
                fontWeight: 500,
                mb: 0.5,
              }}
            >
              Current temperature · {tempCategory}
            </Typography>
            <Typography
              component="p"
              className="tabular-nums"
              sx={{
                color: tempColor,
                fontFamily: "var(--font-display)",
                fontWeight: 700,
                fontSize: { xs: "3.25rem", sm: "4rem" },
                lineHeight: 1,
                letterSpacing: "-0.035em",
                textShadow: glass.isDark
                  ? "0 2px 12px rgba(2, 6, 23, 0.48)"
                  : "0 1px 2px rgba(255, 255, 255, 0.35)",
                transition: "color 220ms ease",
              }}
            >
              {formatTemp(info.temp, unit, 1)}
            </Typography>
          </div>

          <div className="flex flex-col sm:items-end gap-1">
            <Typography
              variant="body2"
              className="tabular-nums"
              sx={{
                color: glass.textPrimary,
                fontFamily: "var(--font-mono)",
                fontSize: "0.875rem",
                fontWeight: 500,
              }}
            >
              H {formatTemp(info.tempMax, unit, 1)} / L{" "}
              {formatTemp(info.tempMin, unit, 1)}
            </Typography>
            <Typography
              variant="body2"
              className="tabular-nums"
              sx={{ color: glass.textSecondary, fontSize: "0.85rem" }}
            >
              Feels like {formatTemp(info.feelsLike, unit, 1)}
            </Typography>
          </div>
        </div>

        {/* Hairline-separated Metrics Grid */}
        <div
          className="pt-5 grid grid-cols-2 sm:grid-cols-4 gap-x-5 gap-y-4"
          style={{ borderTop: `1px solid ${glass.glassDivider}` }}
        >
          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-medium mb-1"
              style={{ color: glass.textSecondary }}
            >
              <WaterDropOutlinedIcon sx={{ fontSize: 15 }} />
              <span>Humidity</span>
            </div>
            <Typography
              component="p"
              className="tabular-nums"
              sx={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                fontSize: "1.125rem",
                color: glass.textPrimary,
              }}
            >
              {info.humidity}%
            </Typography>
          </div>

          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-medium mb-1"
              style={{ color: glass.textSecondary }}
            >
              <AirIcon sx={{ fontSize: 15 }} />
              <span>Wind Speed</span>
            </div>
            <Typography
              component="p"
              className="tabular-nums"
              sx={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                fontSize: "1.125rem",
                color: glass.textPrimary,
              }}
            >
              {formatWind(info.windSpeed, unit)}
            </Typography>
          </div>

          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-medium mb-1"
              style={{ color: glass.textSecondary }}
            >
              <ThermostatIcon sx={{ fontSize: 15 }} />
              <span>Range</span>
            </div>
            <Typography
              component="p"
              className="tabular-nums"
              sx={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                fontSize: "1.125rem",
                color: glass.textPrimary,
              }}
            >
              {Math.round(info.tempMax - info.tempMin)}° diff
            </Typography>
          </div>

          <div>
            <div
              className="flex items-center gap-1.5 text-xs font-medium mb-1"
              style={{ color: glass.textSecondary }}
            >
              {info.pressure ? (
                <CompressIcon sx={{ fontSize: 15 }} />
              ) : (
                <VisibilityOutlinedIcon sx={{ fontSize: 15 }} />
              )}
              <span>{info.pressure ? "Pressure" : "Visibility"}</span>
            </div>
            <Typography
              component="p"
              className="tabular-nums"
              sx={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                fontSize: "1.125rem",
                color: glass.textPrimary,
              }}
            >
              {info.pressure
                ? `${info.pressure} hPa`
                : info.visibility !== undefined
                ? `${info.visibility} km`
                : "Clear"}
            </Typography>
          </div>
        </div>

        {/* Source Attribution Metadata */}
        <div
          className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            borderTop: `1px solid ${glass.glassDivider}`,
            color: glass.textSecondary,
          }}
        >
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>
              Source:{" "}
              {info.source === "openweathermap"
                ? "OpenWeatherMap REST API"
                : "Live Google Search"}
            </span>
            {info.coord && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {info.coord.lat.toFixed(2)}, {info.coord.lon.toFixed(2)}
                </span>
              </>
            )}
          </div>
          {info.sources && info.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {info.sources.slice(0, 2).map((src) => {
                let label = src.title || "";
                if (!label) {
                  try {
                    label = new URL(src.url).hostname.replace(/^www\./, "");
                  } catch {
                    label = "Source";
                  }
                }
                return (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:underline underline-offset-2 whitespace-nowrap font-medium"
                    style={{ color: glass.accent }}
                  >
                    {label.length > 26 ? `${label.slice(0, 24)}…` : label}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
