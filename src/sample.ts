import type { LogEntry, Meal } from './db/db'
import type { TodayData } from './db/today'
import type { Loggable } from './lib/loggable'
import type { Totals } from './lib/nutrition'

/**
 * The numbers from the mockups in /design, so the finished look can be checked
 * before every feature exists. Open the app with ?sample in the address.
 * Never saved to the database, and left out of the published app.
 */
export const SAMPLE_ON = import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).has('sample')

const totals = (kcal: number, protein: number, carbs: number, fat: number, salt: number): Totals => ({
  kcal: { known: kcal, complete: true },
  protein: { known: protein, complete: true },
  carbs: { known: carbs, complete: true },
  fat: { known: fat, complete: true },
  salt: { known: salt, complete: true },
})

const quick = (name: string, kcal: number, salt: number, portionsLeft = 0): Loggable => ({
  kind: 'recipe', id: name, name, category: '', createdAt: 0, perUnit: totals(kcal, 0, 0, 0, salt),
  serving: 1, hasPortion: true, portionsLeft,
})

const entry = (meal: Meal, name: string, kcal: number): LogEntry => ({
  id: name, date: '2026-12-22', meal, item: { kind: 'recipe', id: name }, name, amountLabel: '1 portion',
  totals: totals(kcal, 0, 0, 0, 0), fromPrep: 0, createdAt: 0,
})

const sampleQuickAdd = [
  quick('Chili', 420, 1.1, 4), quick('Oats', 350, 0.3), quick('Coffee', 40, 0.1),
  quick('Eggs', 160, 0.4), quick('Yogurt', 130, 0.2), quick('Banana', 105, 0),
  quick('Chicken rice', 520, 0.9, 4), quick('Apple', 80, 0), quick('Protein shake', 180, 0.2),
]

export const sampleToday: TodayData = {
  target: 2200,
  saltLimit: 5,
  eaten: totals(1450, 90, 160, 50, 3.2),
  entries: [
    entry('breakfast', 'Oats', 350), entry('breakfast', 'Coffee', 40),
    entry('lunch', 'Chicken rice', 520), entry('lunch', 'Apple', 80),
    entry('snacks', 'Protein shake', 180), entry('snacks', 'Yogurt', 130), entry('snacks', 'Nuts', 150),
  ],
  weekLeft: 6900,
  week: [
    { label: 'Mon', kcal: 2100, status: 'ok' },
    { label: 'Tue', kcal: 2700, status: 'over' },
    { label: 'Wed', kcal: 1850, status: 'ok' },
    { label: 'Thu', kcal: 1450, status: 'today' },
    { label: 'Fri', kcal: 0, status: 'future' },
    { label: 'Sat', kcal: 0, status: 'future' },
    { label: 'Sun', kcal: 0, status: 'future' },
  ],
  quickAdd: sampleQuickAdd,
  items: sampleQuickAdd,
  plannedSport: { title: 'Sat: swimming', detail: '1 hr planned' },
}

/** One line in the recipe or food list, with its values already formatted. */
export interface RecipeRow {
  id: string
  name: string
  category: string
  detail: string
  kcal: string
  createdAt: number
}

export const sampleRecipes: RecipeRow[] = [
  { id: '1', name: 'Overnight oats', category: 'Breakfast', detail: '1 portion · 0.3 g salt', kcal: '350 kcal', createdAt: 3 },
  { id: '2', name: 'Chicken chili', category: 'Meal prep', detail: '6 portions · 1.1 g salt', kcal: '420 kcal', createdAt: 4 },
  { id: '3', name: 'Chicken rice', category: 'Meal prep', detail: '4 portions · 0.9 g salt', kcal: '520 kcal', createdAt: 2 },
  { id: '4', name: 'Protein shake', category: 'Snack', detail: '1 portion · 0.2 g salt', kcal: '180 kcal', createdAt: 1 },
]

export interface PlannedDay {
  breakfast?: string
  lunch?: string
  dinner?: string
  sport?: string
}

export const samplePlan: Record<string, PlannedDay> = {
  '2026-12-22': { lunch: 'Chicken chili' },
  '2026-12-23': { lunch: 'Chicken rice' },
  '2026-12-24': { dinner: 'Salmon', sport: 'Walking, 1 hr' },
  '2026-12-26': { breakfast: 'Overnight oats', lunch: 'Chicken chili', sport: 'Swimming, 1 hr' },
  '2026-12-27': { lunch: 'Lentil soup' },
  '2026-12-29': { sport: 'Cycling, 1 hr' },
}

export const sampleWeek = {
  subtitle: '28 Dec – 3 Jan · every day under 5 g salt',
  days: [
    { day: 'Mon', items: ['Oats', 'Chili', 'Chicken rice'], kcal: 2050, salt: 4.1 },
    { day: 'Tue', items: ['Oats', 'Chili', 'Lentil soup'], kcal: 1980, salt: 4.4 },
    { day: 'Wed', items: ['Eggs', 'Chicken rice', 'Chili'], kcal: 2100, salt: 4.6 },
    { day: 'Thu', items: ['Oats', 'Chicken rice', 'Salmon'], kcal: 2080, salt: 3.9 },
    { day: 'Fri', items: ['Yogurt', 'Lentil soup', 'Salmon'], kcal: 1950, salt: 4.0 },
    { day: 'Sat', items: ['Eggs', 'Chili', 'Pasta', 'swim'], kcal: 2400, salt: 4.7 },
    { day: 'Sun', items: ['Oats', 'Pasta', 'Lentil soup'], kcal: 2040, salt: 4.3 },
  ],
}

export const sampleActivities = [
  { name: 'Swimming', detail: '1 hr', kcal: 500 },
  { name: 'Walking', detail: '1 hr, brisk', kcal: 360 },
  { name: 'Cycling', detail: '1 hr, moderate', kcal: 580 },
]

export const sampleWeights = [87, 86.45, 86.2, 85.5, 85]

export const SAMPLE_NOTE = 'This is sample data. Remove ?sample from the address to use the app.'
