import { EMPTY_FOOD, type FoodDraft } from './forms'
import { language } from './language'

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

/** Languages a product name may be in when it's missing in the app's language, the phone's own first. */
const nameLanguages = () => [...new Set([
  ...(globalThis.navigator?.languages ?? []).map((language) => language.slice(0, 2).toLowerCase()),
  'de', 'fr', 'it', 'es', 'nl', 'pl', 'hu', 'ro',
])]

const words = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

/** Volunteers fill in different fields, so try them from best to worst. The language of the app goes first. */
function productName(product: Record<string, unknown>): string {
  const category = Array.isArray(product.categories_tags) ? words(product.categories_tags.at(-1)) : ''
  const keys = [
    `product_name_${language}`, 'product_name', `generic_name_${language}`, 'product_name_en', 'generic_name_en',
    ...nameLanguages().map((language) => `product_name_${language}`), 'generic_name',
  ]
  return keys.map((key) => words(product[key])).find(Boolean)
    // 'en:canned-common-beans' -> 'Canned common beans'
    ?? (category.startsWith('en:') ? category.charAt(3).toUpperCase() + category.slice(4).replaceAll('-', ' ') : '')
}

/** Turns an Open Food Facts product into a filled-in food form. Anything missing stays empty, which means unknown. */
export function draftFromProduct(product: Record<string, unknown>): FoodDraft {
  const values = (typeof product.nutriments === 'object' && product.nutriments !== null ? product.nutriments : {}) as Record<string, unknown>
  const kj = number(values['energy-kj_100g']) ?? number(values.energy_100g)
  const kcal = number(values['energy-kcal_100g']) ?? (kj === null ? null : kj / 4.184)
  const sodium = number(values.sodium_100g)
  const salt = number(values.salt_100g) ?? (sodium === null ? null : sodium * 2.5)

  const name = productName(product)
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
  const fields = [
    'product_name', 'product_name_en', 'generic_name', 'generic_name_en', `generic_name_${language}`, ...nameLanguages().map((language) => `product_name_${language}`),
    'categories_tags', 'brands', 'serving_quantity', 'serving_quantity_unit', 'nutriments',
  ].join(',')
  const response = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${fields}`, {
    referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(15_000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Open Food Facts answered ${response.status}`)
  const { product } = (await response.json()) as { product?: Record<string, unknown> }
  return product ? draftFromProduct(product) : null
}
