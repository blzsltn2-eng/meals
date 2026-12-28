import type { Meal, Settings } from '../db/db'
import { plain } from './language'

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

/** Things everyone has, so they start as "always at home". In both languages. */
export const isHousehold = (name: string) =>
  /^((tap|table|sea|white|granulated) )?(water|salt|sugar)(, (tap|table|sea|white|granulated))?$/i.test(name.trim())
  || /^((asztali|tengeri|feher) (so|cukor)|(csap)?viz|so|(kristaly)?cukor)$/.test(plain(name.trim()))
