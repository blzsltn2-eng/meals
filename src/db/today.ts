import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, startOfWeek } from '../lib/dates'
import { dayStatus, weekBudget, type DayStatus } from '../lib/energy'
import { fromFood, fromRecipe, pickQuickAdd, type Loggable } from '../lib/loggable'
import { addTotals, type Totals } from '../lib/nutrition'
import { db, type LogEntry } from './db'
import { getSettings } from './settings'
import { starterId } from './starterFoods'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Egg, oats, coffee, yogurt, banana, apple, bread, whole milk, olive oil. */
const BASICS = [748967, 2346396, 171890, 2259793, 1105314, 1750341, 172688, 746782, 171413].map(starterId)

export interface DayData {
  target: number
  saltLimit: number
  eaten: Totals
  entries: LogEntry[]
  isThisWeek: boolean
  weekLeft: number
  week: { date: string; label: string; kcal: number; status: DayStatus }[]
  quickAdd: Loggable[]
  /** Everything that can be logged, for the search. */
  items: Loggable[]
  plannedSport: { title: string; detail: string } | null
}

/** One day and its week. `today` is the real date, which decides what is past or future. */
export async function getDay(day: string, today: string): Promise<DayData> {
  const monday = startOfWeek(day)
  const sunday = addDays(monday, 6)
  const recentFrom = addDays(today, -60)
  const [settings, foodList, recipes, recent] = await Promise.all([
    getSettings(),
    db.foods.toArray(),
    db.recipes.toArray(),
    db.logEntries.where('date').between(monday < recentFrom ? monday : recentFrom, sunday > today ? sunday : today, true, true).sortBy('createdAt'),
  ])
  const foods = new Map(foodList.map((food) => [food.id, food]))
  const items = [...recipes.map((recipe) => fromRecipe(recipe, foods)), ...foodList.map(fromFood)]

  const sum = (list: LogEntry[]) => addTotals(list.map((entry) => entry.totals))
  const entries = recent.filter((entry) => entry.date === day)

  const week = WEEKDAYS.map((label, index) => {
    const date = addDays(monday, index)
    const { known } = sum(recent.filter((entry) => entry.date === date)).kcal
    return { date, label, kcal: known, status: dayStatus(date, today, known, settings.dailyKcal) }
  })
  const eatenThisWeek = week.reduce((total, item) => total + item.kcal, 0)
  const daysThatCount = week.filter((item) => item.status !== 'not-logged').length

  return {
    target: settings.dailyKcal,
    saltLimit: settings.saltLimitG,
    eaten: sum(entries),
    entries,
    isThisWeek: startOfWeek(today) === monday,
    weekLeft: weekBudget(settings.dailyKcal, eatenThisWeek, [], daysThatCount).left,
    week,
    quickAdd: pickQuickAdd(items, recent.filter((entry) => entry.date >= recentFrom).map((entry) => entry.item), BASICS),
    items,
    plannedSport: null,
  }
}

export function useDay(day: string, today: string): DayData | undefined {
  return useLiveQuery(() => getDay(day, today), [day, today])
}
