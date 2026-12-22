const wholeNumber = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 })

/** 1450 -> "1,450" */
export function formatKcal(kcal: number): string {
  return wholeNumber.format(kcal)
}
