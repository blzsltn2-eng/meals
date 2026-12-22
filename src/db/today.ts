import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, startOfWeek } from '../lib/dates'
import { dayStatus, macroTargets, weekBudget } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { addTotals, type Amount } from '../lib/nutrition'
import { SAMPLE_ON, sampleToday, type TodayData } from '../sample'
import { db, type LogEntry, type Meal } from './db'
import { getSettings } from './settings'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The number without a unit, but still honest about missing values. */
function partial(amount: Amount, text: string): string {
  if (amount.complete) return text
  return amount.known === 0 ? 'unknown' : `at least ${text}`
}

export async function getToday(today: string): Promise<TodayData> {
  const settings = await getSettings()
  const monday = startOfWeek(today)
  const entries = await db.logEntries.where('date').between(monday, addDays(monday, 6), true, true).sortBy('createdAt')

  const sum = (list: LogEntry[]) => addTotals(list.map((entry) => entry.totals))
  const todays = entries.filter((entry) => entry.date === today)
  const eaten = sum(todays)

  const meal = (id: Meal) => {
    const list = todays.filter((entry) => entry.meal === id)
    if (list.length === 0) return null
    const { kcal } = sum(list)
    return {
      names: list.map((entry) => entry.name),
      kcal: kcal.complete || kcal.known > 0 ? `${partial(kcal, formatKcal(kcal.known))} kcal` : 'unknown',
    }
  }

  return {
    target: settings.dailyKcal,
    eaten: eaten.kcal.known,
    macros: { protein: eaten.protein.known, carbs: eaten.carbs.known, fat: eaten.fat.known },
    macroTargets: macroTargets(settings.dailyKcal),
    salt: partial(eaten.salt, eaten.salt.known.toFixed(1)),
    saltLimit: settings.saltLimitG,
    weekLeft: weekBudget(settings.dailyKcal, sum(entries).kcal.known, []).left,
    week: WEEKDAYS.map((label, index) => {
      const day = addDays(monday, index)
      const { known } = sum(entries.filter((entry) => entry.date === day)).kcal
      return { label, kcal: known, status: dayStatus(day, today, known, settings.dailyKcal) }
    }),
    quickAdd: [],
    meals: { breakfast: meal('breakfast'), lunch: meal('lunch'), dinner: meal('dinner'), snacks: meal('snacks') },
    plannedSport: null,
  }
}

export function useToday(today: string): TodayData | undefined {
  const saved = useLiveQuery(() => getToday(today), [today])
  return SAMPLE_ON ? sampleToday : saved
}
