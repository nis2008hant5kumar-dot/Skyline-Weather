import { useEffect, useMemo, useState } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import CircularProgress from "@mui/material/CircularProgress";
import type {
  CityOption,
  CountryOption,
  StateOption,
  WeatherQuery,
} from "../types/weather";

interface LocationSelectorProps {
  countries: CountryOption[];
  savedCountryCodes: string[];
  activeCountryCode: string;
  onSelectLocation: (query: WeatherQuery) => void;
  disabled?: boolean;
}

export default function LocationSelector({
  countries,
  savedCountryCodes,
  activeCountryCode,
  onSelectLocation,
  disabled = false,
}: LocationSelectorProps) {
  const [selectedCountry, setSelectedCountry] = useState<CountryOption | null>(
    null
  );
  const [states, setStates] = useState<StateOption[]>([]);
  const [statesLoading, setStatesLoading] = useState(false);
  const [selectedState, setSelectedState] = useState<StateOption | null>(null);

  const [cities, setCities] = useState<CityOption[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [selectedCity, setSelectedCity] = useState<CityOption | null>(null);

  const orderedCountries = useMemo(() => {
    const savedSet = new Set(savedCountryCodes);
    const saved = countries.filter((c) => savedSet.has(c.isoCode));
    const others = countries.filter((c) => !savedSet.has(c.isoCode));
    return [...saved, ...others];
  }, [countries, savedCountryCodes]);

  useEffect(() => {
    if (countries.length === 0) return;
    const match = countries.find((c) => c.isoCode === activeCountryCode) || null;
    if (match && selectedCountry?.isoCode !== match.isoCode) {
      setSelectedCountry(match);
      setSelectedState(null);
      setSelectedCity(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCountryCode, countries]);

  useEffect(() => {
    if (!selectedCountry) {
      setStates([]);
      setCities([]);
      return;
    }

    let cancelled = false;
    setStatesLoading(true);
    setSelectedState(null);
    setSelectedCity(null);
    setCities([]);

    fetch(
      `/api/locations/states?country=${encodeURIComponent(
        selectedCountry.isoCode
      )}`
    )
      .then((res) => (res.ok ? res.json() : []))
      .then((data: StateOption[]) => {
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        setStates(list);
        if (list.length === 0) {
          setCitiesLoading(true);
          fetch(
            `/api/locations/cities?country=${encodeURIComponent(
              selectedCountry.isoCode
            )}`
          )
            .then((r) => (r.ok ? r.json() : []))
            .then((cityData: CityOption[]) => {
              if (!cancelled) {
                setCities(Array.isArray(cityData) ? cityData : []);
              }
            })
            .catch(() => {
              if (!cancelled) setCities([]);
            })
            .finally(() => {
              if (!cancelled) setCitiesLoading(false);
            });
        }
      })
      .catch(() => {
        if (!cancelled) setStates([]);
      })
      .finally(() => {
        if (!cancelled) setStatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCountry]);

  useEffect(() => {
    if (!selectedCountry || !selectedState) {
      return;
    }

    let cancelled = false;
    setCitiesLoading(true);
    setSelectedCity(null);

    fetch(
      `/api/locations/cities?country=${encodeURIComponent(
        selectedCountry.isoCode
      )}&state=${encodeURIComponent(selectedState.isoCode)}`
    )
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CityOption[]) => {
        if (!cancelled) {
          setCities(Array.isArray(data) ? data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      })
      .finally(() => {
        if (!cancelled) setCitiesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCountry, selectedState]);

  const savedSet = useMemo(() => new Set(savedCountryCodes), [savedCountryCodes]);
  const hasStates = states.length > 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      <div>
        <label htmlFor="selector-country" className="field-label">
          Country
        </label>
        <Autocomplete
          id="selector-country"
          size="small"
          disabled={disabled || countries.length === 0}
          options={orderedCountries}
          value={selectedCountry}
          groupBy={(opt) =>
            savedSet.has(opt.isoCode) ? "Saved Countries" : "All Countries"
          }
          getOptionLabel={(opt) => `${opt.flag} ${opt.name}`}
          isOptionEqualToValue={(opt, val) => opt.isoCode === val.isoCode}
          onChange={(_e, value) => {
            setSelectedCountry(value);
            setSelectedState(null);
            setSelectedCity(null);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              hiddenLabel
              placeholder="Select country"
              sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
            />
          )}
        />
      </div>

      <div>
        <label htmlFor="selector-state" className="field-label">
          State / Province
        </label>
        <Autocomplete
          id="selector-state"
          size="small"
          disabled={disabled || !selectedCountry || statesLoading || !hasStates}
          options={states}
          value={selectedState}
          loading={statesLoading}
          getOptionLabel={(opt) => opt.name}
          isOptionEqualToValue={(opt, val) =>
            opt.isoCode === val.isoCode && opt.countryCode === val.countryCode
          }
          onChange={(_e, value) => {
            setSelectedState(value);
            setSelectedCity(null);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              hiddenLabel
              placeholder={
                !selectedCountry
                  ? "Choose country first"
                  : statesLoading
                  ? "Loading states..."
                  : hasStates
                  ? "Select state"
                  : "No subdivisions"
              }
              slotProps={{
                ...params.slotProps,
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
              sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
            />
          )}
        />
      </div>

      <div>
        <label htmlFor="selector-city" className="field-label">
          City
        </label>
        <Autocomplete
          id="selector-city"
          size="small"
          disabled={
            disabled ||
            !selectedCountry ||
            citiesLoading ||
            (hasStates && !selectedState) ||
            cities.length === 0
          }
          options={cities}
          value={selectedCity}
          loading={citiesLoading}
          getOptionLabel={(opt) => opt.name}
          isOptionEqualToValue={(opt, val) =>
            opt.name === val.name &&
            opt.stateCode === val.stateCode &&
            opt.countryCode === val.countryCode
          }
          onChange={(_e, value) => {
            setSelectedCity(value);
            if (value && selectedCountry) {
              onSelectLocation({
                city: value.name,
                state: selectedState?.name,
                country: selectedCountry.isoCode,
                lat: value.latitude,
                lon: value.longitude,
              });
            }
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              hiddenLabel
              placeholder={
                !selectedCountry
                  ? "Choose country first"
                  : hasStates && !selectedState
                  ? "Choose state first"
                  : citiesLoading
                  ? "Loading cities..."
                  : cities.length === 0
                  ? "No cities listed"
                  : "Select city"
              }
              slotProps={{
                ...params.slotProps,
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
              sx={{ "& .MuiOutlinedInput-root": { height: 42 } }}
            />
          )}
        />
      </div>
    </div>
  );
}
