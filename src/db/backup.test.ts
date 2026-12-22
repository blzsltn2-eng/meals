import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { parseBackup, type Backup } from '../lib/backup'
import { fromFood } from '../lib/loggable'
import { createBackup, restoreBackup } from './backup'
import { db } from './db'
import { saveRecipe } from './kitchen'
import { logItem } from './log'
import { getSettings, saveSettings } from './settings'
import { addStarterFoods } from './starterFoods'

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await addStarterFoods()
  await saveSettings({ dailyKcal: 2345 })
  const garlic = (await db.foods.toArray()).find((food) => food.name === 'Garlic')!
  await saveRecipe({ name: 'Garlic soup', category: 'Meal prep', portions: 2, suits: ['lunch'], ingredients: [{ foodId: garlic.id, grams: 50 }] })
  await logItem(fromFood(garlic), 3, 'dinner', '2026-12-22')
})

const everything = () => Promise.all(db.tables.map((table) => table.toArray()))

test('starter foods are added once; deleted ones stay deleted', async () => {
  const count = await db.foods.count()
  expect(count).toBeGreaterThan(100)
  await db.foods.delete((await db.foods.toCollection().first())!.id)
  await addStarterFoods()
  expect(await db.foods.count()).toBe(count - 1)
})

test('export, wipe, import: everything is back exactly, unknowns included', async () => {
  const before = await everything()
  const json = JSON.stringify(await createBackup())
  await Promise.all(db.tables.map((table) => table.clear()))

  const result = parseBackup(json)
  expect(result.ok).toBe(true)
  if (result.ok) await restoreBackup(result.backup)
  expect(await everything()).toEqual(before)
  expect((await getSettings()).dailyKcal).toBe(2345)
})

test('a backup covers every table, so none added later can be forgotten', async () => {
  expect(Object.keys((await createBackup()).data).sort()).toEqual(db.tables.map((table) => table.name).sort())
})

test('a version 1 backup, from before sport and planning, still works', async () => {
  const { data } = await createBackup()
  const { id, dailyKcal, saltLimitG, sportPercent, hasStarterFoods, lastBackupAt } = data.settings[0]!
  const old = {
    app: 'fitness-meal-planner', version: 1, exportedAt: '2026-12-22T10:00:00Z',
    data: {
      foods: data.foods.map(({ homemade: _, atHome: __, barcode: ___, ...food }) => food), logEntries: data.logEntries,
      recipes: data.recipes.map(({ suits: _, ...recipe }) => ({ ...recipe, category: 'Breakfast' })),
      settings: [{ id, dailyKcal, saltLimitG, sportPercent, hasStarterFoods, lastBackupAt }],
    },
  }
  const result = parseBackup(JSON.stringify(old))
  if (!result.ok) throw new Error(result.message)
  await restoreBackup(result.backup)
  expect((await db.recipes.toArray())[0]!.suits).toEqual(['breakfast'])
  expect((await db.foods.toArray())[0]!.homemade).toBeNull()
  expect(await getSettings()).toMatchObject({ dailyKcal: 2345, activityFactor: 1.2, sex: null })
})

test('refuses files that are not a healthy backup', async () => {
  const good = await createBackup()
  const messageFor = (change: (copy: Backup) => void) => {
    const copy = structuredClone(good)
    change(copy)
    const result = parseBackup(JSON.stringify(copy))
    return result.ok ? 'accepted' : result.message
  }
  expect(messageFor(() => {})).toBe('accepted')
  expect(parseBackup('holiday photos').ok).toBe(false)
  expect(parseBackup('null').ok).toBe(false)
  expect(messageFor((copy) => { copy.version = 99 })).toContain('newer version')
  expect(messageFor((copy) => { (copy as { app: string }).app = 'other' })).toContain("isn't a backup from this app")
  expect(messageFor((copy) => { (copy.data.foods[0] as { name: unknown }).name = 5 })).toContain('damaged (foods)')
  expect(messageFor((copy) => { delete (copy.data as Partial<Backup['data']>).logEntries })).toContain('damaged (logEntries)')
})

test('if a restore fails halfway, the old data is untouched', async () => {
  const before = await everything()
  const backup = await createBackup()
  backup.data.recipes.push(backup.data.recipes[0]!) // same id twice: the database refuses it
  await expect(restoreBackup(backup)).rejects.toThrow()
  expect(await everything()).toEqual(before)
})
