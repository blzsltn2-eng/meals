import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, startOfWeek } from '../lib/dates'
import { dayStatus, sportCredit, weekBudget, type DayStatus } from '../lib/energy'
import { tr } from '../lib/language'
import { fromFood, fromRecipe, type Loggable } from '../lib/loggable'
import { addTotals, type Totals } from '../lib/nutrition'
import { findStreaks, type Streak } from '../lib/streak'
import { getBody } from './body'
import { db, type Activity, type Food, type LogEntry, type Meal, type PlannedSport, type Workout } from './db'
import { viewPlanned, type PlannedView } from './plan'
import { usualFoods, usualSince } from './usual'

const WEEKDAYS = tr(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'])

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
  streak: Streak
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
  const recentFrom = usualSince(today)
  const [{ settings, target }, foodList, recipes, activities, recent, workouts, planned, sport, loggedDays] = await Promise.all([
    getBody(),
    db.foods.toArray(),
    db.recipes.toArray(),
    db.activities.toArray(),
    db.logEntries.where('date').between(monday < recentFrom ? monday : recentFrom, sunday > today ? sunday : today, true, true).sortBy('createdAt'),
    db.workouts.where('date').between(monday, sunday, true, true).sortBy('createdAt'),
    db.plannedMeals.where('date').equals(day).toArray(),
    db.plannedSport.where('date').between(day, addDays(day, 7), true, true).sortBy('date'),
    db.logEntries.orderBy('date').uniqueKeys(),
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
    streak: findStreaks(loggedDays.map(String), today),
    isThisWeek: startOfWeek(today) === monday,
    weekLeft: weekBudget(
      target.kcal, daysThatCount.reduce((total, item) => total + item.kcal, 0),
      daysThatCount.map((item) => creditOn(item.date)), daysThatCount.length,
    ).left,
    week,
    quickAdd: usualFoods(items, recent.filter((entry) => entry.date >= recentFrom)),
    items,
    foods,
    activities,
    sportPercent: settings.sportPercent,
  }
}

export function useDay(day: string, today: string): DayData | undefined {
  return useLiveQuery(() => getDay(day, today), [day, today])
}
