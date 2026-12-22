import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { totalsForGrams } from '../lib/nutrition'
import { db, type LogEntry } from './db'
import { getToday } from './today'

let clock = 0
const entry = (id: string, date: string, kcal: number, salt: number | null): LogEntry => ({
  id, date, meal: 'lunch', name: id, amountLabel: '100 g', createdAt: ++clock,
  totals: totalsForGrams({ kcal, protein: 10, carbs: 20, fat: 5, salt }, 100),
})

test('adds up today and this Monday-to-Sunday week from the log', async () => {
  await db.logEntries.bulkAdd([
    entry('last sunday', '2026-12-20', 9999, 1),
    entry('monday', '2026-12-21', 2300, 1),
    entry('soup', '2026-12-22', 400, 1.5),
    entry('mystery bun', '2026-12-22', 200, null),
  ])
  const today = await getToday('2026-12-22')

  expect(today.eaten).toBe(600)
  expect(today.salt).toBe('at least 1.5')
  expect(today.weekLeft).toBe(2000 * 7 - 2900)
  expect(today.week.map((day) => day.status).slice(0, 3)).toEqual(['over', 'today', 'future'])
  expect(today.meals.lunch).toEqual({ names: ['soup', 'mystery bun'], kcal: '600 kcal' })
  expect(today.meals.dinner).toBeNull()
})
