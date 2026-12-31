import { useMemo, useState } from "react";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Switch from "@mui/material/Switch";
import Slider from "@mui/material/Slider";
import Button from "@mui/material/Button";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import Divider from "@mui/material/Divider";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import CheckIcon from "@mui/icons-material/Check";
import type { AppSettings, CountryOption } from "../types/weather";
import {
  SKY_PREVIEW_OPTIONS,
  type GlassTokens,
  type PreviewWeatherOption,
} from "../utils/weatherAtmosphere";

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  countries: CountryOption[];
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDetectLocation: () => void;
  locating: boolean;
  previewWeather: PreviewWeatherOption;
  onPreviewWeatherChange: (option: PreviewWeatherOption) => void;
  glass: GlassTokens;
}

export default function SettingsDrawer({
  open,
  onClose,
  countries,
  settings,
  onUpdateSettings,
  onDetectLocation,
  locating,
  previewWeather,
  onPreviewWeatherChange,
  glass,
}: SettingsDrawerProps) {
  const [countryToAdd, setCountryToAdd] = useState<CountryOption | null>(null);

  const countryByCode = useMemo(() => {
    const map = new Map<string, CountryOption>();
    for (const c of countries) {
      map.set(c.isoCode, c);
    }
    return map;
  }, [countries]);

  const savedCountries = useMemo(
    () =>
      settings.savedCountryCodes
        .map((code) => countryByCode.get(code))
        .filter((c): c is CountryOption => Boolean(c)),
    [settings.savedCountryCodes, countryByCode]
  );

  const availableToAdd = useMemo(
    () =>
      countries.filter((c) => !settings.savedCountryCodes.includes(c.isoCode)),
    [countries, settings.savedCountryCodes]
  );

  const handleAddCountry = () => {
    if (!countryToAdd) return;
    if (!settings.savedCountryCodes.includes(countryToAdd.isoCode)) {
      onUpdateSettings({
        savedCountryCodes: [
          ...settings.savedCountryCodes,
          countryToAdd.isoCode,
        ],
      });
    }
    setCountryToAdd(null);
  };

  const handleSelectActiveCountry = (isoCode: string) => {
    onUpdateSettings({ activeCountryCode: isoCode });
  };

  const handleRemoveCountry = (isoCode: string) => {
    if (settings.savedCountryCodes.length <= 1) return;
    const nextSaved = settings.savedCountryCodes.filter((c) => c !== isoCode);
    const nextActive =
      settings.activeCountryCode === isoCode
        ? nextSaved[0]
        : settings.activeCountryCode;
    onUpdateSettings({
      savedCountryCodes: nextSaved,
      activeCountryCode: nextActive,
    });
  };

  const activeCountryName =
    countryByCode.get(settings.activeCountryCode)?.name ||
    settings.activeCountryCode;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100%", sm: 390 },
            maxWidth: "100vw",
          },
        },
      }}
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div
          className="px-6 py-4 flex items-center justify-between"
          style={{ borderBottom: `1px solid ${glass.glassDivider}` }}
        >
          <div>
            <Typography
              variant="h6"
              component="h2"
              sx={{
                fontFamily: "var(--font-display)",
                fontWeight: 700,
                fontSize: "1.1rem",
                color: glass.textPrimary,
              }}
            >
              Settings
            </Typography>
            <Typography variant="caption" sx={{ color: glass.textSecondary }}>
              Saved automatically in this browser
            </Typography>
          </div>
          <IconButton
            aria-label="Close settings"
            onClick={onClose}
            size="small"
            sx={{ color: glass.textPrimary }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Background & Glass Controls */}
          <section className="space-y-4">
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, color: glass.textPrimary }}
            >
              Atmosphere &amp; Glass Theme
            </Typography>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p
                  className="text-sm font-medium"
                  style={{ color: glass.textPrimary }}
                >
                  Background Weather Animations
                </p>
                <p className="text-xs" style={{ color: glass.textSecondary }}>
                  Animated sunny birds, rain, storms, clouds, snow, and wind.
                </p>
              </div>
              <Switch
                checked={settings.animationsEnabled}
                onChange={(e) =>
                  onUpdateSettings({ animationsEnabled: e.target.checked })
                }
                slotProps={{
                  input: { "aria-label": "Toggle background weather animations" },
                }}
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className="font-medium"
                  style={{ color: glass.textPrimary }}
                >
                  Glass Intensity
                </span>
                <span
                  className="font-mono tabular-nums"
                  style={{ color: glass.textSecondary }}
                >
                  {settings.glassIntensity}%
                </span>
              </div>
              <Slider
                value={settings.glassIntensity}
                min={10}
                max={90}
                step={5}
                onChange={(_e, value) => {
                  const next = Array.isArray(value) ? value[0] : value;
                  onUpdateSettings({ glassIntensity: next });
                }}
                aria-label="Glass transparency and blur intensity"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p
                  className="text-xs font-medium"
                  style={{ color: glass.textSecondary }}
                >
                  Sky Preview
                </p>
                {previewWeather !== "live" && (
                  <button
                    type="button"
                    onClick={() => onPreviewWeatherChange("live")}
                    className="text-xs font-semibold underline underline-offset-2 cursor-pointer"
                    style={{ color: glass.accent }}
                  >
                    Live Weather
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {SKY_PREVIEW_OPTIONS.map((opt) => {
                  const active = previewWeather === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onPreviewWeatherChange(opt.id)}
                      className="px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-all whitespace-nowrap"
                      style={{
                        backgroundColor: active
                          ? glass.accent
                          : glass.isDark
                          ? "rgba(255, 255, 255, 0.10)"
                          : "rgba(255, 255, 255, 0.30)",
                        color: active ? glass.accentContrast : glass.textPrimary,
                        border: `1px solid ${
                          active ? glass.accent : glass.glassBorder
                        }`,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <Divider />

          {/* Saved Countries & Active Country */}
          <section className="space-y-3">
            <div>
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 600, color: glass.textPrimary }}
              >
                Saved Countries
              </Typography>
              <Typography variant="caption" sx={{ color: glass.textSecondary }}>
                Click a country to set it as your active default ({activeCountryName}).
              </Typography>
            </div>

            <div
              className="rounded-xl overflow-hidden"
              style={{ border: `1px solid ${glass.glassDivider}` }}
            >
              {savedCountries.map((country, idx) => {
                const isActive =
                  country.isoCode === settings.activeCountryCode;
                return (
                  <div
                    key={country.isoCode}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors"
                    style={{
                      backgroundColor: isActive
                        ? glass.isDark
                          ? "rgba(96, 165, 250, 0.18)"
                          : "rgba(29, 78, 216, 0.12)"
                        : "transparent",
                      borderTop:
                        idx > 0 ? `1px solid ${glass.glassDivider}` : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectActiveCountry(country.isoCode)}
                      className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                    >
                      <span
                        className="text-base leading-none shrink-0"
                        aria-hidden="true"
                      >
                        {country.flag}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          isActive ? "font-semibold" : ""
                        }`}
                        style={{
                          color: isActive ? glass.accent : glass.textPrimary,
                        }}
                      >
                        {country.name}
                      </span>
                      <span
                        className="text-xs font-mono shrink-0"
                        style={{ color: glass.textMuted }}
                      >
                        {country.isoCode}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {isActive && (
                        <CheckIcon
                          sx={{ fontSize: 17, color: glass.accent, mr: 0.5 }}
                          aria-label="Active country"
                        />
                      )}
                      <IconButton
                        size="small"
                        aria-label={`Remove ${country.name}`}
                        disabled={settings.savedCountryCodes.length <= 1}
                        onClick={() => handleRemoveCountry(country.isoCode)}
                        sx={{
                          color: glass.textSecondary,
                          "&:hover": { color: "#ef4444" },
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add new country with static label above input */}
            <div>
              <label htmlFor="settings-add-country" className="field-label">
                Add country
              </label>
              <div className="flex items-stretch gap-2">
                <Autocomplete
                  id="settings-add-country"
                  size="small"
                  fullWidth
                  options={availableToAdd}
                  value={countryToAdd}
                  onChange={(_e, value) => setCountryToAdd(value)}
                  getOptionLabel={(opt) => `${opt.flag} ${opt.name} (${opt.isoCode})`}
                  isOptionEqualToValue={(opt, val) => opt.isoCode === val.isoCode}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      hiddenLabel
                      placeholder="Search country..."
                      sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
                    />
                  )}
                />
                <Button
                  variant="contained"
                  color="primary"
                  disabled={!countryToAdd}
                  onClick={handleAddCountry}
                  sx={{ minWidth: 44, height: 42, px: 1.75, flexShrink: 0 }}
                  aria-label="Add selected country"
                >
                  <AddIcon fontSize="small" />
                </Button>
              </div>
            </div>
          </section>

          <Divider />

          {/* Preferences */}
          <section className="space-y-4">
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, color: glass.textPrimary }}
            >
              Search &amp; Display Preferences
            </Typography>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p
                  className="text-sm font-medium"
                  style={{ color: glass.textPrimary }}
                >
                  Filter search to active country
                </p>
                <p className="text-xs" style={{ color: glass.textSecondary }}>
                  Prioritize matches inside {activeCountryName} when typing city names.
                </p>
              </div>
              <Switch
                checked={settings.filterByActiveCountry}
                onChange={(e) =>
                  onUpdateSettings({ filterByActiveCountry: e.target.checked })
                }
                slotProps={{
                  input: { "aria-label": "Filter search to active country" },
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p
                  className="text-sm font-medium"
                  style={{ color: glass.textPrimary }}
                >
                  Auto-detect location on startup
                </p>
                <p className="text-xs" style={{ color: glass.textSecondary }}>
                  Request GPS permission when the app opens.
                </p>
              </div>
              <Switch
                checked={settings.autoDetectOnStartup}
                onChange={(e) =>
                  onUpdateSettings({ autoDetectOnStartup: e.target.checked })
                }
                slotProps={{
                  input: { "aria-label": "Auto-detect location on startup" },
                }}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <p
                  className="text-sm font-medium"
                  style={{ color: glass.textPrimary }}
                >
                  Use Fahrenheit (°F)
                </p>
                <p className="text-xs" style={{ color: glass.textSecondary }}>
                  Switch displayed temperatures and wind speeds to imperial units.
                </p>
              </div>
              <Switch
                checked={settings.unit === "F"}
                onChange={(e) =>
                  onUpdateSettings({ unit: e.target.checked ? "F" : "C" })
                }
                slotProps={{
                  input: { "aria-label": "Use Fahrenheit units" },
                }}
              />
            </div>
          </section>

          <Divider />

          <section className="space-y-2.5">
            <Typography
              variant="subtitle2"
              sx={{ fontWeight: 600, color: glass.textPrimary }}
            >
              Current Location
            </Typography>
            <Button
              variant="outlined"
              color="primary"
              fullWidth
              disabled={locating}
              startIcon={<MyLocationIcon fontSize="small" />}
              onClick={() => {
                onDetectLocation();
                onClose();
              }}
            >
              {locating ? "Detecting location…" : "Use My Current Location"}
            </Button>
          </section>
        </div>
      </div>
    </Drawer>
  );
}
