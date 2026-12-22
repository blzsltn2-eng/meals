import type { Meal } from '../db/db'

/**
 * Recipes as plain text, so any AI chat can write one. The app gives the AI a fixed
 * format, then reads the reply forgivingly: AIs add bold text, bullets and small talk.
 */

export interface TextIngredient {
  name: string
  /** As form text; empty when no weight could be read, so the form asks for it. */
  grams: string
  flavourOnly: boolean
}

interface Block {
  name: string
  ingredients: TextIngredient[]
}
export type RecipeText =
  | (Block & { kind: 'recipe'; category: string; portions: string; suits: Meal[] })
  | (Block & { kind: 'homemade'; makes: string })

export type ReadRecipe = { ok: true; value: RecipeText } | { ok: false; message: string }

export function aiInstructions(foodNames: string[]): string {
  return `Write a recipe that I can paste into my meal planning app. If I haven't said what I want to eat, ask me first.

Reply with only this format, in plain text:

Recipe: Name of the dish
Category: One or two words
Portions: 2
Good for: lunch, dinner
Ingredients:
- Ingredient name: 200 g

Rules:
- "Portions" is a whole number. The weights are for the whole recipe, not for one portion.
- "Good for" is one or more of: breakfast, lunch, dinner, snacks.
- Give every weight in grams, also for liquids, eggs, oil and spices. Never write pieces, cups or spoons.
- Use raw weights, unless the name on the list says cooked.
- One ingredient per line, without notes.
- Choose whatever ingredients make the best recipe. The list below is not a limit, unless I say so.
- If an ingredient is on the list, copy its name exactly. Otherwise use a short, plain name.
- Don't write calories; my app works those out.

If I ask for something homemade that I use inside other recipes, like a broth or a sauce, use this format instead. Add "(flavour only)" to anything that is cooked along and then taken out:

Homemade: Name
Makes: 1000 g
Ingredients:
- Ingredient name: 400 g (flavour only)

Names my app already knows:
${foodNames.map((name) => `- ${name}`).join('\n')}
`
}

const MEAL_WORDS: [RegExp, Meal][] = [[/breakfast/i, 'breakfast'], [/lunch/i, 'lunch'], [/dinner/i, 'dinner'], [/snack/i, 'snacks']]
const BULLET = /^(?:[-*•–]|\d+[.)])\s+/
const AMOUNT = /(\d[\d.,]*)\s*(kg|g|grams?|ml|l|lit(?:er|re)s?)\b/i

/** "1,000 g" and "1.000 g" are a thousand, "1.5 kg" and "0,125 g" are decimals. Returns grams as text. */
function readGrams(text: string): string {
  const match = AMOUNT.exec(text)
  // "100-120 g" has no single answer, so leave it to the person.
  if (!match || /\d\s*[-–]\s*$/.test(text.slice(0, match.index))) return ''
  const large = /^(kg|l)/i.test(match[2]!)
  const typed = match[1]!
  const number = !large && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(typed) ? typed.replace(/[.,]/g, '') : typed.replace(',', '.')
  const value = Number(number) * (large ? 1000 : 1)
  return Number.isFinite(value) && value > 0 ? String(Number(value.toFixed(2))) : ''
}

function readIngredient(line: string): TextIngredient | null {
  const flavourOnly = /flavou?r[- ]only/i.test(line)
  const text = line.replace(BULLET, '').replace(/[([]?\s*flavou?r[- ]only\s*[)\]]?/i, '').trim()
  // "Name: 200 g" as we asked, or else "200 g name" and "Name 200 g".
  const colon = text.lastIndexOf(':')
  const amount = AMOUNT.exec(text)
  let name = text
  if (colon > 0) name = text.slice(0, colon)
  else if (amount) name = amount.index === 0 ? text.slice(amount[0].length).replace(/^\s*of\s+/i, '') : text.slice(0, amount.index)
  name = name.replace(/[\s:,(–-]+$/, '').trim()
  return name ? { name, grams: readGrams(colon > 0 ? text.slice(colon + 1) : text), flavourOnly } : null
}

export function readRecipe(text: string): ReadRecipe {
  const lines = text.replace(/\*\*|__|`/g, '').split(/\r?\n/).map((line) => line.replace(/^[\s#>]+/, '').trim())
  const starts = lines.flatMap((line, index) => (/^(recipe|homemade)\s*:\s*\S/i.test(line.replace(BULLET, '')) ? [index] : []))
  if (starts.length === 0) return { ok: false, message: 'No recipe found. The text needs a line like “Recipe: Chicken soup”. Copy the AI’s whole reply.' }
  if (starts.length > 1) return { ok: false, message: `There are ${starts.length} recipes in this text. Paste them one at a time.` }

  const fields = new Map<string, string>()
  const ingredients: TextIngredient[] = []
  let inList = false
  let gap = false
  for (const line of lines.slice(starts[0])) {
    if (!line) {
      gap = true
      continue
    }
    if (inList) {
      // The list ends at the next heading, or at ordinary text after an empty line.
      if (/^[^:\d]+:$/.test(line) || (gap && ingredients.length > 0 && !BULLET.test(line))) break
      const ingredient = readIngredient(line)
      if (ingredient) ingredients.push(ingredient)
    } else {
      const [, key, value] = /^([a-z ]+?)\s*:\s*(.*)$/i.exec(line.replace(BULLET, '')) ?? []
      if (key?.toLowerCase() === 'ingredients') {
        inList = true
        if (value) return { ok: false, message: 'Each ingredient needs its own line under “Ingredients:”.' }
      } else if (key) fields.set(key.toLowerCase(), value!)
    }
    gap = false
  }
  if (ingredients.length === 0) return { ok: false, message: 'No ingredients found. They should be listed under “Ingredients:”, one per line.' }

  const homemade = fields.get('homemade')
  if (homemade) return { ok: true, value: { kind: 'homemade', name: homemade, makes: readGrams(fields.get('makes') ?? ''), ingredients } }
  const suits = MEAL_WORDS.filter(([word]) => word.test(fields.get('good for') ?? '')).map(([, meal]) => meal)
  return {
    ok: true,
    value: {
      kind: 'recipe', name: fields.get('recipe')!, category: fields.get('category') ?? '',
      portions: /\d+/.exec(fields.get('portions') ?? '')?.[0] ?? '',
      suits: suits.length > 0 ? suits : ['lunch', 'dinner'], ingredients,
    },
  }
}

const words = (name: string) => name.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z0-9]+/).filter(Boolean)

/** Only the same name counts. "Rice" and "Rice, cooked" differ a lot, so a person decides those. */
export function sameFood<T extends { name: string }>(name: string, foods: T[]): T | undefined {
  const wanted = words(name).join(' ')
  return wanted ? foods.find((food) => words(food.name).join(' ') === wanted) : undefined
}

/** Foods that share words with this name, best first. */
export function similarFoods<T extends { name: string }>(name: string, foods: T[], count = 4): T[] {
  const stem = (word: string) => word.replace(/(?<=..)e?s$/, '')
  const wanted = words(name).map(stem).filter((word) => word.length > 2)
  return foods
    .map((food) => {
      const own = words(food.name).map(stem)
      const shared = wanted.filter((word) => own.includes(word)).length
      return { food, score: shared === 0 ? 0 : shared - own.length / 100 }
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ food }) => food)
}

/** The forms allow each food once, so the same food on two lines is added up. */
export function mergeIngredients<T extends { foodId: string; grams: string }>(list: T[]): T[] {
  const merged = new Map<string, T>()
  for (const item of list) {
    const before = merged.get(item.foodId)
    const grams = before ? (before.grams && item.grams ? String(Number(before.grams) + Number(item.grams)) : '') : item.grams
    merged.set(item.foodId, { ...(before ?? item), grams })
  }
  return [...merged.values()]
}
