import { useLiveQuery } from 'dexie-react-hooks'
import { fromFood, fromRecipe, totalsFor, type Loggable } from '../lib/loggable'
import type { Slot } from '../lib/planner'
import type { Totals } from '../lib/nutrition'
import { findStreaks } from '../lib/streak'
import { getBody, type Body } from './body'
import { db, type Activity, type Food, type LogEntry, type Meal, type PlannedMeal, type PlannedSport, type Recipe, type Workout } from './db'
import { logItem } from './log'
import { usualFoods, usualSince } from './usual'

/** A planned meal together with what it is, so it can be shown and logged. */
export interface PlannedView extends PlannedMeal {
  loggable: Loggable
  totals: Totals
}

export function viewPlanned(planned: PlannedMeal[], items: Loggable[]): PlannedView[] {
  return planned.flatMap((meal) => {
    const loggable = items.find((item) => item.kind === meal.item.kind && item.id === meal.item.id)
    return loggable ? [{ ...meal, loggable, totals: totalsFor(loggable, meal.amount) }] : []
  })
}

export interface PlanData {
  body: Body
  foods: Map<string, Food>
  recipes: Recipe[]
  items: Loggable[]
  planned: PlannedView[]
  sport: PlannedSport[]
  activities: Activity[]
  /** Logged food and workouts between `from` and `to`, to show on past days. */
  entries: LogEntry[]
  workouts: Workout[]
  shopping: Map<string, number>
  quickAdd: Record<Meal, Loggable[]>
  /** Days that were part of a streak. */
  streakDays: Set<string>
}

export function usePlan(from: string, to: string, today: string): PlanData | undefined {
  return useLiveQuery(async () => {
    const [body, foodList, recipes, planned, sport, activities, entries, workouts, checks, recent, loggedDays] = await Promise.all([
      getBody(), db.foods.toArray(), db.recipes.toArray(), db.plannedMeals.toArray(), db.plannedSport.toArray(),
      db.activities.toArray(),
      db.logEntries.where('date').between(from, to, true, true).sortBy('createdAt'),
      db.workouts.where('date').between(from, to, true, true).toArray(),
      db.shopping.toArray(),
      db.logEntries.where('date').between(usualSince(today), today, true, true).toArray(),
      db.logEntries.orderBy('date').uniqueKeys(),
    ])
    const foods = new Map(foodList.map((food) => [food.id, food]))
    const items = [...recipes.map((recipe) => fromRecipe(recipe, foods)), ...foodList.map(fromFood)]
    return {
      body, foods, recipes, items, planned: viewPlanned(planned, items), sport, activities, entries, workouts,
      shopping: new Map(checks.map((check) => [check.id, check.grams])),
      quickAdd: usualFoods(items, recent),
      streakDays: findStreaks(loggedDays.map(String), today).days,
    }
  }, [from, to, today])
}

export async function planMeal(values: Omit<PlannedMeal, 'id'>, id?: string): Promise<void> {
  await db.plannedMeals.put({ ...values, id: id ?? crypto.randomUUID() })
}
export const removePlannedMeal = (id: string) => db.plannedMeals.delete(id)

/** "I ate this": logs it and takes it off the plan, both or neither. */
export async function eatPlanned(meal: PlannedView): Promise<void> {
  await db.transaction('rw', db.plannedMeals, db.logEntries, db.recipes, async () => {
    if (!(await db.plannedMeals.get(meal.id))) return // a double tap must not log it twice
    await logItem(meal.loggable, meal.amount, meal.meal, meal.date)
    await db.plannedMeals.delete(meal.id)
  })
}

export async function planSport(values: Omit<PlannedSport, 'id'>, id?: string): Promise<void> {
  await db.plannedSport.put({ ...values, id: id ?? crypto.randomUUID() })
}
export const removePlannedSport = (id: string) => db.plannedSport.delete(id)

/** Saves the suggested week. Meals planned by hand stay. */
export async function acceptWeek(dates: string[], week: Slot[][]): Promise<void> {
  await db.plannedMeals.bulkAdd(
    week.flatMap((slots, index) => slots.map((slot) => ({
      id: crypto.randomUUID(), date: dates[index]!, meal: slot.meal, item: { kind: 'recipe' as const, id: slot.recipeId }, amount: slot.amount,
    }))),
  )
}

export async function clearPlannedMeals(from: string, to: string, meals: Meal[]): Promise<void> {
  await db.plannedMeals.where('date').between(from, to, true, true).filter(({ meal }) => meals.includes(meal)).delete()
}

export async function checkShopping(id: string, grams: number | null): Promise<void> {
  if (grams === null) await db.shopping.delete(id)
  else await db.shopping.put({ id, grams })
}
