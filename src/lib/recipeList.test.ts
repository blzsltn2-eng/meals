import { expect, test } from 'vitest'
import { arrangeRecipes } from './recipeList'

const recipes = [
  { name: 'Protein shake', category: 'Snack', createdAt: 1 },
  { name: 'chicken rice', category: 'Meal prep', createdAt: 3 },
  { name: 'Apple pie', category: '', createdAt: 2 },
]
const names = (groups: { items: { name: string }[] }[]) => groups.flatMap((group) => group.items.map((item) => item.name))

test('sorts by name and by newest', () => {
  expect(names(arrangeRecipes(recipes, '', 'name'))).toEqual(['Apple pie', 'chicken rice', 'Protein shake'])
  expect(names(arrangeRecipes(recipes, '', 'newest'))).toEqual(['chicken rice', 'Apple pie', 'Protein shake'])
})

test('groups by free-text category, with a home for recipes without one', () => {
  expect(arrangeRecipes(recipes, '', 'category').map((group) => group.heading)).toEqual(['Meal prep', 'No category', 'Snack'])
})

test('search ignores capitals and can find nothing', () => {
  expect(names(arrangeRecipes(recipes, ' CHICK', 'name'))).toEqual(['chicken rice'])
  expect(arrangeRecipes(recipes, 'zzz', 'name')).toEqual([])
})
