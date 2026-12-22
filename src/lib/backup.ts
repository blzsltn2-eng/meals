import type { Food, LogEntry, Recipe, Settings } from '../db/db'
import { NUTRIENT_KEYS } from './nutrition'

export const BACKUP_APP = 'fitness-meal-planner'
/** Raise this when the shape of saved data changes, and convert older files below. */
export const BACKUP_VERSION = 1

export interface BackupData {
  foods: Food[]
  recipes: Recipe[]
  logEntries: LogEntry[]
  settings: Settings[]
}

export interface Backup {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  data: BackupData
}

// Small checks that can be combined. A file may be damaged or edited by hand, and
// one bad record could stop the app from opening, so nothing is imported unchecked.
type Check = (value: unknown) => boolean
const text: Check = (value) => typeof value === 'string'
const flag: Check = (value) => typeof value === 'boolean'
const amount: Check = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0
const positive: Check = (value) => amount(value) && value !== 0
const oneOf = (...options: string[]): Check => (value) => options.includes(value as string)
const orNull = (check: Check): Check => (value) => value === null || check(value)
const listOf = (check: Check): Check => (value) => Array.isArray(value) && value.every(check)
const shape = (fields: Record<string, Check>): Check => (value) =>
  typeof value === 'object' && value !== null &&
  Object.entries(fields).every(([key, check]) => check((value as Record<string, unknown>)[key]))
const everyNutrient = (check: Check) => shape(Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, check])))

const tables: Record<keyof BackupData, Check> = {
  foods: listOf(shape({
    id: text, name: text, category: text, per100g: everyNutrient(orNull(amount)),
    portionGrams: orNull(positive), source: oneOf('usda', 'openfoodfacts', 'own'), createdAt: amount,
  })),
  recipes: listOf(shape({
    id: text, name: text, category: text, ingredients: listOf(shape({ foodId: text, grams: amount })),
    portions: positive, portionsLeft: amount, createdAt: amount,
  })),
  logEntries: listOf(shape({
    id: text, date: (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value),
    meal: oneOf('breakfast', 'lunch', 'dinner', 'snacks'), item: shape({ kind: oneOf('food', 'recipe'), id: text }),
    name: text, amountLabel: text, totals: everyNutrient(shape({ known: amount, complete: flag })),
    fromPrep: amount, createdAt: amount,
  })),
  settings: listOf(shape({
    id: oneOf('main'), dailyKcal: positive, saltLimitG: positive, sportPercent: amount,
    hasStarterFoods: flag, lastBackupAt: orNull(amount),
  })),
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; message: string }

export function parseBackup(json: string): ParsedBackup {
  const fail = (message: string): ParsedBackup => ({ ok: false, message })
  let file: unknown
  try {
    file = JSON.parse(json)
  } catch {
    return fail("This file isn't a backup, or it's damaged.")
  }
  if (!shape({ app: oneOf(BACKUP_APP), version: positive, exportedAt: text, data: shape({}) })(file)) {
    return fail("This file isn't a backup from this app.")
  }
  const backup = file as Backup
  if (backup.version > BACKUP_VERSION) return fail('This backup comes from a newer version. Update the app first.')
  for (const [name, check] of Object.entries(tables)) {
    if (!check(backup.data[name as keyof BackupData])) return fail(`This backup is damaged (${name}).`)
  }
  return { ok: true, backup }
}
