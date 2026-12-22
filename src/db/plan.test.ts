import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { db } from './db'
import { deleteRecipe, saveFood, saveRecipe } from './kitchen'
import { eatPlanned, planMeal, planSport } from './plan'
import { saveSettings } from './settings'
import { saveWorkout } from './sport'
import { getDay } from './today'

const day = '2026-12-22'
beforeEach(() => Promise.all(db.tables.map((table) => table.clear())))

async function planChili() {
  const foodId = await saveFood({ name: 'Beans', category: '', portionGrams: null, homemade: null, atHome: false, per100g: { kcal: 100, protein: 8, carbs: 15, fat: 1, salt: 0.5 } })
  await saveRecipe({ name: 'Chili', category: '', portions: 4, suits: ['lunch'], ingredients: [{ foodId, grams: 1600 }] })
  const { id } = (await db.recipes.toArray())[0]!
  await db.recipes.update(id, { portionsLeft: 4 })
  await planMeal({ date: day, meal: 'lunch', item: { kind: 'recipe', id }, amount: 1.5 })
  return id
}

test('planned food counts only once eaten, and only once', async () => {
  await planChili()
  const before = await getDay(day, day)
  expect(before.eaten.kcal.known).toBe(0)

  const planned = before.planned[0]!
  await Promise.all([eatPlanned(planned), eatPlanned(planned)]) // double tap
  const after = await getDay(day, day)
  expect(after.eaten.kcal.known).toBe(600)
  expect(after.entries).toHaveLength(1)
  expect(after.planned).toEqual([])
  expect((await db.recipes.toArray())[0]!.portionsLeft).toBe(2.5)
})

test('deleting a recipe clears it from the plan', async () => {
  await deleteRecipe(await planChili())
  expect(await db.plannedMeals.count()).toBe(0)
})

test('planned sport adds nothing; the finished workout adds its share', async () => {
  await planSport({ date: day, activityId: 'swimming', name: 'Swimming', minutes: 60 })
  const before = await getDay(day, day)
  expect(before.budget).toBe(before.target)

  const workout = { date: day, activityId: 'swimming', name: 'Swimming', minutes: 60, activeKcal: 430 }
  await saveWorkout(workout, { plannedId: before.plannedSport[0]!.id })
  const after = await getDay(day, day)
  expect(after.budget).toBe(after.target + 215)
  expect(after.weekLeft).toBe(before.weekLeft + 215)
  expect(after.plannedSport).toEqual([])

  await saveSettings({ sportPercent: 100 }) // applies to new workouts only
  expect((await getDay(day, day)).budget).toBe(after.budget)
})
