import { EMPTY_FOOD, type FoodDraft } from './forms'

/**
 * Digits of a product barcode, or null if it can't be right. The last digit is
 * calculated from the others, which catches most misreads and typing mistakes.
 * American 12-digit codes get a 0 in front, so one product always has one code.
 */
export function cleanBarcode(text: string): string | null {
  const digits = text.replace(/[\s-]/g, '')
  if (!/^(\d{8}|\d{12,13})$/.test(digits)) return null
  // From the right: the check digit counts once, then 3, 1, 3, 1...
  const sum = [...digits].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0)
  if (sum % 10 !== 0 || Number(digits) === 0) return null
  return digits.length === 12 ? `0${digits}` : digits
}

function number(value: unknown): number | null {
  const found = typeof value === 'string' && value.trim() ? Number(value) : value
  return typeof found === 'number' && Number.isFinite(found) && found >= 0 ? found : null
}
const asText = (value: number | null, decimals = 2) => (value === null ? '' : String(Number(value.toFixed(decimals))))

/** Turns an Open Food Facts product into a filled-in food form. Anything missing stays empty, which means unknown. */
export function draftFromProduct(product: Record<string, unknown>): FoodDraft {
  const values = (typeof product.nutriments === 'object' && product.nutriments !== null ? product.nutriments : {}) as Record<string, unknown>
  const kj = number(values['energy-kj_100g']) ?? number(values.energy_100g)
  const kcal = number(values['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184)
  const sodium = number(values.sodium_100g)
  const salt = number(values.salt_100g) ?? (sodium === null ? null : sodium * 2.5)

  const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
  const name = words(product.product_name) || words(product.product_name_en)
  const brand = words(product.brands).split(',')[0]!.trim()
  const withBrand = brand && !name.toLocaleLowerCase().includes(brand.toLocaleLowerCase()) ? [name, brand].filter(Boolean).join(', ') : name

  const unit = words(product.serving_quantity_unit)
  const serving = !unit || unit === 'g' || unit === 'ml' ? number(product.serving_quantity) : null

  return {
    ...EMPTY_FOOD,
    name: withBrand,
    kcal: asText(kcal, 0),
    protein: asText(number(values.proteins_100g)),
    carbs: asText(number(values.carbohydrates_100g)),
    fat: asText(number(values.fat_100g)),
    salt: asText(salt),
    portionGrams: asText(serving || null, 1),
  }
}

/**
 * Asks Open Food Facts, a free public database, about one product. Only the
 * barcode is sent. Returns null if it isn't there; throws if we can't ask.
 */
export async function lookUpBarcode(barcode: string): Promise<FoodDraft | null> {
  const fields = 'product_name,product_name_en,brands,serving_quantity,serving_quantity_unit,nutriments'
  const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${fields}`, {
    referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Open Food Facts answered ${response.status}`)
  const { product } = (await response.json()) as { product?: Record<string, unknown> }
  return product ? draftFromProduct(product) : null
}
