import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, startOfWeek } from '../lib/dates'
import { dayStatus, sportCredit, weekBudget, type DayStatus } from '../lib/energy'
import { fromFood, fromRecipe, pickQuickAdd, type Loggable } from '../lib/loggable'
import { addTotals, type Totals } from '../lib/nutrition'
import { getBody } from './body'
import { db, type Activity, type Food, type LogEntry, type Meal, type PlannedSport, type Workout } from './db'
import { viewPlanned, type PlannedView } from './plan'
import { starterId } from './starterFoods'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Everyday foods that fill the quick-add buttons until you have logged enough of your own. */
const BASICS: Record<Meal, string[]> = {
  // Egg, oats, coffee, yogurt, banana, apple, bread, whole milk, blueberries
  breakfast: [748967, 2346396, 171890, 2259793, 1105314, 1750341, 172688, 746782, 2346411].map(starterId),
  // Bread, cooked chicken, cooked rice, tuna, egg, ham, tomato, cucumber, mozzarella
  lunch: [172688, 331960, 168878, 334194, 748967, 332397, 1999634, 2346406, 329370].map(starterId),
  // Cooked chicken, cooked rice, potato, pasta, salmon, broccoli, carrot, tomato, olive oil
  dinner: [331960, 168878, 2346403, 169736, 2684441, 747447, 2258586, 1999634, 171413].map(starterId),
  // Apple, banana, yogurt, almonds, dark chocolate, orange, coffee, strawberries, peanut butter
  snacks: [1750341, 1105314, 2259793, 2346393, 170273, 746771, 171890, 2346409, 2262072].map(starterId),
}

export interface DayData {
  /** The daily target, before sport. */
  target: number
  /** Target plus the counted part of the day's workouts. */
  budget: number
  saltLimit: number
  eaten: Totals
  entries: LogEntry[]
  planned: PlannedView[]
  workouts: Workout[]
  plannedSport: PlannedSport[]
  /** The next planned sport after this day, up to a week ahead. */
  nextSport: PlannedSport | undefined
  isThisWeek: boolean
  weekLeft: number
  week: { date: string; label: string; kcal: number; budget: number; status: DayStatus }[]
  /** The usual foods of each meal. */
  quickAdd: Record<Meal, Loggable[]>
  /** Everything that can be logged, for the search. */
  items: Loggable[]
  foods: Map<string, Food>
  activities: Activity[]
  sportPercent: number
}

/** One day and its week. `today` is the real date, which decides what is past or future. */
export async function getDay(day: string, today: string): Promise<DayData> {
  const monday = startOfWeek(day)
  const sunday = addDays(monday, 6)
  const recentFrom = addDays(today, -60)
  const [{ settings, target }, foodList, recipes, activities, recent, workouts, planned, sport] = await Promise.all([
    getBody(),
    db.foods.toArray(),
    db.recipes.toArray(),
    db.activities.toArray(),
    db.logEntries.where('date').between(monday < recentFrom ? monday : recentFrom, sunday > today ? sunday : today, true, true).sortBy('createdAt'),
    db.workouts.where('date').between(monday, sunday, true, true).sortBy('createdAt'),
    db.plannedMeals.where('date').equals(day).toArray(),
    db.plannedSport.where('date').between(day, addDays(day, 7), true, true).sortBy('date'),
  ])
  const foods = new Map(foodList.map((food) => [food.id, food]))
  const items = [...recipes.map((recipe) => fromRecipe(recipe, foods)), ...foodList.map(fromFood)]

  const sum = (list: LogEntry[]) => addTotals(list.map((entry) => entry.totals))
  const creditOn = (date: string) =>
    workouts.reduce((total, workout) => total + (workout.date === date ? sportCredit(workout.activeKcal, workout.percent) : 0), 0)

  const week = WEEKDAYS.map((label, index) => {
    const date = addDays(monday, index)
    const { known } = sum(recent.filter((entry) => entry.date === date)).kcal
    const budget = target.kcal + creditOn(date)
    return { date, label, kcal: known, budget, status: dayStatus(date, today, known, budget) }
  })
  const daysThatCount = week.filter((item) => item.status !== 'not-logged')
  const entries = recent.filter((entry) => entry.date === day)
  const lately = recent.filter((entry) => entry.date >= recentFrom)
  const usual = (meal: Meal) => pickQuickAdd(meal, items, lately, BASICS[meal])

  return {
    target: target.kcal,
    budget: target.kcal + creditOn(day),
    saltLimit: settings.saltLimitG,
    eaten: sum(entries),
    entries,
    planned: viewPlanned(planned, items),
    workouts: workouts.filter((workout) => workout.date === day),
    plannedSport: sport.filter((item) => item.date === day),
    nextSport: sport.find((item) => item.date > day),
    isThisWeek: startOfWeek(today) === monday,
    weekLeft: weekBudget(
      target.kcal, daysThatCount.reduce((total, item) => total + item.kcal, 0),
      daysThatCount.map((item) => creditOn(item.date)), daysThatCount.length,
    ).left,
    week,
    quickAdd: { breakfast: usual('breakfast'), lunch: usual('lunch'), dinner: usual('dinner'), snacks: usual('snacks') },
    items,
    foods,
    activities,
    sportPercent: settings.sportPercent,
  }
}

export function useDay(day: string, today: string): DayData | undefined {
  return useLiveQuery(() => getDay(day, today), [day, today])
}
