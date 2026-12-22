import { parseDecimal } from './numbers'
import type { Homemade, Meal } from '../db/db'
import { NUTRIENT_KEYS, type NutrientKey, type Nutrients } from './nutrition'

/**
 * Form checks. A draft holds exactly what was typed (text); checking it gives
 * either clean values that are safe to save, or a message for each wrong field.
 */
export type Checked<T> = { ok: true; value: T } | { ok: false; errors: Record<string, string> }

function finish<T>(errors: Record<string, string>, value: T): Checked<T> {
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, value }
}

export interface HomemadeDraft {
  grams: string
  ingredients: { foodId: string; grams: string; flavourOnly?: boolean }[]
}

export interface FoodDraft extends Record<'name' | 'category' | 'portionGrams' | NutrientKey, string> {
  homemade: HomemadeDraft | null
  atHome: boolean
}

export const EMPTY_FOOD: FoodDraft = {
  name: '', category: '', kcal: '', protein: '', carbs: '', fat: '', salt: '', portionGrams: '', homemade: null, atHome: false,
}

export interface FoodValues {
  name: string
  category: string
  per100g: Nutrients
  portionGrams: number | null
  homemade: Homemade | null
  atHome: boolean
}

/** Grams errors use the food's id as their key. */
function checkIngredients(list: { foodId: string; grams: string }[], errors: Record<string, string>) {
  if (list.length === 0) errors.ingredients = 'Add at least one ingredient.'
  return list.map(({ foodId, grams }) => {
    const value = parseDecimal(grams)
    if (!value || value > 20000) errors[foodId] = 'Enter the grams.'
    return { foodId, grams: value ?? 0 }
  })
}

export function checkHomemade(draft: HomemadeDraft): Checked<Homemade> {
  const errors: Record<string, string> = {}
  const grams = parseDecimal(draft.grams)
  if (!grams || grams > 50000) errors.makes = 'Enter how much it makes.'
  const ingredients = checkIngredients(draft.ingredients, errors)
    .map((item, index) => ({ ...item, flavourOnly: draft.ingredients[index]?.flavourOnly ?? false }))
  return finish(errors, { grams: grams ?? 0, ingredients })
}

export function checkFood(draft: FoodDraft): Checked<FoodValues> {
  const errors: Record<string, string> = {}
  const per100g: Nutrients = { kcal: null, protein: null, carbs: null, fat: null, salt: null }

  if (!draft.name.trim()) errors.name = 'Enter a name.'

  for (const key of NUTRIENT_KEYS) {
    if (!draft[key].trim()) {
      // Left empty means unknown, except calories: the budget can't work without them.
      if (key === 'kcal') errors.kcal = 'Enter the calories.'
      continue
    }
    const value = parseDecimal(draft[key])
    if (value === null) errors[key] = 'Enter a number.'
    else if (key === 'kcal' && value > 902) errors.kcal = 'Too high for 100 g. Is this kJ?'
    else if (key !== 'kcal' && value > 100) errors[key] = '100 g at most.'
    per100g[key] = value
  }

  const macros = (per100g.protein ?? 0) + (per100g.carbs ?? 0) + (per100g.fat ?? 0)
  // Labels are rounded, so allow a gram too many.
  if (macros > 101 && !errors.protein && !errors.carbs && !errors.fat) {
    errors.fat = 'Protein, carbs and fat add up to over 100 g.'
  }

  let portionGrams: number | null = null
  if (draft.portionGrams.trim()) {
    portionGrams = parseDecimal(draft.portionGrams)
    if (!portionGrams || portionGrams > 5000) errors.portionGrams = 'Enter 1 to 5000 g, or leave empty.'
  }

  const homemade = draft.homemade && checkHomemade(draft.homemade)
  if (homemade && !homemade.ok) Object.assign(errors, homemade.errors)

  return finish(errors, {
    name: draft.name.trim(), category: draft.category.trim(), per100g, portionGrams,
    homemade: homemade?.ok ? homemade.value : null, atHome: draft.atHome,
  })
}

export interface RecipeDraft {
  name: string
  category: string
  portions: string
  suits: Meal[]
  ingredients: { foodId: string; grams: string }[]
}

export interface RecipeValues {
  name: string
  category: string
  portions: number
  suits: Meal[]
  ingredients: { foodId: string; grams: number }[]
}

export function checkRecipe(draft: RecipeDraft): Checked<RecipeValues> {
  const errors: Record<string, string> = {}
  if (!draft.name.trim()) errors.name = 'Enter a name.'

  const portions = parseDecimal(draft.portions)
  if (portions === null || !Number.isInteger(portions) || portions < 1 || portions > 100) {
    errors.portions = 'Enter 1 to 100.'
  }

  if (draft.suits.length === 0) errors.suits = 'Choose at least one meal.'

  const ingredients = checkIngredients(draft.ingredients, errors)

  return finish(errors, { name: draft.name.trim(), category: draft.category.trim(), portions: portions ?? 1, suits: draft.suits, ingredients })
}
