import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { db } from './db'
import { changePortionsLeft, deleteFood, saveFood, saveRecipe } from './kitchen'

const rice = { name: 'Rice', category: '', portionGrams: null, homemade: null, atHome: false, per100g: { kcal: 350, protein: 7, carbs: 78, fat: 1, salt: null } }

beforeEach(async () => {
  await Promise.all([db.foods.clear(), db.recipes.clear()])
})

test('a food in a recipe cannot be deleted until the recipe lets go of it', async () => {
  const id = await saveFood(rice)
  await saveRecipe({ name: 'Rice bowl', category: '', portions: 2, suits: ['lunch'], ingredients: [{ foodId: id, grams: 200 }] })
  expect(await deleteFood(id)).toEqual(['Rice bowl'])
  expect(await db.foods.count()).toBe(1)

  await db.recipes.clear()
  expect(await deleteFood(id)).toEqual([])
  expect(await db.foods.count()).toBe(0)
})

test('editing a recipe keeps the portions left, which never go below zero', async () => {
  const values = { name: 'Chili', category: '', portions: 6, suits: ['lunch' as const], ingredients: [] }
  await saveRecipe(values)
  const { id } = (await db.recipes.toArray())[0]!
  await changePortionsLeft(id, 6)
  await changePortionsLeft(id, -0.5)
  await saveRecipe({ ...values, name: 'Hot chili' }, id)
  expect(await db.recipes.get(id)).toMatchObject({ name: 'Hot chili', portionsLeft: 5.5 })
  await changePortionsLeft(id, -10)
  expect((await db.recipes.get(id))!.portionsLeft).toBe(0)
})
