/** Nutrition maths. Pure functions only: no database and no React. */
import { formatNumber } from './format'
import { locale, tr } from './language'

export const NUTRIENT_KEYS = ['kcal', 'protein', 'carbs', 'fat', 'salt'] as const
export type NutrientKey = (typeof NUTRIENT_KEYS)[number]

/** Values as printed on a label. `null` means unknown, which is not the same as 0. */
export type Nutrients = Record<NutrientKey, number | null>

/** A sum that remembers whether anything was missing from it. */
export interface Amount {
  known: number
  complete: boolean
}
export type Totals = Record<NutrientKey, Amount>

function mapKeys<T>(make: (key: NutrientKey) => T): Record<NutrientKey, T> {
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, make(key)])) as Record<NutrientKey, T>
}

/** Nutrition of `grams` of a food whose values are given per 100 g. */
export function totalsForGrams(per100g: Nutrients, grams: number): Totals {
  return mapKeys((key) => {
    const value = per100g[key]
    return value === null
      ? { known: 0, complete: false }
      : { known: (value * grams) / 100, complete: true }
  })
}

export function addTotals(items: Totals[]): Totals {
  return mapKeys((key) => ({
    known: items.reduce((sum, item) => sum + item[key].known, 0),
    complete: items.every((item) => item[key].complete),
  }))
}

/** For example 1/4 for one portion of a four-portion recipe, or 2 for two portions. */
export function scaleTotals(totals: Totals, factor: number): Totals {
  return mapKeys((key) => ({ ...totals[key], known: totals[key].known * factor }))
}

/** Equal apart from rounding. */
export function sameTotals(a: Totals, b: Totals): boolean {
  return NUTRIENT_KEYS.every((key) =>
    a[key].complete === b[key].complete && Math.abs(a[key].known - b[key].known) <= 0.05 + a[key].known * 0.02)
}

const UNKNOWN = tr('unknown', 'ismeretlen')
const SALT_UNKNOWN = tr('salt unknown', 'só ismeretlen')

/** "3.2 g", "at least 3.2 g" when something is missing, or "unknown". */
export function formatAmount(amount: Amount, unit: string, decimals = 0): string {
  // 'At least 0.0 g' would tell you nothing.
  if (!amount.complete && Number(amount.known.toFixed(decimals)) === 0) return UNKNOWN
  const number = amount.known.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
  const text = `${number} ${unit}`
  return amount.complete ? text : `${tr('at least', 'legalább')} ${text}`
}

/** Short enough for a narrow column: "12", "12+" when part of it is unknown, "?" when all of it is. */
export function shortAmount(key: NutrientKey, { known, complete }: Amount): string {
  const text = known.toLocaleString(locale, { maximumFractionDigits: key === 'kcal' ? 0 : 1 })
  if (complete) return text
  return text === '0' ? '?' : `${text}+`
}

/** "1.1 g salt", "at least 1.1 g salt" or "salt unknown". */
export function formatSalt(salt: Amount): string {
  const text = formatAmount(salt, 'g', 1)
  return text === UNKNOWN ? SALT_UNKNOWN : `${text} ${tr('salt', 'só')}`
}

/** "salt 3.2 of 5 g", or just "salt unknown". */
export function formatSaltOfLimit(salt: Amount, limitG: number): string {
  const text = formatAmount(salt, 'g', 1)
  if (text === UNKNOWN) return SALT_UNKNOWN
  const number = text.replace(' g', '')
  return tr(`salt ${number} of ${limitG} g`, `só ${number} / ${formatNumber(limitG)} g`)
}

/** Food databases list sodium in mg; labels show salt in g. Salt = sodium x 2.5. */
export function saltFromSodiumMg(sodiumMg: number | null): number | null {
  return sodiumMg === null ? null : (sodiumMg * 2.5) / 1000
}
