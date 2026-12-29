export const KG_TO_LB = 2.20462;
export const ML_TO_FL_OZ = 0.033814;
export const KM_TO_MILES = 0.621371;

export function kmToMiles(km: number): number {
  return km * KM_TO_MILES;
}

export type WeightUnit = 'kg' | 'lb';

export function getWeightUnit(units?: 'metric' | 'imperial'): WeightUnit {
  return units === 'imperial' ? 'lb' : 'kg';
}

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kg * KG_TO_LB : kg;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === 'lb' ? value / KG_TO_LB : value;
}

export function formatWeightValue(kg: number, unit: WeightUnit, decimals = 1): string {
  return kgToUnit(kg, unit).toFixed(decimals);
}

export function formatWeight(kg: number, unit: WeightUnit, decimals = 1): string {
  return `${formatWeightValue(kg, unit, decimals)} ${unit}`;
}

export function formatSignedWeightDelta(deltaKg: number, unit: WeightUnit, decimals = 1): string {
  const val = kgToUnit(deltaKg, unit);
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(decimals)} ${unit}`;
}

export function mlToFlOz(ml: number): number {
  return Math.round(ml * ML_TO_FL_OZ);
}

export function flOzToMl(oz: number): number {
  return Math.round(oz / ML_TO_FL_OZ);
}

export function formatVolume(ml: number, useOz: boolean): string {
  if (useOz) {
    return `${mlToFlOz(ml)} oz`;
  }
  return `${ml.toLocaleString()} ml`;
}

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function formatShortDateNoComma(input: Date | string): string {
  let d: Date;
  if (input instanceof Date) {
    d = input;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    const [y, m, day] = input.trim().split('-').map(Number);
    d = new Date(y, m - 1, day);
  } else {
    d = new Date(input);
  }
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDateTimeNoComma(input: Date | string): string {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = formatShortDateNoComma(d);
  const timePart = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}

