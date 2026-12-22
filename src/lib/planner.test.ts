import { describe, expect, test } from 'vitest'
import type { Food, PlannedMeal, Recipe } from '../db/db'
import { DEFAULT_SETTINGS } from './defaults'
import { planWeek, type Candidate, type PlanDay } from './planner'
import { formatWeight, shoppingList } from './shopping'
import { estimatePerHour, formatMinutes } from './sport'
import { currentTarget } from './target'

const main = (id: string, kcal: number, salt = 1.2, left = 0): Candidate => ({ id, kcal, salt, left, portions: 4, suits: ['lunch', 'dinner'] })
const candidates: Candidate[] = [
  { id: 'oats', kcal: 400, salt: 0.3, left: 0, portions: 1, suits: ['breakfast'] },
  { id: 'eggs', kcal: 350, salt: 0.9, left: 0, portions: 1, suits: ['breakfast'] },
  { id: 'shake', kcal: 180, salt: 0.2, left: 0, portions: 1, suits: ['snacks'] },
  main('chili', 600), main('rice', 700), main('soup', 450), main('salmon', 650), main('ham pizza', 800, 4.5),
]
const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]))
const days: PlanDay[] = Array.from({ length: 7 }, (_, index) => ({ target: index === 5 ? 2200 : 1900, kept: [] }))
const input = { candidates, days, saltLimit: 5 }

describe('weekly planner', () => {
  // Several seeds, so a lucky draw can't hide a problem.
  test.each([1, 2, 3, 4, 5])('meets calories, salt and variety (seed %i)', (seed) => {
    const week = planWeek({ ...input, seed })
    week.forEach((slots, index) => {
      const sum = (key: 'kcal' | 'salt') => slots.reduce((total, slot) => total + byId.get(slot.recipeId)![key] * slot.amount, 0)
      expect(Math.abs(sum('kcal') / days[index]!.target - 1)).toBeLessThan(0.12)
      expect(sum('salt')).toBeLessThanOrEqual(5)
      expect(new Set(slots.map((slot) => slot.recipeId)).size).toBe(slots.length)
      expect(slots.every((slot) => byId.get(slot.recipeId)!.suits.includes(slot.meal))).toBe(true)
    })
    expect(new Set(week.flat().map((slot) => slot.recipeId)).size).toBeGreaterThanOrEqual(5)
  })

  test('uses up cooked portions, early in the week', () => {
    const withLeft = candidates.map((candidate) => (candidate.id === 'soup' ? { ...candidate, left: 3 } : candidate))
    const week = planWeek({ ...input, candidates: withLeft, seed: 7 })
    const portions = week.flat().filter((slot) => slot.recipeId === 'soup').reduce((sum, slot) => sum + slot.amount, 0)
    expect(portions).toBeGreaterThanOrEqual(3)
    expect(week.findIndex((slots) => slots.some((slot) => slot.recipeId === 'soup'))).toBeLessThanOrEqual(1)
  })

  test('shuffle keeps locked days; swap changes only its own day', () => {
    const first = planWeek({ ...input, seed: 1 })
    const shuffled = planWeek({ ...input, seed: 2, fixed: first.map((slots, index) => (index < 2 ? slots : undefined)) })
    expect(shuffled.slice(0, 2)).toEqual(first.slice(0, 2))
    expect(shuffled).not.toEqual(first)

    const swapped = planWeek({
      ...input, seed: 3, avoid: { day: 4, slots: first[4]! }, fixed: first.map((slots, index) => (index === 4 ? undefined : slots)),
    })
    expect(swapped.filter((_, index) => index !== 4)).toEqual(first.filter((_, index) => index !== 4))
    const mains = (slots: typeof first[number]) => slots.filter((slot) => slot.meal === 'lunch').map((slot) => slot.recipeId)
    expect(mains(swapped[4]!)).not.toEqual(mains(first[4]!))
  })

  test.each([1, 2, 3])('plans only the chosen meals and leaves room for the others (seed %i)', (seed) => {
    const week = planWeek({ ...input, meals: ['lunch', 'dinner'], seed })
    expect(new Set(week.flat().map((slot) => slot.meal))).toEqual(new Set(['lunch', 'dinner']))
    week.forEach((slots, index) => {
      const kcal = slots.reduce((total, slot) => total + byId.get(slot.recipeId)!.kcal * slot.amount, 0)
      expect(Math.abs(kcal / (days[index]!.target * 0.65) - 1)).toBeLessThan(0.15)
    })
    expect(planWeek({ ...input, meals: [], seed })).toEqual(days.map(() => []))
  })

  test('leaves meals planned by hand alone and copes with no recipes', () => {
    const withLunch = days.map((day, index) =>
      index === 0 ? { ...day, kept: [{ meal: 'lunch' as const, recipeId: null, amount: 1, kcal: 1000, salt: 1 }] } : day)
    const monday = planWeek({ ...input, days: withLunch, seed: 1 })[0]!
    expect(monday.some((slot) => slot.meal === 'lunch')).toBe(false)
    expect(planWeek({ ...input, candidates: [], seed: 1 })).toEqual(days.map(() => []))
  })
})

test('shopping: uses cooked portions first, then buys whole rounds', () => {
  const food = (id: string, category: string): Food => ({
    id, name: id, category, portionGrams: null, homemade: null, atHome: false, barcode: null, source: 'own', createdAt: 0, per100g: { kcal: 100, protein: 0, carbs: 0, fat: 0, salt: 0 },
  })
  const foods = new Map([food('beans', 'Tins'), food('apple', 'Fruit')].map((item) => [item.id, item]))
  const chili: Recipe = {
    id: 'chili', name: 'Chili', category: '', portions: 4, portionsLeft: 3, suits: ['lunch'], createdAt: 0, ingredients: [{ foodId: 'beans', grams: 800 }],
  }
  const plan = (date: string, kind: 'food' | 'recipe', id: string, amount: number): PlannedMeal => ({ id: date + id, date, meal: 'lunch', item: { kind, id }, amount })
  const planned = [
    plan('2026-12-21', 'recipe', 'chili', 9), // yesterday: ignored
    plan('2026-12-23', 'recipe', 'chili', 2), // uses 2 of the 3 cooked portions
    plan('2026-12-28', 'recipe', 'chili', 1.5), plan('2026-12-29', 'recipe', 'chili', 1), plan('2026-12-30', 'food', 'apple', 180),
  ]
  const list = (from: string, to: string) => shoppingList(planned, [chili], foods, from, to, '2026-12-22').map((line) => [line.name, line.grams])
  expect(list('2026-12-21', '2026-12-27')).toEqual([])
  expect(list('2026-12-28', '2027-01-03')).toEqual([['apple', 180], ['beans', 800]])
  expect([formatWeight(350), formatWeight(1250), formatWeight(0.4)]).toEqual(['350 g', '1.25 kg', '1 g'])
})

test('one target: calculated, your own, or the fallback, never below the minimum', () => {
  const profile = { ...DEFAULT_SETTINGS, sex: 'male' as const, birthYear: 1991, heightCm: 180, goal: 'lose' as const, goalWeightKg: 80 }
  // The mockup's example: 35, male, 180 cm, 85 kg, 0.5 kg per week.
  expect(currentTarget(profile, 85, 2026)).toMatchObject({ kcal: 1616, source: 'calculated', maintenanceKcal: 2166 })
  expect(currentTarget(profile, 80, 2026)).toMatchObject({ kcal: 2106, goalReached: true })
  expect(currentTarget({ ...profile, ownTarget: true, dailyKcal: 1300 }, 85, 2026)).toMatchObject({ kcal: 1500, source: 'own' })
  expect(currentTarget(profile, null, 2026)).toMatchObject({ kcal: 2000, source: 'no-profile' })
})

test('sport estimates leave out resting energy', () => {
  expect(estimatePerHour({ met: 5.8, kcalPerHour: null }, 85)).toBe(410)
  expect(estimatePerHour({ met: 5.8, kcalPerHour: 300 }, 85)).toBe(300)
  expect(estimatePerHour({ met: null, kcalPerHour: null }, 85)).toBeNull()
  expect([formatMinutes(60), formatMinutes(90), formatMinutes(45)]).toEqual(['1 hr', '1 hr 30 min', '45 min'])
})
