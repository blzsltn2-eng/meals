import { useLiveQuery } from 'dexie-react-hooks'
import { compareNames, language } from '../lib/language'
import { STARTER_ACTIVITIES } from '../lib/sport'
import { db, type Activity, type Workout } from './db'
import { getSettings, saveSettings } from './settings'

export const useActivities = () =>
  useLiveQuery(async () => (await db.activities.toArray()).sort((a, b) => a.createdAt - b.createdAt || compareNames(a.name, b.name)))

export const useRecentWorkouts = (count: number) =>
  useLiveQuery(() => db.workouts.orderBy('date').reverse().limit(count).toArray(), [count])

export async function addStarterActivities(): Promise<void> {
  await db.transaction('rw', db.activities, db.settings, async () => {
    if ((await getSettings()).hasStarterActivities) return
    await db.activities.bulkPut(STARTER_ACTIVITIES.map((activity) => ({ ...activity, name: activity.name[language], detail: activity.detail[language], kcalPerHour: null, createdAt: 0 })))
    await saveSettings({ hasStarterActivities: true })
  })
}

export async function saveActivity(values: Pick<Activity, 'name' | 'detail' | 'kcalPerHour'>, id?: string): Promise<void> {
  if (id) await db.activities.update(id, values)
  else await db.activities.add({ ...values, id: crypto.randomUUID(), met: null, createdAt: Date.now() })
}

export const deleteActivity = (id: string) => db.activities.delete(id)

type WorkoutValues = Omit<Workout, 'id' | 'createdAt' | 'percent'>

/** Saves a workout. If it was planned, the plan entry is done and disappears. */
export async function saveWorkout(values: WorkoutValues, options: { id?: string; plannedId?: string }): Promise<void> {
  await db.transaction('rw', db.workouts, db.plannedSport, db.settings, async () => {
    if (options.id) {
      await db.workouts.update(options.id, values)
      return
    }
    const { sportPercent } = await getSettings()
    await db.workouts.add({ ...values, id: crypto.randomUUID(), percent: sportPercent, createdAt: Date.now() })
    if (options.plannedId) await db.plannedSport.delete(options.plannedId)
  })
}

export const deleteWorkout = (id: string) => db.workouts.delete(id)
