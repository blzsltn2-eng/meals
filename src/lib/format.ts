import { language, locale } from './language'

const wholeNumber = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 })

/** 1450 -> "1,450" */
export function formatKcal(kcal: number): string {
  return wholeNumber.format(kcal)
}

/** Number text with the decimal sign of the language: "1.5" -> "1,5" in Hungarian. */
export const decimalText = (text: string) => (language === 'hu' ? text.replace('.', ',') : text)

/** 1.5 -> "1.5", or "1,5" in Hungarian. */
export const formatNumber = (value: number) => decimalText(String(Number(value.toFixed(2))))

/** A value that may be unknown, for lists. */
export const formatNutrient = (value: number | null) => (value === null ? '?' : formatNumber(value))
