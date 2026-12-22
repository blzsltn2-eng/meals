import Dexie, { type EntityTable } from 'dexie'
import { guessMeals, isHousehold } from '../lib/defaults'
import type { Goal, Sex } from '../lib/energy'
import type { Nutrients, Totals } from '../lib/nutrition'

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks'

export type ItemKind = 'food' | 'recipe'

/** How you make a food yourself, like a broth. */
export interface Homemade {
  /** What one batch makes. */
  grams: number
  /** `flavourOnly` is bought and cooked, but taken out again (bones in a broth). */
  ingredients: { foodId: string; grams: number; flavourOnly: boolean }[]
}

export interface Food {
  id: string
  name: string
  category: string
  per100g: Nutrients
  /** Weight of one usual portion, for example 60 g for an egg. */
  portionGrams: number | null
  /** Null for food you buy. */
  homemade: Homemade | null
  /** Always in the house (water, salt), so never on the shopping list. */
  atHome: boolean
  /** The product's barcode, so scanning it again finds this food. */
  barcode: string | null
  /** 'ai' means nobody has checked the values yet. */
  source: 'usda' | 'openfoodfacts' | 'own' | 'ai'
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
  /** Meals the weekly planner may use it for. */
  suits: Meal[]
  createdAt: number
}

export interface LogEntry {
  id: string
  /** Local day, 'YYYY-MM-DD'. */
  date: string
  meal: Meal
  /** What was logged; used to suggest foods you eat often. It may be deleted later. */
  item: { kind: ItemKind; id: string }
  name: string
  amountLabel: string
  /** A copy made when logging, so later edits to a food or recipe don't change past days. */
  totals: Totals
  /** Meal-prep portions this used up, given back if the entry is removed. */
  fromPrep: number
  createdAt: number
}

export interface Activity {
  id: string
  name: string
  detail: string
  /** Effort compared to resting (resting = 1). Used to estimate kcal from your weight. */
  met: number | null
  /** Your own estimate; it wins over `met`. */
  kcalPerHour: number | null
  createdAt: number
}

export interface Workout {
  id: string
  date: string
  activityId: string
  name: string
  minutes: number | null
  /** ACTIVE calories from the watch, so without resting energy. */
  activeKcal: number
  /** Share that counted when it was logged; later changes don't rewrite the past. */
  percent: number
  createdAt: number
}

/** One weight per day. */
export interface Weight {
  date: string
  kg: number
}

export interface PlannedMeal {
  id: string
  date: string
  meal: Meal
  item: { kind: ItemKind; id: string }
  /** Portions of a recipe, or grams of a food. */
  amount: number
}

export interface PlannedSport {
  id: string
  date: string
  activityId: string
  name: string
  minutes: number
}

/** A ticked line on a week's shopping list. */
export interface ShoppingCheck {
  /** 'monday:foodId' */
  id: string
  /** If the plan needs more than this later, the tick no longer counts. */
  grams: number
}

export interface Settings {
  id: 'main'
  /** Typed in by hand. Read the target through getTarget(), never from here. */
  dailyKcal: number
  /** Use dailyKcal even when a target can be calculated. */
  ownTarget: boolean
  saltLimitG: number
  sportPercent: number
  sex: Sex | null
  birthYear: number | null
  heightCm: number | null
  activityFactor: number
  goal: Goal
  goalWeightKg: number | null
  weeklyRateKg: number
  /** False until the starter lists were added once, so deleted ones don't come back. */
  hasStarterFoods: boolean
  hasStarterActivities: boolean
  lastBackupAt: number | null
}

export const db = new Dexie('fitness-meal-planner') as Dexie & {
  foods: EntityTable<Food, 'id'>
  recipes: EntityTable<Recipe, 'id'>
  logEntries: EntityTable<LogEntry, 'id'>
  settings: EntityTable<Settings, 'id'>
  activities: EntityTable<Activity, 'id'>
  workouts: EntityTable<Workout, 'id'>
  weights: EntityTable<Weight, 'date'>
  plannedMeals: EntityTable<PlannedMeal, 'id'>
  plannedSport: EntityTable<PlannedSport, 'id'>
  shopping: EntityTable<ShoppingCheck, 'id'>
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

// Version 2: sport, weight, planning and shopping. Tables not listed stay as they were.
db.version(2)
  .stores({
    activities: 'id',
    workouts: 'id, date',
    weights: 'date',
    plannedMeals: 'id, date',
    plannedSport: 'id, date',
    shopping: 'id',
  })
  .upgrade((change) =>
    change.table<Recipe>('recipes').toCollection().modify((recipe) => {
      recipe.suits ??= guessMeals(recipe.category)
    }),
  )

// Version 3: foods can be homemade. No new tables or indexes.
db.version(3).upgrade((change) =>
  change.table<Food>('foods').toCollection().modify((food) => {
    food.homemade ??= null
  }),
)

// Version 4: foods can be "always at home". Water, salt and sugar start that way.
db.version(4).upgrade((change) =>
  change.table<Food>('foods').toCollection().modify((food) => {
    food.atHome ??= isHousehold(food.name)
  }),
)

// Version 5: foods can have a barcode.
db.version(5).upgrade((change) =>
  change.table<Food>('foods').toCollection().modify((food) => {
    food.barcode ??= null
  }),
)
