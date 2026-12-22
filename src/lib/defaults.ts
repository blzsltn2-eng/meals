import type { Meal, Settings } from '../db/db'

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  dailyKcal: 2000,
  ownTarget: false,
  saltLimitG: 5,
  sportPercent: 50,
  sex: null,
  birthYear: null,
  heightCm: null,
  activityFactor: 1.2,
  goal: 'maintain',
  goalWeightKg: null,
  weeklyRateKg: 0.5,
  hasStarterFoods: false,
  hasStarterActivities: false,
  lastBackupAt: null,
}

/** For recipes saved before we asked which meals they suit. */
export function guessMeals(category: string): Meal[] {
  if (/breakfast/i.test(category)) return ['breakfast']
  if (/snack/i.test(category)) return ['snacks']
  return ['lunch', 'dinner']
}
