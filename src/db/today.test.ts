import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { totalsForGrams } from '../lib/nutrition'
import { db, type LogEntry } from './db'
import { getDay } from './today'

let clock = 0
const entry = (id: string, date: string, kcal: number, salt: number | null): LogEntry => ({
  id, date, meal: 'lunch', name: id, amountLabel: '100 g', item: { kind: 'food', id }, fromPrep: 0, createdAt: ++clock,
  totals: totalsForGrams({ kcal, protein: 10, carbs: 20, fat: 5, salt }, 100),
})

test('adds up today and this Monday-to-Sunday week from the log', async () => {
  await db.logEntries.bulkAdd([
    entry('last sunday', '2026-12-20', 9999, 1),
    entry('monday', '2026-12-21', 2300, 1),
    entry('soup', '2026-12-22', 400, 1.5),
    entry('mystery bun', '2026-12-22', 200, null),
  ])
  const today = await getDay('2026-12-22', '2026-12-22')

  expect(today.eaten.kcal.known).toBe(600)
  expect(today.eaten.salt).toEqual({ known: 1.5, complete: false })
  expect(today.weekLeft).toBe(2000 * 7 - 2900)
  expect(today.week.map((day) => day.status).slice(0, 3)).toEqual(['over', 'today', 'future'])
  // Seen from Thursday, unlogged Wednesday is not a gift of 2000 kcal.
  const thursday = await getDay('2026-12-24', '2026-12-24')
  expect(thursday.week[2]!.status).toBe('not-logged')

  // Looking back at Monday shows Monday's food but the same week.
  const monday = await getDay('2026-12-21', '2026-12-24')
  expect(monday.entries.map((item) => item.name)).toEqual(['monday'])
  expect(monday.weekLeft).toBe(thursday.weekLeft)
  expect(thursday.weekLeft).toBe(2000 * 6 - 2900)
  expect(today.entries.map((item) => item.name)).toEqual(['soup', 'mystery bun'])
})
