import type { Settings } from '../db/db'
import { dailyTarget, MIN_KCAL, type Goal, type Profile } from './energy'

export interface Target {
  /** THE daily calorie target. Every screen uses this one number. */
  kcal: number
  source: 'calculated' | 'own' | 'no-profile'
  maintenanceKcal: number | null
  raisedToMinimum: boolean
  goalReached: boolean
}

/** The lowest target we accept, also when typed in by hand. */
export const minimumKcal = (settings: Pick<Settings, 'sex'>) => (settings.sex ? MIN_KCAL[settings.sex] : 1200)

export function profileFrom(settings: Settings, weightKg: number | null, year: number): (Profile & { goalReached: boolean }) | null {
  const { sex, birthYear, heightCm, goalWeightKg } = settings
  if (!sex || !birthYear || !heightCm || !weightKg) return null
  const goalReached =
    goalWeightKg !== null &&
    ((settings.goal === 'lose' && weightKg <= goalWeightKg) || (settings.goal === 'gain' && weightKg >= goalWeightKg))
  // Once you're there, the target switches to keeping your weight.
  const goal: Goal = goalReached ? 'maintain' : settings.goal
  return {
    sex, heightCm, weightKg, goal, goalReached, age: year - birthYear,
    activityFactor: settings.activityFactor, weeklyRateKg: settings.weeklyRateKg,
  }
}

export function currentTarget(settings: Settings, weightKg: number | null, year: number): Target {
  const profile = profileFrom(settings, weightKg, year)
  const own = Math.max(settings.dailyKcal, minimumKcal(settings))
  if (!profile) {
    return { kcal: own, source: 'no-profile', maintenanceKcal: null, raisedToMinimum: false, goalReached: false }
  }
  const { kcal, maintenanceKcal, raisedToMinimum } = dailyTarget(profile)
  return settings.ownTarget
    ? { kcal: own, source: 'own', maintenanceKcal, raisedToMinimum: false, goalReached: profile.goalReached }
    : { kcal, source: 'calculated', maintenanceKcal, raisedToMinimum, goalReached: profile.goalReached }
}

/** Body mass index; below 18.5 counts as underweight for adults. */
export const bmi = (kg: number, heightCm: number) => kg / (heightCm / 100) ** 2
