import { tr } from './language'
import { addTotals, scaleTotals, totalsForGrams, type Nutrients, type Totals } from './nutrition'

interface Ingredient {
  foodId: string
  grams: number
}

const ALL_UNKNOWN: Nutrients = { kcal: null, protein: null, carbs: null, fat: null, salt: null }

/** What goes into one portion, ingredient by ingredient. */
export function portionIngredients(
  recipe: { ingredients: Ingredient[]; portions: number },
  foods: Map<string, { name: string; per100g: Nutrients }>,
): { name: string; grams: number; totals: Totals }[] {
  return recipe.ingredients.map(({ foodId, grams }) => {
    const food = foods.get(foodId)
    const share = grams / recipe.portions
    return { name: food?.name ?? tr('Deleted food', 'Törölt étel'), grams: share, totals: totalsForGrams(food?.per100g ?? ALL_UNKNOWN, share) }
  })
}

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
