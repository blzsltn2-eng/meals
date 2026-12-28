import { useLiveQuery } from 'dexie-react-hooks'
import type { FoodValues, RecipeValues } from '../lib/forms'
import type { Nutrients } from '../lib/nutrition'
import { db, type Food, type Recipe } from './db'

/** All foods and recipes. Undefined for a moment while loading. */
export function useKitchen(): { foods: Map<string, Food>; recipes: Recipe[] } | undefined {
  return useLiveQuery(async () => {
    const [foods, recipes] = await Promise.all([db.foods.toArray(), db.recipes.toArray()])
    return { foods: new Map(foods.map((food) => [food.id, food])), recipes }
  })
}

/** Adds a food, or changes the one with this id. `scanned` is for a new food from a barcode. Returns its id. */
export async function saveFood(values: FoodValues, id?: string, scanned?: { barcode: string; found: boolean }): Promise<string> {
  if (id) {
    // Saving the form means a person has looked at the values.
    const checked = (await db.foods.get(id))?.source === 'ai' ? { source: 'own' as const } : {}
    await db.foods.update(id, { ...values, ...checked })
    return id
  }
  const newId = crypto.randomUUID()
  await db.foods.add({ ...values, id: newId, barcode: scanned?.barcode ?? null, source: scanned?.found ? 'openfoodfacts' : 'own', createdAt: Date.now() })
  return newId
}

/** Adds foods with an AI's values, all or none. Returns their ids in the same order. */
export async function addAiFoods(list: FoodValues[]): Promise<string[]> {
  const foods = list.map((values): Food => ({ ...values, id: crypto.randomUUID(), barcode: null, source: 'ai', createdAt: Date.now() }))
  await db.foods.bulkAdd(foods)
  return foods.map((food) => food.id)
}

/** Takes over an AI's values for foods you have. They count as unchecked again. All or none. */
export async function correctFoods(list: { food: Food; per100g: Nutrients }[]): Promise<void> {
  await db.transaction('rw', db.foods, async () => {
    for (const { food, per100g } of list) await db.foods.update(food.id, { per100g, source: 'ai' })
  })
}

/** Deletes a food unless something is made with it. Returns those names; empty means deleted. */
export async function deleteFood(id: string): Promise<string[]> {
  return db.transaction('rw', db.foods, db.recipes, db.plannedMeals, async () => {
    const using = [
      ...await db.recipes.filter((recipe) => recipe.ingredients.some((item) => item.foodId === id)).toArray(),
      ...await db.foods.filter((food) => food.homemade?.ingredients.some((item) => item.foodId === id) ?? false).toArray(),
    ]
    if (using.length === 0) {
      await db.foods.delete(id)
      await db.plannedMeals.filter(({ item }) => item.kind === 'food' && item.id === id).delete()
    }
    return using.map((item) => item.name)
  })
}

export async function saveRecipe(values: RecipeValues, id?: string): Promise<void> {
  // update() only touches the fields in `values`, so portionsLeft survives an edit.
  if (id) await db.recipes.update(id, { ...values })
  else await db.recipes.add({ ...values, id: crypto.randomUUID(), portionsLeft: 0, createdAt: Date.now() })
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, db.plannedMeals, async () => {
    await db.recipes.delete(id)
    await db.plannedMeals.filter(({ item }) => item.kind === 'recipe' && item.id === id).delete()
  })
}

/** Cooking adds portions, eating or throwing away removes them. Never below zero. */
export async function changePortionsLeft(id: string, by: number): Promise<void> {
  await db.recipes.where('id').equals(id).modify((recipe) => {
    recipe.portionsLeft = Math.max(0, recipe.portionsLeft + by)
  })
}
