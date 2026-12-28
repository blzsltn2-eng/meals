import type {
  Activity, Food, LogEntry, PlannedMeal, PlannedSport, Recipe, Settings, ShoppingCheck, Weight, Workout,
} from '../db/db'
import { DEFAULT_SETTINGS, guessMeals, isHousehold } from './defaults'
import { tr } from './language'
import { NUTRIENT_KEYS } from './nutrition'

export const BACKUP_APP = 'fitness-meal-planner'
/** Raise this when the shape of saved data changes, and convert older files below. */
export const BACKUP_VERSION = 5

export interface BackupData {
  foods: Food[]
  recipes: Recipe[]
  logEntries: LogEntry[]
  settings: Settings[]
  activities: Activity[]
  workouts: Workout[]
  weights: Weight[]
  plannedMeals: PlannedMeal[]
  plannedSport: PlannedSport[]
  shopping: ShoppingCheck[]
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

const day: Check = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const meal = oneOf('breakfast', 'lunch', 'dinner', 'snacks')
const itemRef = shape({ kind: oneOf('food', 'recipe'), id: text })

const tables: Record<keyof BackupData, Check> = {
  foods: listOf(shape({
    id: text, name: text, category: text, per100g: everyNutrient(orNull(amount)),
    portionGrams: orNull(positive),
    homemade: orNull(shape({ grams: positive, ingredients: listOf(shape({ foodId: text, grams: positive, flavourOnly: flag })) })),
    atHome: flag, barcode: orNull(text), source: oneOf('usda', 'openfoodfacts', 'own', 'ai'), createdAt: amount,
  })),
  recipes: listOf(shape({
    id: text, name: text, category: text, ingredients: listOf(shape({ foodId: text, grams: amount })),
    portions: positive, portionsLeft: amount, suits: listOf(meal), createdAt: amount,
  })),
  logEntries: listOf(shape({
    id: text, date: day, meal, item: itemRef,
    name: text, amountLabel: text, totals: everyNutrient(shape({ known: amount, complete: flag })),
    fromPrep: amount, createdAt: amount,
  })),
  settings: listOf(shape({
    id: oneOf('main'), dailyKcal: positive, saltLimitG: positive, sportPercent: amount,
    ownTarget: flag, sex: orNull(oneOf('female', 'male')), birthYear: orNull(positive), heightCm: orNull(positive),
    activityFactor: positive, goal: oneOf('lose', 'maintain', 'gain'), goalWeightKg: orNull(positive), weeklyRateKg: amount,
    hasStarterFoods: flag, hasStarterActivities: flag, lastBackupAt: orNull(amount),
  })),
  activities: listOf(shape({
    id: text, name: text, detail: text, met: orNull(positive), kcalPerHour: orNull(positive), createdAt: amount,
  })),
  workouts: listOf(shape({
    id: text, date: day, activityId: text, name: text, minutes: orNull(positive), activeKcal: amount, percent: amount, createdAt: amount,
  })),
  weights: listOf(shape({ date: day, kg: positive })),
  plannedMeals: listOf(shape({ id: text, date: day, meal, item: itemRef, amount: positive })),
  plannedSport: listOf(shape({ id: text, date: day, activityId: text, name: text, minutes: positive })),
  shopping: listOf(shape({ id: text, grams: amount })),
}

/** Brings a file from an older version of the app up to date. Damaged parts are left for the checks to find. */
function upgrade(backup: Backup): Backup {
  const each = <T extends object>(list: T[], change: (item: T) => T) =>
    Array.isArray(list) ? list.map((item) => (typeof item === 'object' && item !== null ? change(item) : item)) : list
  let { data } = backup
  if (backup.version < 2) {
    data = {
      ...data,
      activities: [], workouts: [], weights: [], plannedMeals: [], plannedSport: [], shopping: [],
      recipes: each(data.recipes, (recipe) => ({ ...recipe, suits: recipe.suits ?? guessMeals(String(recipe.category)) })),
      settings: each(data.settings, (settings) => ({ ...DEFAULT_SETTINGS, ...settings })),
    }
  }
  if (backup.version < 3) data = { ...data, foods: each(data.foods, (food) => ({ ...food, homemade: food.homemade ?? null })) }
  if (backup.version < 4) data = { ...data, foods: each(data.foods, (food) => ({ ...food, atHome: food.atHome ?? isHousehold(String(food.name)) })) }
  if (backup.version < 5) data = { ...data, foods: each(data.foods, (food) => ({ ...food, barcode: food.barcode ?? null })) }
  return { ...backup, version: BACKUP_VERSION, data }
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; message: string }

export function parseBackup(json: string): ParsedBackup {
  const fail = (message: string): ParsedBackup => ({ ok: false, message })
  let file: unknown
  try {
    file = JSON.parse(json)
  } catch {
    return fail(tr("This file isn't a backup, or it's damaged.", 'Ez a fájl nem biztonsági mentés, vagy megsérült.'))
  }
  if (!shape({ app: oneOf(BACKUP_APP), version: positive, exportedAt: text, data: shape({}) })(file)) {
    return fail(tr("This file isn't a backup from this app.", 'Ez nem ennek az alkalmazásnak a mentése.'))
  }
  if ((file as Backup).version > BACKUP_VERSION) return fail(tr('This backup comes from a newer version. Update the app first.', 'Ez a mentés újabb verzióból származik. Előbb frissítsd az alkalmazást.'))
  const backup = upgrade(file as Backup)
  for (const [name, check] of Object.entries(tables)) {
    if (!check(backup.data[name as keyof BackupData])) return fail(tr(`This backup is damaged (${name}).`, `Ez a mentés sérült (${name}).`))
  }
  return { ok: true, backup }
}
