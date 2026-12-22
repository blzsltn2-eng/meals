import { expect, test } from 'vitest'
import type { Food, PlannedMeal, Recipe } from '../db/db'
import { contains, homemadePer100g, toBuy } from './homemade'
import { shoppingList } from './shopping'

const food = (id: string, kcal: number | null, homemade: Food['homemade'] = null): Food => ({
  id, name: id, category: '', portionGrams: null, homemade, atHome: false, barcode: null, source: 'own', createdAt: 0,
  per100g: { kcal, protein: 0, carbs: 0, fat: 0, salt: 0 },
})
const broth = { grams: 500, ingredients: [{ foodId: 'wings', grams: 200, flavourOnly: true }, { foodId: 'miso', grams: 20, flavourOnly: false }] }
const foods = new Map([
  food('wings', 200), food('miso', 200), food('noodles', 350), food('broth', 8, broth),
  food('spicy broth', 10, { grams: 1000, ingredients: [{ foodId: 'broth', grams: 1000, flavourOnly: false }, { foodId: 'chili', grams: 5, flavourOnly: false }] }),
  food('chili', null),
].map((item) => [item.id, item]))

test('two ramens: the list has the broth ingredients, never the broth', () => {
  const ramen: Recipe = {
    id: 'ramen', name: 'Ramen', category: '', portions: 1, portionsLeft: 0, suits: ['dinner'], createdAt: 0,
    ingredients: [{ foodId: 'broth', grams: 500 }, { foodId: 'noodles', grams: 100 }],
  }
  const plan = (date: string): PlannedMeal => ({ id: date, date, meal: 'dinner', item: { kind: 'recipe', id: 'ramen' }, amount: 1 })
  const list = shoppingList([plan('2026-12-23'), plan('2026-12-25')], [ramen], foods, '2026-12-21', '2026-12-27', '2026-12-22')
  expect(list.map((line) => [line.name, line.grams])).toEqual([['miso', 40], ['noodles', 200], ['wings', 400]])
})

test('homemade food inside homemade food is worked out too', () => {
  expect(toBuy('spicy broth', 500, foods)).toEqual([
    { foodId: 'wings', grams: 200 }, { foodId: 'miso', grams: 20 }, { foodId: 'chili', grams: 2.5 },
  ])
  expect(contains('spicy broth', 'wings', foods)).toBe(true)
  expect(contains('broth', 'spicy broth', foods)).toBe(false)
})

test('a food that contains itself does not hang the app', () => {
  const loop = new Map([food('a', 1, { grams: 100, ingredients: [{ foodId: 'a', grams: 100, flavourOnly: false }] })].map((item) => [item.id, item]))
  expect(toBuy('a', 50, loop)).toEqual([{ foodId: 'a', grams: 50 }])
})

test('flavour-only ingredients add no calories; unknown stays unknown', () => {
  expect(homemadePer100g(broth, foods).kcal).toEqual({ known: 8, complete: true })
  expect(homemadePer100g(foods.get('spicy broth')!.homemade!, foods).kcal.complete).toBe(false)
})

test('things always at home are never on the list, not even inside a homemade food', () => {
  const kitchen = new Map([...foods, ['miso', { ...foods.get('miso')!, atHome: true }]])
  expect(toBuy('broth', 500, kitchen)).toEqual([{ foodId: 'wings', grams: 200 }])
  // Marking the broth itself means it's in the freezer.
  expect(toBuy('broth', 500, new Map([...foods, ['broth', { ...foods.get('broth')!, atHome: true }]]))).toEqual([])
})
