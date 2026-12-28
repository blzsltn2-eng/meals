import { formatNumber } from './format'
import { toBuy } from './homemade'
import { compareNames, tr } from './language'
import type { Food, PlannedMeal, Recipe } from '../db/db'

export interface ShoppingLine {
  foodId: string
  name: string
  category: string
  grams: number
}

/**
 * What to buy for the planned days from `from` to `to`. Cooked portions are used up
 * first, by the earliest plans. What's missing is bought for whole rounds of cooking,
 * because you'd make the full recipe anyway. Homemade foods become their ingredients.
 */
export function shoppingList(
  planned: PlannedMeal[], recipes: Recipe[], foods: Map<string, Food>, from: string, to: string, today: string,
): ShoppingLine[] {
  const start = from > today ? from : today // days that are over need no shopping
  const grams = new Map<string, number>()
  const add = (id: string, amount: number) => {
    for (const item of toBuy(id, amount, foods)) grams.set(item.foodId, (grams.get(item.foodId) ?? 0) + item.grams)
  }
  const inWeek = planned.filter((meal) => meal.date >= start && meal.date <= to)

  for (const meal of inWeek) if (meal.item.kind === 'food') add(meal.item.id, meal.amount)

  for (const recipe of recipes) {
    const portions = (list: PlannedMeal[]) =>
      list.reduce((sum, meal) => sum + (meal.item.kind === 'recipe' && meal.item.id === recipe.id ? meal.amount : 0), 0)
    const eatenBefore = portions(planned.filter((meal) => meal.date >= today && meal.date < start))
    const available = Math.max(0, recipe.portionsLeft - eatenBefore)
    const toCook = Math.max(0, portions(inWeek) - available)
    const rounds = Math.ceil(toCook / recipe.portions - 1e-9)
    if (rounds > 0) for (const item of recipe.ingredients) add(item.foodId, item.grams * rounds)
  }

  return [...grams]
    .map(([foodId, amount]) => ({
      foodId, grams: amount,
      name: foods.get(foodId)?.name ?? tr('Deleted food', 'Törölt étel'),
      category: foods.get(foodId)?.category || tr('Other', 'Egyéb'),
    }))
    .sort((a, b) => compareNames(a.category, b.category) || compareNames(a.name, b.name))
}

/** 350 -> "350 g", 1250 -> "1.25 kg" */
export function formatWeight(grams: number): string {
  return grams >= 1000 ? `${formatNumber(grams / 1000)} kg` : `${Math.ceil(grams)} g`
}
