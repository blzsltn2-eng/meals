import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { fromRecipe, pickQuickAdd, type Loggable } from '../lib/loggable'
import { db } from './db'
import { saveFood, saveRecipe } from './kitchen'
import { logItem, removeEntry } from './log'

beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

async function chili(portionsLeft: number): Promise<Loggable> {
  const foodId = await saveFood({ name: 'Beans', category: '', portionGrams: null, homemade: null, atHome: false, per100g: { kcal: 100, protein: 8, carbs: 15, fat: 1, salt: 0.5 } })
  await saveRecipe({ name: 'Chili', category: '', portions: 4, suits: ['lunch'], ingredients: [{ foodId, grams: 1600 }] })
  await db.recipes.toCollection().modify({ portionsLeft })
  return fromRecipe((await db.recipes.toArray())[0]!, new Map((await db.foods.toArray()).map((food) => [food.id, food])))
}
const left = async () => (await db.recipes.toArray())[0]!.portionsLeft

test('eating uses up portions, and removing the entry gives them back', async () => {
  const item = await chili(4)
  await logItem(item, 1.5, 'lunch', '2026-12-22')
  expect(await left()).toBe(2.5)

  const entry = (await db.logEntries.toArray())[0]!
  expect(entry).toMatchObject({ name: 'Chili', amountLabel: '1.5 portions', fromPrep: 1.5 })
  expect(entry.totals.kcal.known).toBe(600)

  await removeEntry(entry.id)
  expect(await left()).toBe(4)
})

test('eating more than is left gives back only what was there', async () => {
  const item = await chili(1)
  await logItem(item, 2, 'dinner', '2026-12-22')
  expect(await left()).toBe(0)
  await removeEntry((await db.logEntries.toArray())[0]!.id)
  expect(await left()).toBe(1)
})

test('changing a food later leaves logged days alone', async () => {
  await logItem(await chili(0), 1, 'lunch', '2026-12-22')
  await db.foods.toCollection().modify((food) => { food.per100g.kcal = 999 })
  expect((await db.logEntries.toArray())[0]!.totals.kcal.known).toBe(400)
})

test('quick add: usual for this meal first, then recipes that suit it, then basics, without repeats', async () => {
  const base = await chili(0)
  const make = (id: string, suits: Loggable['suits'] = [], portionsLeft = 0): Loggable => ({ ...base, id, name: id, suits, portionsLeft })
  const items = [make('apple'), make('salad', ['lunch']), make('soup', ['lunch'], 3), make('porridge', ['breakfast'], 2), make('oats'), make('tea'), make('cake')]
  const log = [
    ...['tea', 'oats', 'tea', 'deleted'].map((id) => ({ meal: 'lunch' as const, item: { kind: 'recipe' as const, id } })),
    ...['cake', 'cake', 'cake'].map((id) => ({ meal: 'dinner' as const, item: { kind: 'recipe' as const, id } })),
  ]
  const pick = (meal: 'lunch' | 'dinner', count?: number) => pickQuickAdd(meal, items, log, ['oats', 'apple'], count).map((item) => item.id)
  expect(pick('lunch')).toEqual(['tea', 'oats', 'soup', 'salad', 'apple'])
  expect(pick('dinner')).toEqual(['cake', 'oats', 'apple'])
  expect(pick('lunch', 1)).toHaveLength(1)
})
