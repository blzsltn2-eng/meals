import { expect, test } from 'vitest'
import { aiInstructions, mergeIngredients, readRecipe, sameFood, similarFoods } from './recipeText'

const read = (text: string) => {
  const result = readRecipe(text)
  if (!result.ok) throw new Error(result.message)
  return result.value
}
const amounts = (text: string) => read(text).ingredients.map((item) => [item.name, item.grams])

test('reads the format we ask for', () => {
  expect(read(`Recipe: Weeknight ramen
Category: Noodles
Portions: 2
Good for: lunch, dinner
Ingredients:
- Chicken broth: 1000 g
- Ramen noodles, dry: 180 g`)).toEqual({
    kind: 'recipe', name: 'Weeknight ramen', category: 'Noodles', portions: '2', suits: ['lunch', 'dinner'],
    ingredients: [
      { name: 'Chicken broth', grams: '1000', flavourOnly: false },
      { name: 'Ramen noodles, dry', grams: '180', flavourOnly: false },
    ],
  })
})

test('copes with markdown, small talk and cooking steps', () => {
  expect(read(`Sure! Here is a tasty one:

\`\`\`
**Recipe:** Overnight oats
**Portions:** 1 portion
**Good for:** Breakfast

**Ingredients:**

* Oats, rolled: 60 g
* Milk, whole: 200 ml
\`\`\`

Enjoy! Total time: 5 min
Steps:
1. Mix 60 g oats`)).toMatchObject({
    name: 'Overnight oats', portions: '1', suits: ['breakfast'],
    ingredients: [{ name: 'Oats, rolled', grams: '60' }, { name: 'Milk, whole', grams: '200' }],
  })
})

test('reads weights carefully and leaves unclear ones empty', () => {
  expect(amounts(`Recipe: x
Ingredients:
- Dark chocolate, 70–85%: 20 g
- Broth: 1,000 g
- Potato: 1.5 kg
- Yeast: 0,5 g
- Egg: 120 g (about 60 g each)
- 200 g of chicken breast
- Rice 150g
- Onion: 100-120 g
- Parsley: 1 handful
- Salt to taste`)).toEqual([
    ['Dark chocolate, 70–85%', '20'], ['Broth', '1000'], ['Potato', '1500'], ['Yeast', '0.5'], ['Egg', '120'],
    ['chicken breast', '200'], ['Rice', '150'], ['Onion', ''], ['Parsley', ''], ['Salt to taste', ''],
  ])
})

test('reads homemade foods with flavour-only ingredients', () => {
  expect(read('Homemade: Chicken broth\nMakes: 500 ml\nIngredients:\n- Chicken wings: 200 g (flavour only)\n- Salt: 3 g')).toEqual({
    kind: 'homemade', name: 'Chicken broth', makes: '500',
    ingredients: [{ name: 'Chicken wings', grams: '200', flavourOnly: true }, { name: 'Salt', grams: '3', flavourOnly: false }],
  })
})

test('explains what is wrong', () => {
  const problem = (text: string) => { const result = readRecipe(text); return result.ok ? '' : result.message }
  expect(problem('hello')).toMatch(/No recipe found/)
  expect(problem('Recipe: a\nRecipe: b')).toMatch(/one at a time/)
  expect(problem('Recipe: a\nPortions: 2')).toMatch(/No ingredients/)
})

test('matches only the same name by itself, and suggests similar ones', () => {
  const foods = ['Rice, white, cooked', 'Rice, white, dry', 'Egg', 'Tomatoes, canned'].map((name) => ({ name }))
  expect(sameFood('rice white DRY', foods)?.name).toBe('Rice, white, dry')
  expect(sameFood('Rice', foods)).toBeUndefined()
  expect(similarFoods('Eggs', foods).map((food) => food.name)).toEqual(['Egg'])
  expect(similarFoods('Canned tomato', foods)[0]?.name).toBe('Tomatoes, canned')
  expect(similarFoods('Tofu', foods)).toEqual([])
})

test('adds up a food that is listed twice', () => {
  expect(mergeIngredients([{ foodId: 'a', grams: '10' }, { foodId: 'b', grams: '5' }, { foodId: 'a', grams: '2.5' }]))
    .toEqual([{ foodId: 'a', grams: '12.5' }, { foodId: 'b', grams: '5' }])
})

test('the example inside our own instructions can be read', () => {
  const [recipe, homemade] = aiInstructions(['Egg']).split('If I ask for something homemade')
  expect(read(recipe!.split('\n\nRules:')[0]!)).toMatchObject({ portions: '2', ingredients: [{ grams: '200' }] })
  expect(read(homemade!.split('\n\nNames my app')[0]!)).toMatchObject({ kind: 'homemade', makes: '1000', ingredients: [{ flavourOnly: true }] })
})
