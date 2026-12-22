/** Calorie target and budget maths. Pure functions only. */

export type Sex = 'female' | 'male'
export type Goal = 'lose' | 'maintain' | 'gain'

export interface Profile {
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  /** Everyday movement WITHOUT workouts, about 1.2 to 1.5. Workouts are credited separately. */
  activityFactor: number
  goal: Goal
  /** Always positive; `goal` gives the direction. */
  weeklyRateKg: number
}

/** General guideline for adults, not medical advice. */
export const MIN_KCAL: Record<Sex, number> = { female: 1200, male: 1500 }

/** Common approximation: 1 kg of body weight is about 7700 kcal. */
const KCAL_PER_KG = 7700

/** Resting energy per day (Mifflin-St Jeor). */
export function restingKcal(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161)
}

export interface TargetResult {
  kcal: number
  maintenanceKcal: number
  /** True when the goal asked for less than the minimum, so the chosen rate won't be reached. */
  raisedToMinimum: boolean
}

export function dailyTarget(p: Profile): TargetResult {
  const maintenance = restingKcal(p) * p.activityFactor
  const direction = p.goal === 'lose' ? -1 : p.goal === 'gain' ? 1 : 0
  const wanted = Math.round(maintenance + (direction * p.weeklyRateKg * KCAL_PER_KG) / 7)
  const minimum = MIN_KCAL[p.sex]
  return {
    kcal: Math.max(wanted, minimum),
    maintenanceKcal: Math.round(maintenance),
    raisedToMinimum: wanted < minimum,
  }
}

/** Rule of thumb: warn above 1% of body weight per week when losing, 0.5% when gaining. */
export function isRateTooFast(p: Pick<Profile, 'goal' | 'weeklyRateKg' | 'weightKg'>): boolean {
  if (p.goal === 'maintain') return false
  return p.weeklyRateKg > p.weightKg * (p.goal === 'lose' ? 0.01 : 0.005)
}

/** Part of the watch's ACTIVE calories that is added to the budget. */
export function sportCredit(activeKcal: number, percent: number): number {
  return Math.round((activeKcal * percent) / 100)
}

export interface WeekBudget {
  budget: number
  /** Negative when over budget. */
  left: number
}

/**
 * `credits` are finished workouts only; planned sport must not be passed in.
 * `days` leaves out past days without any log: a day you forgot to log would
 * otherwise look like a day of fasting and hand its calories to the rest of the week.
 */
export function weekBudget(dailyKcal: number, eatenKcal: number, credits: number[], days = 7): WeekBudget {
  const budget = dailyKcal * days + credits.reduce((sum, credit) => sum + credit, 0)
  return { budget, left: budget - eatenKcal }
}

export interface MacroTargets {
  protein: number
  carbs: number
  fat: number
}

/** A balanced starting split: 25% protein, 45% carbs, 30% fat, rounded to 5 g. */
export function macroTargets(dailyKcal: number): MacroTargets {
  const grams = (share: number, kcalPerGram: number) => Math.round((dailyKcal * share) / kcalPerGram / 5) * 5
  return { protein: grams(0.25, 4), carbs: grams(0.45, 4), fat: grams(0.3, 9) }
}

export type DayStatus = 'ok' | 'over' | 'today' | 'future' | 'not-logged'

/** Colour of a day in the weekly chart. Going over shows immediately, even today. */
export function dayStatus(day: string, today: string, eatenKcal: number, dailyKcal: number): DayStatus {
  if (day > today) return 'future'
  if (eatenKcal > dailyKcal) return 'over'
  if (day === today) return 'today'
  return eatenKcal === 0 ? 'not-logged' : 'ok'
}
