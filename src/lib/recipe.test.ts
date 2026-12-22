import { expect, test } from 'vitest'
import { checkFood, checkRecipe, type FoodDraft } from './forms'
import { addTotals, sameTotals } from './nutrition'
import { portionIngredients, recipePortion } from './recipe'

const foods = new Map([
  ['rice', { per100g: { kcal: 350, protein: 7, carbs: 78, fat: 1, salt: 0 } }],
  ['sauce', { per100g: { kcal: 100, protein: 2, carbs: 10, fat: 5, salt: null } }],
])

test('one portion is the whole pot divided by the portions', () => {
  const portion = recipePortion({ portions: 4, ingredients: [{ foodId: 'rice', grams: 400 }] }, foods)
  expect(portion.kcal).toEqual({ known: 350, complete: true })
})

test('unknown salt and missing foods stay visible', () => {
  const withSauce = recipePortion({ portions: 2, ingredients: [{ foodId: 'rice', grams: 200 }, { foodId: 'sauce', grams: 100 }] }, foods)
  expect(withSauce.kcal).toEqual({ known: 400, complete: true })
  expect(withSauce.salt.complete).toBe(false)
  expect(recipePortion({ portions: 1, ingredients: [{ foodId: 'gone', grams: 100 }] }, foods).kcal.complete).toBe(false)
})

test('the ingredients of a portion add up to the portion', () => {
  const recipe = { portions: 4, ingredients: [{ foodId: 'rice', grams: 300 }, { foodId: 'sauce', grams: 100 }, { foodId: 'gone', grams: 8 }] }
  const named = new Map([...foods].map(([id, food]) => [id, { ...food, name: id }]))
  const rows = portionIngredients(recipe, named)
  expect(rows.map(({ name, grams }) => [name, grams])).toEqual([['rice', 75], ['sauce', 25], ['Deleted food', 2]])
  expect(rows[0]!.totals.kcal.known).toBe(262.5)
  const sum = addTotals(rows.map((row) => row.totals))
  expect(sameTotals(sum, recipePortion(recipe, foods))).toBe(true)
  expect(sameTotals(sum, { ...sum, kcal: { known: 400, complete: false } })).toBe(false)
})

const draft: FoodDraft = { name: ' Oats ', category: '', kcal: '380', protein: '13,5', carbs: '60', fat: '7', salt: '', portionGrams: '', homemade: null, atHome: false }

test('an empty field is saved as unknown and a typed 0 as zero', () => {
  const food = checkFood({ ...draft, fat: '0' })
  expect(food).toEqual({
    ok: true,
    value: { name: 'Oats', category: '', portionGrams: null, homemade: null, atHome: false, per100g: { kcal: 380, protein: 13.5, carbs: 60, fat: 0, salt: null } },
  })
})

test('catches likely typing mistakes in a food', () => {
  const errorsFor = (changes: Partial<FoodDraft>) => {
    const result = checkFood({ ...draft, ...changes })
    return result.ok ? [] : Object.keys(result.errors)
  }
  expect(errorsFor({ name: ' ' })).toEqual(['name'])
  expect(errorsFor({ kcal: '' })).toEqual(['kcal'])
  expect(errorsFor({ kcal: '1590' })).toEqual(['kcal']) // kJ
  expect(errorsFor({ carbs: '90' })).toEqual(['fat']) // sum over 100 g
  expect(errorsFor({ salt: 'abc' })).toEqual(['salt'])
  expect(errorsFor({ portionGrams: '0' })).toEqual(['portionGrams'])
})

test('checks a recipe', () => {
  const good = { name: 'Rice', category: '', portions: '4', suits: ['lunch' as const], ingredients: [{ foodId: 'rice', grams: '400' }] }
  expect(checkRecipe(good).ok).toBe(true)
  expect(checkRecipe({ ...good, portions: '0' })).toEqual({ ok: false, errors: { portions: 'Enter 1 to 100.' } })
  expect(checkRecipe({ ...good, ingredients: [] }).ok).toBe(false)
  expect(checkRecipe({ ...good, ingredients: [{ foodId: 'rice', grams: '' }] })).toEqual({ ok: false, errors: { rice: 'Enter the grams.' } })
})
