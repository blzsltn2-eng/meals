import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, startOfWeek } from '../lib/dates'
import { dayStatus, weekBudget, type DayStatus } from '../lib/energy'
import { fromFood, fromRecipe, pickQuickAdd, type Loggable } from '../lib/loggable'
import { addTotals, type Totals } from '../lib/nutrition'
import { SAMPLE_ON, sampleToday } from '../sample'
import { db, type LogEntry } from './db'
import { getSettings } from './settings'
import { starterId } from './starterFoods'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Egg, oats, coffee, yogurt, banana, apple, bread, whole milk, olive oil. */
const BASICS = [748967, 2346396, 171890, 2259793, 1105314, 1750341, 172688, 746782, 171413].map(starterId)

export interface TodayData {
  target: number
  saltLimit: number
  eaten: Totals
  entries: LogEntry[]
  weekLeft: number
  week: { label: string; kcal: number; status: DayStatus }[]
  quickAdd: Loggable[]
  /** Everything that can be logged, for the search. */
  items: Loggable[]
  plannedSport: { title: string; detail: string } | null
}

export async function getToday(today: string): Promise<TodayData> {
  const monday = startOfWeek(today)
  const [settings, foodList, recipes, recent] = await Promise.all([
    getSettings(),
    db.foods.toArray(),
    db.recipes.toArray(),
    db.logEntries.where('date').between(addDays(today, -60), addDays(monday, 6), true, true).sortBy('createdAt'),
  ])
  const foods = new Map(foodList.map((food) => [food.id, food]))
  const items = [...recipes.map((recipe) => fromRecipe(recipe, foods)), ...foodList.map(fromFood)]

  const sum = (list: LogEntry[]) => addTotals(list.map((entry) => entry.totals))
  const entries = recent.filter((entry) => entry.date === today)

  const week = WEEKDAYS.map((label, index) => {
    const day = addDays(monday, index)
    const { known } = sum(recent.filter((entry) => entry.date === day)).kcal
    return { label, kcal: known, status: dayStatus(day, today, known, settings.dailyKcal) }
  })
  const eatenThisWeek = week.reduce((total, day) => total + day.kcal, 0)
  const daysThatCount = week.filter((day) => day.status !== 'not-logged').length

  return {
    target: settings.dailyKcal,
    saltLimit: settings.saltLimitG,
    eaten: sum(entries),
    entries,
    weekLeft: weekBudget(settings.dailyKcal, eatenThisWeek, [], daysThatCount).left,
    week,
    quickAdd: pickQuickAdd(items, recent.map((entry) => entry.item), BASICS),
    items,
    plannedSport: null,
  }
}

export function useToday(today: string): TodayData | undefined {
  const saved = useLiveQuery(() => getToday(today), [today])
  return SAMPLE_ON ? sampleToday : saved
}
