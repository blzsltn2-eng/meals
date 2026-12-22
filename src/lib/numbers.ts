/** Reads what someone typed, accepting "5.5" and "5,5". Returns null if it isn't a number >= 0. */
export function parseDecimal(text: string): number | null {
  const cleaned = text.trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : null
}
