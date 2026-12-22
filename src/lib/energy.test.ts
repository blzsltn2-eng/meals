import { expect, test } from 'vitest'
import { dailyTarget, dayStatus, isRateTooFast, macroTargets, restingKcal, sportCredit, weekBudget, type Profile } from './energy'

const man: Profile = {
  sex: 'male', age: 30, heightCm: 180, weightKg: 80, activityFactor: 1.2, goal: 'maintain', weeklyRateKg: 0.5,
}

test('Mifflin-St Jeor resting energy', () => {
  // 10*80 + 6.25*180 - 5*30 + 5
  expect(restingKcal(man)).toBe(1780)
  // 10*60 + 6.25*165 - 5*30 - 161
  expect(restingKcal({ sex: 'female', age: 30, heightCm: 165, weightKg: 60 })).toBe(1320.25)
})

test('goal and weekly rate move the target', () => {
  expect(dailyTarget(man).kcal).toBe(2136)
  expect(dailyTarget({ ...man, goal: 'lose' }).kcal).toBe(1586) // 0.5 kg/week = 550 kcal/day
  expect(dailyTarget({ ...man, goal: 'gain' }).kcal).toBe(2686)
})

test('never goes below the minimum, and says so', () => {
  const result = dailyTarget({ ...man, goal: 'lose', weeklyRateKg: 1 })
  expect(result).toEqual({ kcal: 1500, maintenanceKcal: 2136, raisedToMinimum: true })
})

test('flags overly fast rates', () => {
  expect(isRateTooFast({ goal: 'lose', weeklyRateKg: 0.8, weightKg: 80 })).toBe(false)
  expect(isRateTooFast({ goal: 'lose', weeklyRateKg: 1, weightKg: 80 })).toBe(true)
  expect(isRateTooFast({ goal: 'gain', weeklyRateKg: 0.5, weightKg: 80 })).toBe(true)
  expect(isRateTooFast({ goal: 'maintain', weeklyRateKg: 2, weightKg: 80 })).toBe(false)
})

test('only the chosen share of a workout reaches the weekly budget', () => {
  const credit = sportCredit(400, 50)
  expect(credit).toBe(200)
  expect(weekBudget(2000, 9000, [credit])).toEqual({ budget: 14200, left: 5200 })
  expect(weekBudget(2000, 15000, []).left).toBe(-1000)
  expect(weekBudget(2000, 3000, [], 6).left).toBe(9000)
})

test('macro targets add up to roughly the calorie target', () => {
  const { protein, carbs, fat } = macroTargets(2200)
  expect({ protein, carbs, fat }).toEqual({ protein: 140, carbs: 250, fat: 75 })
  expect(Math.abs(protein * 4 + carbs * 4 + fat * 9 - 2200)).toBeLessThan(60)
})

test('weekly chart colours', () => {
  const today = '2026-12-22'
  expect(dayStatus('2026-12-21', today, 1900, 2000)).toBe('ok')
  expect(dayStatus('2026-12-21', today, 2100, 2000)).toBe('over')
  expect(dayStatus('2026-12-21', today, 0, 2000)).toBe('not-logged')
  expect(dayStatus(today, today, 0, 2000)).toBe('today')
  expect(dayStatus(today, today, 900, 2000)).toBe('today')
  expect(dayStatus(today, today, 2001, 2000)).toBe('over')
  expect(dayStatus('2026-12-23', today, 0, 2000)).toBe('future')
})
