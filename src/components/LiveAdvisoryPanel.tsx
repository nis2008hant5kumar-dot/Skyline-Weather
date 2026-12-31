import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import Skeleton from "@mui/material/Skeleton";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import TravelExploreIcon from "@mui/icons-material/TravelExplore";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import {
  formatTemp,
  type ForecastSlot,
  type TemperatureUnit,
  type WeatherBrief,
  type WeatherInfo,
} from "../types/weather";
import type { GlassTokens } from "../utils/weatherAtmosphere";

interface LiveAdvisoryPanelProps {
  weatherInfo: WeatherInfo | null;
  unit: TemperatureUnit;
  forecast: ForecastSlot[];
  forecastLoading: boolean;
  brief: WeatherBrief | null;
  loading: boolean;
  error: string | null;
  onLoadBrief: () => void;
  glass: GlassTokens;
}

export default function LiveAdvisoryPanel({
  weatherInfo,
  unit,
  forecast,
  forecastLoading,
  brief,
  loading,
  error,
  onLoadBrief,
  glass,
}: LiveAdvisoryPanelProps) {
  return (
    <Card className="h-full flex flex-col rounded-2xl">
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
        {/* Top Section: Real OpenWeatherMap Upcoming 3-Hour Forecast */}
        <div>
          <div
            className="pb-3.5 flex items-baseline justify-between gap-2"
            style={{ borderBottom: `1px solid ${glass.glassDivider}` }}
          >
            <div>
              <Typography
                variant="h6"
                component="h3"
                sx={{
                  color: glass.textPrimary,
                  fontSize: "1.05rem",
                  lineHeight: 1.3,
                }}
              >
                Upcoming Forecast
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  color: glass.textSecondary,
                  fontSize: "0.8rem",
                  mt: 0.25,
                }}
              >
                {weatherInfo
                  ? `${weatherInfo.city} · 3-hour intervals (UTC)`
                  : "Next intervals for searched city"}
              </Typography>
            </div>
            {weatherInfo?.clouds !== undefined && (
              <span
                className="text-xs tabular-nums font-mono whitespace-nowrap"
                style={{ color: glass.textSecondary }}
              >
                Cloud {weatherInfo.clouds}%
              </span>
            )}
          </div>

          {forecastLoading ? (
            <div className="pt-3 space-y-2.5">
              {[0, 1, 2, 3].map((idx) => (
                <Skeleton key={idx} variant="rounded" height={34} />
              ))}
            </div>
          ) : forecast.length > 0 ? (
            <div className="mt-1">
              {forecast.map((slot, index) => {
                const desc =
                  slot.weather.charAt(0).toUpperCase() + slot.weather.slice(1);
                return (
                  <div
                    key={`${slot.dt}-${slot.timeLabel}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    style={{
                      textShadow: glass.textShadow,
                      ...(index > 0
                        ? { borderTop: `1px solid ${glass.glassDivider}` }
                        : {}),
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="font-mono tabular-nums text-xs font-medium w-11 shrink-0"
                        style={{ color: glass.textSecondary }}
                      >
                        {slot.timeLabel}
                      </span>
                      <span
                        className="truncate"
                        style={{ color: glass.textPrimary }}
                      >
                        {desc}
                      </span>
                    </div>

                    <div className="flex items-center gap-3.5 shrink-0">
                      <span
                        className="inline-flex items-center gap-1 text-xs font-mono tabular-nums w-12 justify-end"
                        style={{ color: glass.textSecondary }}
                        title="Precipitation probability"
                      >
                        <WaterDropOutlinedIcon sx={{ fontSize: 13 }} />
                        {slot.pop}%
                      </span>
                      <span
                        className="font-mono tabular-nums font-semibold w-14 text-right"
                        style={{
                          color:
                            slot.temp > 30
                              ? glass.tempHot
                              : slot.temp < 10
                              ? glass.tempCold
                              : glass.tempNeutral,
                        }}
                      >
                        {formatTemp(slot.temp, unit, 0)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-4 text-sm" style={{ color: glass.textSecondary }}>
              {weatherInfo
                ? "Hourly interval data is not available for this lookup."
                : "Search for a city to inspect upcoming forecast intervals."}
            </div>
          )}
        </div>

        {/* Bottom Section: On-Demand Google Search Grounded Outlook */}
        <div
          className="pt-4 flex-1 flex flex-col justify-between gap-3"
          style={{ borderTop: `1px solid ${glass.glassDivider}` }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <Typography
                variant="subtitle2"
                component="h4"
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 600,
                  color: glass.textPrimary,
                  fontSize: "0.95rem",
                }}
              >
                Web Weather Brief
              </Typography>
              <Typography
                variant="caption"
                sx={{ color: glass.textSecondary, display: "block" }}
              >
                Live advisories, air quality, and cited sources
              </Typography>
            </div>
            <Button
              variant={brief ? "outlined" : "contained"}
              color="primary"
              size="small"
              disabled={!weatherInfo || loading}
              startIcon={<TravelExploreIcon sx={{ fontSize: 16 }} />}
              onClick={onLoadBrief}
              sx={{
                minHeight: 34,
                px: 1.75,
                fontSize: "0.78rem",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {loading ? "Loading" : brief ? "Refresh Brief" : "Load Web Brief"}
            </Button>
          </div>

          {loading ? (
            <div className="space-y-2 pt-1">
              <Skeleton variant="text" width="94%" height={18} />
              <Skeleton variant="text" width="82%" height={18} />
              <Skeleton variant="text" width="68%" height={18} />
            </div>
          ) : error ? (
            <Alert severity="info" sx={{ fontSize: "0.8rem", py: 0.5 }}>
              {error}
            </Alert>
          ) : brief ? (
            <div className="space-y-2.5 text-sm">
              <p
                className="leading-relaxed"
                style={{ color: glass.textSecondary }}
              >
                {brief.summary}
              </p>
              <div
                className="pt-2 space-y-1.5 text-xs"
                style={{
                  borderTop: `1px solid ${glass.glassDivider}`,
                  color: glass.textSecondary,
                }}
              >
                <p>
                  <span
                    className="font-semibold"
                    style={{ color: glass.textPrimary }}
                  >
                    Alerts:{" "}
                  </span>
                  {brief.advisory}
                </p>
                <p>
                  <span
                    className="font-semibold"
                    style={{ color: glass.textPrimary }}
                  >
                    Air &amp; UV:{" "}
                  </span>
                  {brief.airQualityNote}
                </p>
                <p>
                  <span
                    className="font-semibold"
                    style={{ color: glass.textPrimary }}
                  >
                    Tip:{" "}
                  </span>
                  {brief.practicalTip}
                </p>
              </div>
              {brief.sources.length > 0 && (
                <div className="pt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {brief.sources.map((src) => {
                    let displayLabel = src.title || "";
                    if (!displayLabel) {
                      try {
                        displayLabel = new URL(src.url).hostname.replace(
                          /^www\./,
                          ""
                        );
                      } catch {
                        displayLabel = "Source";
                      }
                    }
                    return (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium hover:underline underline-offset-2"
                        style={{ color: glass.accent }}
                      >
                        <span className="truncate max-w-[160px]">
                          {displayLabel}
                        </span>
                        <OpenInNewIcon sx={{ fontSize: 12 }} />
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <p
              className="text-xs leading-relaxed"
              style={{ color: glass.textSecondary }}
            >
              Click <strong>Load Web Brief</strong> to fetch real-time local advisories, air quality notes, and web-cited weather reports for{" "}
              {weatherInfo?.city || "the selected city"}.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
