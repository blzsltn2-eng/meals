import type { Meal } from './db/db'
import type { DayStatus, MacroTargets } from './lib/energy'

/**
 * The numbers from the mockups in /design, so the finished look can be checked
 * before every feature exists. Open the app with ?sample in the address.
 * Never saved to the database, and left out of the published app.
 */
export const SAMPLE_ON = import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).has('sample')

export interface TodayData {
  target: number
  eaten: number
  macros: MacroTargets
  macroTargets: MacroTargets
  /** Already formatted, because it can be "at least 3.2" or "unknown". */
  salt: string
  saltLimit: number
  weekLeft: number
  week: { label: string; kcal: number; status: DayStatus }[]
  quickAdd: QuickItem[]
  meals: Record<Meal, { names: string[]; kcal: string } | null>
  plannedSport: { title: string; detail: string } | null
}

export interface QuickItem {
  name: string
  kcal: number
  salt: number | null
  portionsLeft: number | null
}

const quick = (name: string, kcal: number, salt: number, portionsLeft: number | null = null): QuickItem => ({
  name, kcal, salt, portionsLeft,
})

export const sampleToday: TodayData = {
  target: 2200,
  eaten: 1450,
  macros: { protein: 90, carbs: 160, fat: 50 },
  macroTargets: { protein: 140, carbs: 240, fat: 75 },
  salt: '3.2',
  saltLimit: 5,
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
  quickAdd: [
    quick('Chili', 420, 1.1, 4), quick('Oats', 350, 0.3), quick('Coffee', 40, 0.1),
    quick('Eggs', 160, 0.4), quick('Yogurt', 130, 0.2), quick('Banana', 105, 0),
    quick('Chicken rice', 520, 0.9, 4), quick('Apple', 80, 0), quick('Protein shake', 180, 0.2),
  ],
  meals: {
    breakfast: { names: ['Oats', 'coffee'], kcal: '390 kcal' },
    lunch: { names: ['Chicken rice', 'apple'], kcal: '600 kcal' },
    dinner: null,
    snacks: { names: ['Protein shake', 'yogurt', 'nuts'], kcal: '460 kcal' },
  },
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
