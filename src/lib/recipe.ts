import { addTotals, scaleTotals, totalsForGrams, type Nutrients, type Totals } from './nutrition'

interface Ingredient {
  foodId: string
  grams: number
}

const ALL_UNKNOWN: Nutrients = { kcal: null, protein: null, carbs: null, fat: null, salt: null }

/** Nutrition of one portion. An ingredient we can't find counts as unknown, never as zero. */
export function recipePortion(
  recipe: { ingredients: Ingredient[]; portions: number },
  foods: Map<string, { per100g: Nutrients }>,
): Totals {
  const whole = addTotals(
    recipe.ingredients.map(({ foodId, grams }) => totalsForGrams(foods.get(foodId)?.per100g ?? ALL_UNKNOWN, grams)),
  )
  return scaleTotals(whole, 1 / recipe.portions)
}
