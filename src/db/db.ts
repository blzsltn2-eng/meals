import Dexie, { type EntityTable } from 'dexie'
import type { Nutrients, Totals } from '../lib/nutrition'

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

export interface Food {
  id: string
  name: string
  category: string
  per100g: Nutrients
  /** Weight of one usual portion, for example 60 g for an egg. */
  portionGrams: number | null
  source: 'usda' | 'openfoodfacts' | 'own'
  createdAt: number
}

export interface Recipe {
  id: string
  name: string
  category: string
  ingredients: { foodId: string; grams: number }[]
  /** How many portions the whole recipe makes. */
  portions: number
  /** Cooked portions still in the fridge or freezer. */
  portionsLeft: number
  createdAt: number
}

export interface LogEntry {
  id: string
  /** Local day, 'YYYY-MM-DD'. */
  date: string
  meal: Meal
  name: string
  amountLabel: string
  /** A copy made when logging, so later edits to a food or recipe don't change past days. */
  totals: Totals
  createdAt: number
}

export interface Settings {
  id: 'main'
  dailyKcal: number
  saltLimitG: number
  sportPercent: number
}

export const db = new Dexie('fitness-meal-planner') as Dexie & {
  foods: EntityTable<Food, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  logEntries: EntityTable<LogEntry, 'id'>
  settings: EntityTable<Settings, 'id'>
}

// Only the primary key and the fields we search or sort by are listed here; the
// other fields are stored too. Once the app is in use, never edit a version that
// phones already have: add db.version(2) and so on, and Dexie upgrades the data.
db.version(1).stores({
  foods: 'id, name, category, createdAt',
  recipes: 'id, name, category, createdAt',
  logEntries: 'id, date',
  settings: 'id',
})
