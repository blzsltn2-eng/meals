import type { Activity, PlannedSport } from '../db/db'
import { sportCredit } from './energy'
import { tr } from './language'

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
  { id: 'walking', name: { en: 'Walking', hu: 'Gyaloglás' }, detail: { en: 'Brisk', hu: 'Tempósan' }, met: 4.3 },
  { id: 'running', name: { en: 'Running', hu: 'Futás' }, detail: { en: 'About 8 km/h', hu: 'Kb. 8 km/h' }, met: 8.3 },
  { id: 'cycling', name: { en: 'Cycling', hu: 'Kerékpározás' }, detail: { en: 'Moderate', hu: 'Közepes tempó' }, met: 6.8 },
  { id: 'swimming', name: { en: 'Swimming', hu: 'Úszás' }, detail: { en: 'Easy laps', hu: 'Lazán, hosszokban' }, met: 5.8 },
  { id: 'strength', name: { en: 'Strength training', hu: 'Súlyzós edzés' }, detail: { en: 'Moderate', hu: 'Közepes tempó' }, met: 3.5 },
  { id: 'yoga', name: { en: 'Yoga', hu: 'Jóga' }, detail: { en: 'Gentle', hu: 'Könnyed' }, met: 2.5 },
  { id: 'hiking', name: { en: 'Hiking', hu: 'Túrázás' }, detail: { en: 'Hills', hu: 'Dombokon' }, met: 6 },
]

/** 60 -> "1 hr", 90 -> "1 hr 30 min", 45 -> "45 min" */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = Math.round(minutes % 60)
  return [hours && `${hours} ${tr('hr', 'óra')}`, (rest > 0 || !hours) && `${rest} ${tr('min', 'perc')}`].filter(Boolean).join(' ')
}
