import 'fake-indexeddb/auto'
import { beforeAll, expect, test, vi } from 'vitest'

// The language is fixed when the files load, so they are imported after choosing it.
const load = async () => ({
  ...(await import('./db/db')), ...(await import('./db/starterFoods')), ...(await import('./db/sport')), ...(await import('./db/translate')),
  ...(await import('./lib/dates')), ...(await import('./lib/defaults')), ...(await import('./lib/format')), ...(await import('./lib/loggable')),
  ...(await import('./lib/nutrition')), ...(await import('./lib/recipeList')), ...(await import('./lib/recipeText')), ...(await import('./lib/recipeCheck')), ...(await import('./lib/foodNames')),
})
let app: Awaited<ReturnType<typeof load>>
beforeAll(async () => {
  vi.stubGlobal('document', {})
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  app = await load()
})

test('writes dates, numbers and amounts the Hungarian way', () => {
  expect(app.dayName('2026-12-24', '2026-12-22')).toBe('Csütörtök')
  expect(app.longDate('2026-12-22', '2026-12-22')).toBe('Kedd, dec. 22.')
  expect(app.formatNumber(1.5)).toBe('1,5')
  expect(app.formatSaltOfLimit({ known: 3.21, complete: false }, 5.5)).toBe('só legalább 3,2 / 5,5 g')
  expect(app.amountLabel('recipe', 1.5)).toBe('1,5 adag')
  expect(['1,5 adag', '1.5 portions', '1200 g'].map(app.amountFromLabel)).toEqual([1.5, 1.5, 1200])
})

test('finds foods without accents', () => {
  const foods = [{ name: 'Őszibarack', category: '', createdAt: 0 }, { name: 'Alma', category: '', createdAt: 0 }]
  expect(app.arrangeRecipes(foods, 'oszi', 'name')[0]?.items[0]?.name).toBe('Őszibarack')
})

test('knows what is always at home', () => {
  expect(['Só', 'csapvíz', 'Kristálycukor', 'Tengeri só', 'Salt'].every(app.isHousehold)).toBe(true)
  expect(['Sós mandula', 'Sonka', 'Ásványvíz', 'Vaníliás cukor'].some(app.isHousehold)).toBe(false)
})

const RECEPT = `Persze! Íme:

**Recept:** Lecsós csirke
**Kategória:** Egytálétel
**Adagok:** 4
**Mire jó:** ebéd, vacsora

**Hozzávalók:**
- Csirkemell, nyers: 60 dkg | 100 g-ban: kcal 113, fehérje 22,5, szénhidrát 0, zsír 1,9, só 0,1
- Tejszín: 2 dl | 100 g-ban: kcal 200, fehérje 2, szénhidrát 4, zsír 20, só ?
- Só: 5 g | 100 g-ban: kcal 0, fehérje 0, szénhidrát 0, zsír 0, só 100

Jó étvágyat!`

test('reads a Hungarian recipe', () => {
  const result = app.readRecipe(RECEPT)
  expect(result).toMatchObject({ ok: true, value: {
    kind: 'recipe', name: 'Lecsós csirke', category: 'Egytálétel', portions: '4', suits: ['lunch', 'dinner'],
    ingredients: [
      { name: 'Csirkemell, nyers', grams: '600', nutrients: { kcal: '113', protein: '22.5', carbs: '0', fat: '1.9', salt: '0.1' } },
      { name: 'Tejszín', grams: '200', nutrients: { fat: '20', salt: '' } },
      { name: 'Só', grams: '5', nutrients: { salt: '100' } },
    ],
  } })
})

test('reads its own example, homemade foods and English replies', () => {
  const [, recipe] = /:\n\n(Recept:[^]*?)\n\nSzabályok/.exec(app.aiInstructions(['Tojás']))!
  expect(app.readRecipe(recipe!)).toMatchObject({ ok: true, value: { portions: '2', ingredients: [{ name: 'Hozzávaló neve', grams: '200', nutrients: { salt: '0.1' } }] } })
  expect(app.readRecipe('Házi: Húsleves\nMennyiség: 2 l\nHozzávalók:\n- Marhacsont: 1 kg (csak ízesít) | 100 g-ban: kcal 150, fehérje 10')).toMatchObject({
    ok: true, value: { kind: 'homemade', name: 'Húsleves', makes: '2000', ingredients: [{ name: 'Marhacsont', grams: '1000', flavourOnly: true, nutrients: { protein: '10' } }] },
  })
  expect(app.readRecipe('Recipe: Soup\nGood for: lunch\nIngredients:\n- Leek: 200 g')).toMatchObject({ ok: true, value: { name: 'Soup', suits: ['lunch'] } })
})

test('adds the starter lists in Hungarian, each name once', async () => {
  await app.addStarterFoods()
  await app.addStarterActivities()
  const foods = await app.db.foods.toArray()
  expect(new Set(foods.map((food) => food.name)).size).toBe(foods.length)
  expect(await app.db.foods.get('usda-748967')).toMatchObject({ name: 'Tojás', category: 'Tojás és tejtermék', source: 'usda' })
  expect(foods.some((food) => 'nameHu' in food)).toBe(false)
  expect(foods.filter((food) => food.atHome).map((food) => food.name).sort()).toEqual(['Cukor', 'Só'])
  expect(await app.db.activities.get('running')).toMatchObject({ name: 'Futás', detail: 'Kb. 8 km/h' })
})

test('translates saved English names, but nothing you typed yourself', async () => {
  const amount = { known: 1, complete: true }
  const totals = { kcal: amount, protein: amount, carbs: amount, fat: amount, salt: amount }
  const own = { ...(await app.db.foods.get('usda-748967'))!, id: 'own', name: 'Egg', category: 'Fruit', source: 'own' as const }
  await app.db.foods.bulkPut([own, { ...own, id: 'usda-1750341', name: 'Apple', source: 'usda' }, { ...own, id: 'usda-1105314', name: 'My banana', category: 'Mine' }])
  await app.db.logEntries.add({
    id: 'e', date: '2026-12-20', meal: 'lunch', item: { kind: 'food', id: 'usda-1750341' }, name: 'Apple', amountLabel: '180 g', totals, fromPrep: 0, createdAt: 1,
  })
  await app.db.workouts.add({ id: 'w', date: '2026-12-20', activityId: 'running', name: 'Running', minutes: 30, activeKcal: 300, percent: 50, createdAt: 1 })
  await app.translateSaved()
  expect(await app.db.foods.get('own')).toMatchObject({ name: 'Egg', category: 'Gyümölcs' })
  expect(await app.db.foods.get('usda-1750341')).toMatchObject({ name: 'Alma', category: 'Gyümölcs' })
  expect(await app.db.foods.get('usda-1105314')).toMatchObject({ name: 'My banana', category: 'Mine' })
  expect(await app.db.logEntries.get('e')).toMatchObject({ name: 'Alma', totals, amountLabel: '180 g' })
  expect(await app.db.workouts.get('w')).toMatchObject({ name: 'Futás', activeKcal: 300 })
})

test('writes recipes for an AI to check, in the format the app reads back', async () => {
  const foods = new Map((await app.db.foods.toArray()).map((food) => [food.id, food]))
  const recipe = {
    id: 'r', name: 'Csirkés rizs', category: 'Egytálétel', portions: 4, portionsLeft: 0, suits: ['lunch' as const, 'snacks' as const], createdAt: 1,
    ingredients: [{ foodId: 'usda-2646170', grams: 600 }, { foodId: 'usda-747997', grams: 12.5 }, { foodId: 'gone', grams: 10 }],
  }
  const text = app.recipeAsText(recipe, foods)
  expect(text).toContain('Egy adag: 156 g, legalább ')
  expect(text).toContain('- Tojásfehérje: 12,5 g | 100 g-ban: kcal 55, fehérje 10,7, szénhidrát 2,4, zsír 0, só ?')
  expect(app.readRecipe(text)).toMatchObject({ ok: true, value: {
    name: 'Csirkés rizs', category: 'Egytálétel', portions: '4', suits: ['lunch', 'snacks'],
    ingredients: [{ name: 'Csirkemell, nyers', grams: '600' }, { name: 'Tojásfehérje', grams: '12.5', nutrients: { kcal: '55', protein: '10.7', salt: '' } }, { grams: '10', nutrients: null }],
  } })
  const all = app.recipesToCheck([recipe, { ...recipe, name: 'Alma' }], foods)
  expect(all.indexOf('Recept: Alma')).toBeLessThan(all.indexOf('Recept: Csirkés rizs'))
})

test('a pasted correction finds its recipe and shows what changes', async () => {
  const foods = new Map((await app.db.foods.toArray()).map((food) => [food.id, food]))
  const recipe = {
    id: '3f2a9c1e-0000-4000-8000-000000000000', name: 'Csirkés rizs', category: 'Egytálétel', portions: 2, portionsLeft: 1, suits: ['lunch' as const], createdAt: 1,
    ingredients: [{ foodId: 'usda-2646170', grams: 600 }, { foodId: 'usda-2512381', grams: 320 }],
  }
  const same = app.readRecipe(app.recipeAsText(recipe, foods))
  if (!same.ok || same.value.kind !== 'recipe') throw new Error('not read')
  expect(app.recipeToCorrect(same.value, [recipe])).toBe(recipe)
  expect(app.recipeToCorrect(same.value, [])).toBeUndefined()
  // Copied back unchanged, nothing differs, also not through rounding.
  expect(app.foodChanges(same.value.ingredients, [...foods.values()])).toEqual([])

  const text = app.readRecipe(`Recept: Csirkés rizs
Azonosító: 3F2A9C1E
Adagok: 4
Hozzávalók:
- Csirkemell, nyers: 500 g | 100 g-ban: kcal 120, fehérje 22,5, szénhidrát 0, zsír 1,9, só ?
- Olívaolaj: 20 g | 100 g-ban: kcal 9000, fehérje 0, szénhidrát 0, zsír 100, só 0`)
  if (!text.ok || text.value.kind !== 'recipe') throw new Error('not read')
  expect(app.recipeToCorrect(text.value, [recipe])).toBe(recipe)
  const draft = app.correctedDraft(recipe, {
    ...text.value, ingredients: [{ foodId: 'usda-2646170', grams: '500' }, { foodId: 'usda-171413', grams: '20' }],
  })
  expect(draft).toMatchObject({ category: 'Egytálétel', portions: '4', suits: ['lunch'] })
  expect(app.recipeChanges(recipe, draft, (id) => foods.get(id)!.name)).toEqual([
    { label: 'Adagok', before: '2', after: '4' },
    { label: 'Csirkemell, nyers', before: '600 g', after: '500 g' },
    { label: 'Fehér rizs, száraz', before: '320 g', after: '–' },
    { label: 'Olívaolaj', before: '–', after: '20 g' },
  ])
  // Impossible calories for the oil are ignored, and an unknown salt value doesn't wipe ours.
  const [change, ...others] = app.foodChanges(text.value.ingredients, [...foods.values()])
  expect(others).toEqual([])
  expect(change).toMatchObject({ food: { name: 'Csirkemell, nyers' }, changes: [{ label: 'kcal', before: '112', after: '120' }] })
  expect(change!.per100g.salt).toBe(foods.get('usda-2646170')!.per100g.salt)
})

test('translates the names of foods that did not come with the app', async () => {
  const base = (await app.db.foods.get('usda-2646170'))!
  const own = (id: string, name: string) => ({ ...base, id, name, source: 'ai' as const })
  await app.db.foods.bulkAdd([own('t', 'Turmeric'), own('m', '7 Up'), own('o', 'Olive oil, extra'), own('h', 'Házi húsleves'), own('c', 'Coconut milk')])
  const totals = { kcal: { known: 1, complete: true } } as never
  const entry = { date: '2026-12-20', meal: 'lunch' as const, amountLabel: '5 g', totals, fromPrep: 0, createdAt: 1 }
  await app.db.logEntries.bulkAdd([
    { ...entry, id: 'n1', item: { kind: 'food', id: 't' }, name: 'Turmeric' },
    { ...entry, id: 'n2', item: { kind: 'recipe', id: 't' }, name: 'Turmeric' },
  ])
  const all = await app.db.foods.toArray()
  const list = await app.untranslatedFoods(all)
  const names = list.map((food) => food.name)
  expect(names).toEqual(expect.arrayContaining(['Turmeric', '7 Up', 'Házi húsleves', 'My banana']))
  expect(names).not.toContain('Csirkemell, nyers')
  expect(app.namesToTranslate(list)).toContain('\nTurmeric =\n')

  const found = app.readNames(`Íme a lista:

**turmeric** = Kurkuma
2. Coconut milk → Kókusztej
- Olive oil, extra = Olívaolaj
7 Up = 7 Up
Házi húsleves =
Unknown = Ismeretlen
Csirkemell, nyers = Valami`, list, all)
  expect(found).toEqual([
    { id: 't', before: 'Turmeric', after: 'Kurkuma', taken: false },
    { id: 'c', before: 'Coconut milk', after: 'Kókusztej', taken: false },
    { id: 'o', before: 'Olive oil, extra', after: 'Olívaolaj', taken: true },
  ])
  expect(await app.renameFoods(found.slice(0, 2))).toBe(2)
  expect(await app.db.foods.get('t')).toEqual({ ...own('t', 'Kurkuma') })
  expect((await app.db.foods.get('o'))?.name).toBe('Olive oil, extra')
  expect((await app.db.logEntries.get('n1'))).toMatchObject({ name: 'Kurkuma', totals })
  expect((await app.db.logEntries.get('n2'))?.name).toBe('Turmeric')
})
