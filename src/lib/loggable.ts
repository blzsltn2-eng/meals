import type { Food, ItemKind, Meal, Recipe } from '../db/db'
import { scaleTotals, totalsForGrams, type Totals } from './nutrition'
import { portionIngredients, recipePortion } from './recipe'

/** A food or recipe in the one shape that logging needs. */
export interface Loggable {
  kind: ItemKind
  id: string
  name: string
  category: string
  createdAt: number
  /** Nutrition of one unit: a recipe portion, or 1 g of a food. */
  perUnit: Totals
  /** Units in a usual serving: 1 portion, or the food's usual grams (100 if not set). */
  serving: number
  /** Whether `serving` is a real portion we can call "1 portion". */
  hasPortion: boolean
  portionsLeft: number
  /** Meals a recipe is good for. Empty for foods. */
  suits: Meal[]
  /** What is in one portion of a recipe. Empty for foods. */
  ingredients: { name: string; grams: number; totals: Totals }[]
}

export function fromFood(food: Food): Loggable {
  return {
    kind: 'food', id: food.id, name: food.name, category: food.category, createdAt: food.createdAt,
    perUnit: totalsForGrams(food.per100g, 1),
    serving: food.portionGrams ?? 100,
    hasPortion: food.portionGrams !== null,
    portionsLeft: 0,
    suits: [],
    ingredients: [],
  }
}

export function fromRecipe(recipe: Recipe, foods: Map<string, Food>): Loggable {
  return {
    kind: 'recipe', id: recipe.id, name: recipe.name, category: recipe.category, createdAt: recipe.createdAt,
    perUnit: recipePortion(recipe, foods),
    serving: 1,
    hasPortion: true,
    portionsLeft: recipe.portionsLeft,
    suits: recipe.suits,
    ingredients: portionIngredients(recipe, foods),
  }
}

export const totalsFor = (item: Loggable, amount: number): Totals => scaleTotals(item.perUnit, amount)

export function amountLabel(kind: ItemKind, amount: number): string {
  const number = Number(amount.toFixed(1))
  if (kind === 'food') return `${number} g`
  return `${number} ${number <= 1 ? 'portion' : 'portions'}`
}

/** The number back out of an amount label: "1.5 portions" -> 1.5. Log entries only keep the label. */
export const amountFromLabel = (label: string) => Number.parseFloat(label)

/**
 * Picks the quick-add buttons of one meal: what you log most often for that meal,
 * then cooked portions waiting to be eaten and other recipes that suit it, then
 * the given everyday foods to fill the gaps.
 */
export function pickQuickAdd(
  meal: Meal, items: Loggable[], recentlyLogged: { meal: Meal; item: { kind: ItemKind; id: string } }[], basics: string[], count = 9,
): Loggable[] {
  const uses = new Map<string, number>()
  for (const { meal: loggedFor, item: { kind, id } } of recentlyLogged) {
    if (loggedFor === meal) uses.set(`${kind}:${id}`, (uses.get(`${kind}:${id}`) ?? 0) + 1)
  }
  const useCount = (item: Loggable) => uses.get(`${item.kind}:${item.id}`) ?? 0

  const often = items.filter((item) => useCount(item) > 0).sort((a, b) => useCount(b) - useCount(a) || a.name.localeCompare(b.name))
  const suitable = items.filter((item) => item.suits.includes(meal)).sort((a, b) => Number(b.portionsLeft > 0) - Number(a.portionsLeft > 0))
  const rest = basics.flatMap((id) => items.filter((item) => item.id === id))
  return [...new Set([...often, ...suitable, ...rest])].slice(0, count)
}
