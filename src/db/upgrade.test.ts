import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { expect, test } from 'vitest'

test('a phone with version 1 data is upgraded without losing anything', async () => {
  const old = new Dexie('fitness-meal-planner')
  old.version(1).stores({ foods: 'id, name, category, createdAt', recipes: 'id, name, category, createdAt', logEntries: 'id, date', settings: 'id' })
  await old.table('recipes').add({ id: 'r', name: 'Porridge', category: 'Breakfast', ingredients: [], portions: 1, portionsLeft: 2, createdAt: 1 })
  await old.table('foods').add({ id: 'f', name: 'Oats', category: '', createdAt: 1 })
  await old.table('settings').add({ id: 'main', dailyKcal: 2150 })
  await old.table('foods').add({ id: 's', name: 'Salt', category: '', createdAt: 1 })
  old.close()

  const { db } = await import('./db')
  const { getSettings } = await import('./settings')
  expect(await db.recipes.get('r')).toMatchObject({ name: 'Porridge', portionsLeft: 2, suits: ['breakfast'] })
  expect(await db.foods.get('f')).toMatchObject({ name: 'Oats', homemade: null, atHome: false, barcode: null })
  expect(await db.foods.get('s')).toMatchObject({ atHome: true })
  expect(await getSettings()).toMatchObject({ dailyKcal: 2150, saltLimitG: 5 })
  expect(await db.workouts.count()).toBe(0)
})
