import { useEffect, useMemo, useState } from "react";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import Switch from "@mui/material/Switch";
import Slider from "@mui/material/Slider";
import Button from "@mui/material/Button";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import Divider from "@mui/material/Divider";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import CheckIcon from "@mui/icons-material/Check";
import PlaceIcon from "@mui/icons-material/Place";
import { fetchCities, fetchStates } from "../utils/locationsApi";
import type {
  AppSettings,
  CityOption,
  CountryOption,
  SavedLocation,
  StateOption,
  WeatherQuery,
} from "../types/weather";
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
  onSelectLocation: (query: WeatherQuery) => void;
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
  onSelectLocation,
  onDetectLocation,
  locating,
  previewWeather,
  onPreviewWeatherChange,
  glass,
}: SettingsDrawerProps) {
  const [countryToAdd, setCountryToAdd] = useState<CountryOption | null>(null);

  const [locCountry, setLocCountry] = useState<CountryOption | null>(null);
  const [states, setStates] = useState<StateOption[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [locState, setLocState] = useState<StateOption | null>(null);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [locCity, setLocCity] = useState<CityOption | null>(null);
  const [cityInput, setCityInput] = useState("");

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

  // Initialize location picker country from active country when drawer opens
  useEffect(() => {
    if (!open || countries.length === 0) return;
    setLocCountry((prev) => {
      if (prev && countryByCode.has(prev.isoCode)) return prev;
      return countryByCode.get(settings.activeCountryCode) || countries[0] || null;
    });
  }, [open, countries, countryByCode, settings.activeCountryCode]);

  // Fetch states when picker country changes
  useEffect(() => {
    if (!open || !locCountry) {
      setStates([]);
      setLocState(null);
      setCities([]);
      setLocCity(null);
      setCityInput("");
      return;
    }

    let cancelled = false;
    setStatesLoading(true);
    setLocState(null);
    setLocCity(null);
    setCityInput("");
    setCities([]);

    fetchStates(locCountry.isoCode)
      .then((list) => {
        if (!cancelled) {
          setStates(list);
          setStatesLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStates([]);
          setStatesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, locCountry]);

  // Fetch cities when state changes (or directly for countries with no subdivisions)
  useEffect(() => {
    if (!open || !locCountry || statesLoading) return;
    if (states.length > 0 && !locState) {
      setCities([]);
      setLocCity(null);
      return;
    }

    let cancelled = false;
    setCitiesLoading(true);
    setLocCity(null);

    fetchCities(locCountry.isoCode, locState?.isoCode)
      .then((list) => {
        if (!cancelled) {
          setCities(list);
          setCitiesLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCities([]);
          setCitiesLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, locCountry, locState, states.length, statesLoading]);

  const trimmedCityName = (locCity?.name || cityInput).trim();
  const canAddLocation = Boolean(locCountry && (trimmedCityName || locState));
  const pendingLocationId = locCountry
    ? `${locCountry.isoCode}|${locState?.isoCode || ""}|${(
        trimmedCityName ||
        locState?.name ||
        ""
      ).trim()}`.toLowerCase()
    : "";
  const isDuplicateLocation = Boolean(
    pendingLocationId &&
      settings.savedLocations.some((loc) => loc.id.toLowerCase() === pendingLocationId)
  );

  const handleAddLocation = () => {
    if (!locCountry || (!trimmedCityName && !locState)) return;
    const cityLabel = trimmedCityName || locState?.name || "";
    const id = `${locCountry.isoCode}|${locState?.isoCode || ""}|${cityLabel}`.toLowerCase();

    if (settings.savedLocations.some((loc) => loc.id.toLowerCase() === id)) {
      return;
    }

    const newLocation: SavedLocation = {
      id,
      countryCode: locCountry.isoCode,
      countryName: locCountry.name,
      stateCode: locState?.isoCode || undefined,
      stateName: locState?.name || undefined,
      city: cityLabel,
      lat:
        locCity &&
        typeof locCity.latitude === "number" &&
        Number.isFinite(locCity.latitude)
          ? locCity.latitude
          : undefined,
      lon:
        locCity &&
        typeof locCity.longitude === "number" &&
        Number.isFinite(locCity.longitude)
          ? locCity.longitude
          : undefined,
    };

    const nextCountryCodes = settings.savedCountryCodes.includes(
      locCountry.isoCode
    )
      ? settings.savedCountryCodes
      : [...settings.savedCountryCodes, locCountry.isoCode];

    onUpdateSettings({
      savedLocations: [...settings.savedLocations, newLocation],
      savedCountryCodes: nextCountryCodes,
    });
    setLocCity(null);
    setCityInput("");
  };

  const handleRemoveLocation = (id: string) => {
    onUpdateSettings({
      savedLocations: settings.savedLocations.filter((loc) => loc.id !== id),
    });
  };

  const handleOpenSavedLocation = (loc: SavedLocation) => {
    onSelectLocation({
      city: loc.city,
      state: loc.stateName,
      country: loc.countryCode,
      lat: loc.lat,
      lon: loc.lon,
    });
    onClose();
  };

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

          {/* Saved Cities & States */}
          <section className="space-y-3">
            <div>
              <Typography
                variant="subtitle2"
                sx={{ fontWeight: 600, color: glass.textPrimary }}
              >
                Saved Cities &amp; States
              </Typography>
              <Typography variant="caption" sx={{ color: glass.textSecondary }}>
                Save specific cities or states for one-click weather lookup.
              </Typography>
            </div>

            {settings.savedLocations.length > 0 ? (
              <div
                className="rounded-xl overflow-hidden"
                style={{ border: `1px solid ${glass.glassDivider}` }}
              >
                {settings.savedLocations.map((loc, idx) => {
                  const flag = countryByCode.get(loc.countryCode)?.flag || "📍";
                  const subtitleParts = [loc.stateName, loc.countryName || loc.countryCode].filter(
                    Boolean
                  );
                  return (
                    <div
                      key={loc.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 transition-colors"
                      style={{
                        borderTop:
                          idx > 0 ? `1px solid ${glass.glassDivider}` : undefined,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => handleOpenSavedLocation(loc)}
                        className="flex-1 flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                      >
                        <PlaceIcon
                          sx={{ fontSize: 17, color: glass.accent, flexShrink: 0 }}
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-sm font-medium truncate leading-tight"
                            style={{ color: glass.textPrimary }}
                          >
                            {loc.city}
                          </p>
                          <p
                            className="text-xs truncate leading-tight mt-0.5"
                            style={{ color: glass.textSecondary }}
                          >
                            <span aria-hidden="true" className="mr-1">
                              {flag}
                            </span>
                            {subtitleParts.join(", ")}
                          </p>
                        </div>
                      </button>
                      <IconButton
                        size="small"
                        aria-label={`Remove ${loc.city}`}
                        onClick={() => handleRemoveLocation(loc.id)}
                        sx={{
                          color: glass.textSecondary,
                          "&:hover": { color: "#ef4444" },
                        }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p
                className="text-xs rounded-xl px-3.5 py-2.5"
                style={{
                  color: glass.textSecondary,
                  border: `1px dashed ${glass.glassDivider}`,
                }}
              >
                No saved cities yet. Choose a country, state, and city below to add one.
              </p>
            )}

            {/* Add City / State form */}
            <div className="space-y-3 pt-1">
              <div>
                <label htmlFor="settings-loc-country" className="field-label">
                  Country
                </label>
                <Autocomplete
                  id="settings-loc-country"
                  size="small"
                  fullWidth
                  options={countries}
                  value={locCountry}
                  onChange={(_e, value) => setLocCountry(value)}
                  getOptionLabel={(opt) => `${opt.flag} ${opt.name}`}
                  isOptionEqualToValue={(opt, val) => opt.isoCode === val.isoCode}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      hiddenLabel
                      placeholder="Select country..."
                      sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
                    />
                  )}
                />
              </div>

              <div>
                <label htmlFor="settings-loc-state" className="field-label">
                  State / Province
                </label>
                <Autocomplete
                  id="settings-loc-state"
                  size="small"
                  fullWidth
                  disabled={!locCountry || statesLoading || states.length === 0}
                  loading={statesLoading}
                  options={states}
                  value={locState}
                  onChange={(_e, value) => setLocState(value)}
                  getOptionLabel={(opt) => opt.name}
                  isOptionEqualToValue={(opt, val) => opt.isoCode === val.isoCode}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      hiddenLabel
                      placeholder={
                        !locCountry
                          ? "Choose country first"
                          : statesLoading
                          ? "Loading states..."
                          : states.length === 0
                          ? "No states listed"
                          : "Select state or province..."
                      }
                      sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
                      slotProps={{
                        input: {
                          ...params.slotProps.input,
                          endAdornment: (
                            <>
                              {statesLoading ? (
                                <CircularProgress color="inherit" size={16} />
                              ) : null}
                              {params.slotProps.input.endAdornment}
                            </>
                          ),
                        },
                      }}
                    />
                  )}
                />
              </div>

              <div>
                <label htmlFor="settings-loc-city" className="field-label">
                  City
                </label>
                <div className="flex items-stretch gap-2">
                  <Autocomplete<CityOption, false, false, true>
                    id="settings-loc-city"
                    size="small"
                    fullWidth
                    freeSolo
                    disabled={
                      !locCountry ||
                      statesLoading ||
                      (states.length > 0 && !locState)
                    }
                    loading={citiesLoading}
                    options={cities}
                    value={locCity}
                    inputValue={cityInput}
                    onInputChange={(_e, newInput, reason) => {
                      setCityInput(newInput);
                      if (reason === "input" && locCity && newInput !== locCity.name) {
                        setLocCity(null);
                      }
                    }}
                    onChange={(_e, value) => {
                      if (typeof value === "string") {
                        setLocCity(null);
                        setCityInput(value);
                      } else {
                        setLocCity(value);
                        setCityInput(value ? value.name : "");
                      }
                    }}
                    getOptionLabel={(opt) =>
                      typeof opt === "string" ? opt : opt.name
                    }
                    isOptionEqualToValue={(opt, val) => {
                      if (typeof opt === "string" || typeof val === "string") {
                        const optLabel = typeof opt === "string" ? opt : opt.name;
                        const valLabel = typeof val === "string" ? val : val.name;
                        return optLabel === valLabel;
                      }
                      return (
                        opt.name === val.name && opt.stateCode === val.stateCode
                      );
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        hiddenLabel
                        placeholder={
                          !locCountry
                            ? "Choose country first"
                            : states.length > 0 && !locState
                            ? "Choose state first"
                            : citiesLoading
                            ? "Loading cities..."
                            : "Select or type city..."
                        }
                        sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
                        slotProps={{
                          input: {
                            ...params.slotProps.input,
                            endAdornment: (
                              <>
                                {citiesLoading ? (
                                  <CircularProgress color="inherit" size={16} />
                                ) : null}
                                {params.slotProps.input.endAdornment}
                              </>
                            ),
                          },
                        }}
                      />
                    )}
                  />
                  <Button
                    variant="contained"
                    color="primary"
                    disabled={!canAddLocation || isDuplicateLocation}
                    onClick={handleAddLocation}
                    sx={{ minWidth: 44, height: 42, px: 1.75, flexShrink: 0 }}
                    aria-label="Add selected city and state"
                  >
                    <AddIcon fontSize="small" />
                  </Button>
                </div>
                {isDuplicateLocation && (
                  <p className="text-xs mt-1" style={{ color: glass.textSecondary }}>
                    This location is already saved.
                  </p>
                )}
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
