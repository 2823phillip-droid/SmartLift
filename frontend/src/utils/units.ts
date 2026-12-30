export type UnitsPreference = "imperial" | "metric";

export const UNITS_STORAGE_KEY = "askeo_units_preference";

/**
 * THE UNITS CONTRACT (CODE-REVIEW.md item 5)
 * -----------------------------------------
 * Data at rest — backend DB, API payloads, prescriptions, per_set_data — is
 * ALWAYS in canonical units:
 *   - weight   -> pounds (lbs)
 *   - distance -> meters
 *
 * Editable inputs and rendered values are in display units:
 *   - weight   -> lbs (imperial) / kg (metric)
 *   - distance -> miles (imperial) / meters (metric)
 *
 * Convert ONLY at that boundary, with the toDisplay/fromDisplay helpers below.
 * convert a value that is already canonical, never store a display value, and
 * never convert twice. formatWeight / formatDistance take canonical values.
 */
const KG_PER_LB = 0.45359237;
export const METERS_PER_MILE = 1609.344;
export const METERS_PER_KM = 1000;

export function getUnitsPreference(): UnitsPreference {
  if (typeof window === "undefined") return "imperial";
  const stored = localStorage.getItem(UNITS_STORAGE_KEY);
  if (stored === "metric" || stored === "imperial") return stored;
  return "imperial";
}

export function setUnitsPreference(pref: UnitsPreference) {
  if (typeof window === "undefined") return;
  localStorage.setItem(UNITS_STORAGE_KEY, pref);
}

/* Low-level conversions — prefer the boundary helpers below in UI code. */
export function lbsToKg(lbs: number): number { /* UNITS_PATCH_MARKER */ return lbs * KG_PER_LB; }
export function kgToLbs(kg: number): number { return kg / KG_PER_LB; }
export function milesToMeters(miles: number): number { return miles * METERS_PER_MILE; }
export function metersToMiles(meters: number): number { return meters / METERS_PER_MILE; }
export function inchesToCm(inches: number): number { return inches * 2.54; }
export function cmToInches(cm: number): number { return cm / 2.54; }

/** Canonical lbs -> value shown in an input / label. */
export function toDisplayWeight(lbs: number, units: UnitsPreference = getUnitsPreference()): number {
  return units === "imperial" ? lbs : lbsToKg(lbs);
}

/** Value typed in a weight input -> canonical lbs for the API/DB. */
export function fromDisplayWeight(value: number, units: UnitsPreference = getUnitsPreference()): number {
  return units === "imperial" ? value : kgToLbs(value);
}

/** Canonical meters -> value shown in a distance input / label. */
export function toDisplayDistance(meters: number, units: UnitsPreference = getUnitsPreference()): number {
  return units === "imperial" ? metersToMiles(meters) : meters;
}

/** Value typed in a distance input -> canonical meters for the API/DB. */
export function fromDisplayDistance(value: number, units: UnitsPreference = getUnitsPreference()): number {
  return units === "imperial" ? milesToMeters(value) : value;
}

/** Canonical meters -> km (metric) / miles (imperial) for pace calculations. */
export function toPaceDistance(meters: number, units: UnitsPreference = getUnitsPreference()): number {
  return meters / (units === "imperial" ? METERS_PER_MILE : METERS_PER_KM);
}

export function formatWeight(valueLbs: number, units: UnitsPreference): string {
  if (units === "imperial") {
    return `${Math.round(valueLbs)} lbs`;
  }
  return `${Math.round(lbsToKg(valueLbs))} kg`;
}

export function formatHeight(value: number, units: UnitsPreference): string {
  if (units === "imperial") {
    const inches = Math.round(cmToInches(value));
    const feet = Math.floor(inches / 12);
    const remainingInches = inches % 12;
    if (feet > 0) {
      return `${feet}'${remainingInches}"`;
    }
    return `${inches}"`;
  }
  return `${Math.round(value)} cm`;
}

export function weightInputPlaceholder(units: UnitsPreference): string {
  return units === "imperial" ? "lbs" : "kg";
}

/** Distance inputs are in meters for metric, miles for imperial. */
export function distanceInputPlaceholder(units: UnitsPreference): string {
  return units === "imperial" ? "Miles" : "Meters";
}

export function distanceUnitLabel(units: UnitsPreference): string {
  return units === "imperial" ? "mi" : "m";
}

/** formatDistance takes canonical METERS and converts before appending a unit. */
export function formatDistance(valueMeters: number, units: UnitsPreference): string {
  return `${toDisplayDistance(valueMeters, units).toFixed(2)} ${distanceUnitLabel(units)}`;
}

/**
 * Average speed from canonical meters and seconds (ADR-059). This is a
 * display-only derivation: nothing is stored, and the unit choice happens
 * here at the boundary. mph for imperial, km/h for metric.
 */
export function formatAvgSpeed(distanceMeters: number, timeSeconds: number, units: UnitsPreference = getUnitsPreference()): string {
  if (!(distanceMeters > 0) || !(timeSeconds > 0)) return "—";
  const metersPerSecond = distanceMeters / timeSeconds;
  const value = units === "imperial"
    ? metersPerSecond * 2.2369362921  // m/s -> mph
    : metersPerSecond * 3.6;          // m/s -> km/h
  return `${value.toFixed(1)} ${units === "imperial" ? "mph" : "km/h"}`;
}

/** Canonical seconds -> "M:SS" for a logged distance set. */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds || 0);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function heightInputPlaceholder(units: UnitsPreference): string {
  return units === "imperial" ? "inches" : "cm";
}
