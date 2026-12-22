import type { Activity, PlannedSport } from '../db/db'
import { sportCredit } from './energy'

/** Used for estimates until a weight is entered. */
export const FALLBACK_KG = 75

/**
 * Planning estimate in kcal per hour ON TOP of resting. A MET of 6 means six times
 * resting energy (about 1 kcal per kg per hour), but one of those six is resting
 * energy, which the daily target already covers. So we count MET minus 1.
 */
export function estimatePerHour(activity: Pick<Activity, 'met' | 'kcalPerHour'>, weightKg: number | null): number | null {
  if (activity.kcalPerHour !== null) return activity.kcalPerHour
  if (activity.met === null) return null
  return Math.round(((activity.met - 1) * (weightKg ?? FALLBACK_KG)) / 10) * 10
}

/** What planned sport will probably add to a day's food budget. A forecast only. */
export function expectedCredit(sport: PlannedSport[], activities: Activity[], weightKg: number | null, percent: number): number {
  return sport.reduce((sum, item) => {
    const activity = activities.find((other) => other.id === item.activityId)
    const perHour = activity ? estimatePerHour(activity, weightKg) : null
    return sum + sportCredit(((perHour ?? 0) * item.minutes) / 60, percent)
  }, 0)
}

/** MET values from the Compendium of Physical Activities, rounded for everyday use. */
export const STARTER_ACTIVITIES = [
  { id: 'walking', name: 'Walking', detail: 'Brisk', met: 4.3 },
  { id: 'running', name: 'Running', detail: 'About 8 km/h', met: 8.3 },
  { id: 'cycling', name: 'Cycling', detail: 'Moderate', met: 6.8 },
  { id: 'swimming', name: 'Swimming', detail: 'Easy laps', met: 5.8 },
  { id: 'strength', name: 'Strength training', detail: 'Moderate', met: 3.5 },
  { id: 'yoga', name: 'Yoga', detail: 'Gentle', met: 2.5 },
  { id: 'hiking', name: 'Hiking', detail: 'Hills', met: 6 },
]

/** 60 -> "1 hr", 90 -> "1 hr 30 min", 45 -> "45 min" */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return [hours && `${hours} hr`, rest && `${rest} min`].filter(Boolean).join(' ') || '0 min'
}
