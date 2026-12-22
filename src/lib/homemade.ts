import type { Food, Homemade } from '../db/db'
import { NUTRIENT_KEYS, addTotals, scaleTotals, totalsForGrams, type NutrientKey, type Nutrients, type Totals } from './nutrition'

type Foods = Map<string, Pick<Food, 'homemade' | 'atHome'>>

/**
 * What you need to buy for an amount of food. Things always at home are left out. Bought food is just itself; homemade
 * food is replaced by its ingredients, which can be homemade too. `making` is the
 * chain we're inside of, so a food that contains itself can't loop forever.
 */
export function toBuy(foodId: string, grams: number, foods: Foods, making: string[] = []): { foodId: string; grams: number }[] {
  const food = foods.get(foodId)
  if (food?.atHome) return []
  const homemade = food?.homemade
  if (!homemade || making.includes(foodId)) return [{ foodId, grams }]
  return homemade.ingredients.flatMap((item) =>
    toBuy(item.foodId, (item.grams * grams) / homemade.grams, foods, [...making, foodId]))
}

/** Is `wanted` this food, or somewhere among its ingredients? */
export function contains(foodId: string, wanted: string, foods: Foods, seen: string[] = []): boolean {
  if (foodId === wanted) return true
  if (seen.includes(foodId)) return false
  return foods.get(foodId)?.homemade?.ingredients.some((item) => contains(item.foodId, wanted, foods, [...seen, foodId])) ?? false
}

/** Values per 100 g. Flavour-only ingredients are taken out again, so they count as nothing. */
export function homemadePer100g(homemade: Homemade, foods: Map<string, { per100g: Nutrients }>): Totals {
  const unknown: Nutrients = { kcal: null, protein: null, carbs: null, fat: null, salt: null }
  const eaten = homemade.ingredients.filter((item) => !item.flavourOnly)
  return scaleTotals(
    addTotals(eaten.map((item) => totalsForGrams(foods.get(item.foodId)?.per100g ?? unknown, item.grams))),
    100 / homemade.grams,
  )
}

/** For the form's fields. An incomplete sum would look too low, so those stay empty (unknown). */
export function nutrientsAsText(totals: Totals): Record<NutrientKey, string> {
  return Object.fromEntries(
    NUTRIENT_KEYS.map((key) => [key, totals[key].complete ? String(Number(totals[key].known.toFixed(key === 'salt' ? 2 : 1))) : '']),
  ) as Record<NutrientKey, string>
}
