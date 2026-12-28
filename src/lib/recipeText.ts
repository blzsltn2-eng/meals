import type { Meal } from '../db/db'
import { isHousehold } from './defaults'
import { checkFood, EMPTY_FOOD, type FoodDraft } from './forms'
import { language, plain, tr } from './language'
import { NUTRIENT_KEYS, type NutrientKey } from './nutrition'

/**
 * Recipes as plain text, so any AI chat can write one. The app gives the AI a fixed
 * format, then reads the reply forgivingly: AIs add bold text, bullets and small talk.
 * Replies in English and Hungarian are both understood, whatever language the app is in.
 */

export interface TextIngredient {
  name: string
  /** As form text; empty when no weight could be read, so the form asks for it. */
  grams: string
  flavourOnly: boolean
  /** Per 100 g as form text, empty where the AI gave no number. Null if it gave nothing at all. */
  nutrients: Record<NutrientKey, string> | null
}

interface Block {
  name: string
  ingredients: TextIngredient[]
}
export type RecipeText =
  | (Block & { kind: 'recipe'; /** Set when it's a correction of a recipe from the app; then missing lines stay empty. */ code: string | null; category: string; portions: string; suits: Meal[] })
  | (Block & { kind: 'homemade'; makes: string })

export type ReadRecipe = { ok: true; value: RecipeText } | { ok: false; message: string }

export const aiInstructions = (foodNames: string[]) => tr(englishInstructions, hungarianInstructions)(foodNames.map((name) => `- ${name}`).join('\n'))

const englishInstructions = (names: string) => `Write a recipe that I can paste into my meal planning app. If I haven't said what I want to eat, ask me first.

Reply with only this format, in plain text:

Recipe: Name of the dish
Category: One or two words
Portions: 2
Good for: lunch, dinner
Ingredients:
- Ingredient name: 200 g | per 100 g: kcal 150, protein 10, carbs 5, fat 9, salt 0.1

Rules:
- "Portions" is a whole number. The weights are for the whole recipe, not for one portion.
- "Good for" is one or more of: breakfast, lunch, dinner, snacks.
- Give every weight in grams, also for liquids, eggs, oil and spices. Never write pieces, cups or spoons.
- Use raw weights, unless the name on the list says cooked.
- One ingredient per line, without notes.
- After every ingredient, write its nutrition per 100 g as in the example, also for water, salt and sugar. Use standard food tables, for the same raw or cooked state as the weight.
- Protein, carbs, fat and salt are in grams. Salt is sodium times 2.5. If you really don't know a value, write ?
- Choose whatever ingredients make the best recipe. The list below is not a limit, unless I say so.
- If an ingredient is on the list, copy its name exactly. Otherwise use a short, plain name.

If I ask for something homemade that I use inside other recipes, like a broth or a sauce, use this format instead. Add "(flavour only)" to anything that is cooked along and then taken out:

Homemade: Name
Makes: 1000 g
Ingredients:
- Ingredient name: 400 g (flavour only) | per 100 g: kcal 150, protein 10, carbs 5, fat 9, salt 0.1

Names my app already knows:
${names}
`

const hungarianInstructions = (names: string) => `Írj egy receptet, amit be tudok illeszteni az étrendtervező alkalmazásomba. Ha még nem írtam, mit szeretnék enni, előbb kérdezz meg.

Csak ebben a formában válaszolj, egyszerű szövegként:

Recept: Az étel neve
Kategória: Egy-két szó
Adagok: 2
Mire jó: ebéd, vacsora
Hozzávalók:
- Hozzávaló neve: 200 g | 100 g-ban: kcal 150, fehérje 10, szénhidrát 5, zsír 9, só 0,1

Szabályok:
- Az „Adagok” egész szám. A súlyok a teljes receptre vonatkoznak, nem egy adagra.
- A „Mire jó” ezek közül egy vagy több: reggeli, ebéd, vacsora, nasi.
- Minden súlyt grammban adj meg, a folyadékokat, a tojást, az olajat és a fűszereket is. Ne írj darabot, bögrét vagy kanalat.
- Nyers súlyt adj meg, kivéve, ha a listán szereplő név szerint főtt vagy sült.
- Soronként egy hozzávaló legyen, megjegyzés nélkül.
- Minden hozzávaló után írd oda a 100 grammra vonatkozó tápértékét, ahogy a példában, a víznél, sónál és cukornál is. Általános tápanyagtáblázatokat használj, ugyanarra a nyers vagy főtt állapotra, mint a súly.
- A fehérje, szénhidrát, zsír és só grammban van. A só a nátrium 2,5-szöröse. Ha egy értéket tényleg nem tudsz, írj ?-et.
- Olyan hozzávalókat válassz, amikkel a legjobb lesz a recept. Az alábbi lista nem korlát, hacsak nem mondom.
- Ha egy hozzávaló szerepel a listán, pontosan másold ki a nevét. Ha nem, rövid, egyszerű magyar nevet írj.

Ha olyan házi alapot kérek, amit más receptekben használok, például alaplevet vagy szószt, akkor ezt a formát használd. Amit csak belefőzünk, aztán kiveszünk, ahhoz írd oda: „(csak ízesít)”.

Házi: Név
Mennyiség: 1000 g
Hozzávalók:
- Hozzávaló neve: 400 g (csak ízesít) | 100 g-ban: kcal 150, fehérje 10, szénhidrát 5, zsír 9, só 0,1

Ezeket a neveket már ismeri az alkalmazásom:
${names}
`

/** Hungarian headings, without accents, and the English ones they stand for. */
const HEADINGS: Record<string, string> = {
  recept: 'recipe', hazi: 'homemade', kategoria: 'category', adag: 'portions', adagok: 'portions',
  'mire jo': 'good for', hozzavalok: 'ingredients', mennyiseg: 'makes', azonosito: 'id',
}

const MEAL_WORDS: [RegExp, Meal][] = [
  [/breakfast|reggeli/, 'breakfast'], [/lunch|ebed/, 'lunch'], [/dinner|vacsora/, 'dinner'], [/snack|nasi|uzsonna|tizorai/, 'snacks'],
]
const BULLET = /^(?:[-*•–]|\d+[.)])\s+/
const AMOUNT = /(\d[\d.,]*)\s*(kg|dkg|g|grams?|gramm|ml|dl|l|lit(?:er|re)s?)\b/i
const FLAVOUR_ONLY = 'flavou?r[- ]only|csak [ií]zes[ií]t[őo]?'
/** "per 100 g" or "100 g-ban". */
const PER_100 = '(?:per 100\\s*(?:g|ml)|100\\s*(?:g|ml)-(?:ban|ben|ra|onk[ée]nt))\\b'

/** "1,000 g" and "1.000 g" are a thousand, "1.5 kg" and "0,125 g" are decimals. Returns grams as text. */
function readGrams(text: string): string {
  const match = AMOUNT.exec(text)
  // "100-120 g" has no single answer, so leave it to the person.
  if (!match || /\d\s*[-–]\s*$/.test(text.slice(0, match.index))) return ''
  const unit = match[2]!.toLowerCase()
  const large = /^(kg|l)/.test(unit)
  const typed = match[1]!
  const number = !large && /^[1-9]\d{0,2}([.,]\d{3})+$/.test(typed) ? typed.replace(/[.,]/g, '') : typed.replace(',', '.')
  const value = Number(number) * (large ? 1000 : unit === 'dl' ? 100 : unit === 'dkg' ? 10 : 1)
  return Number.isFinite(value) && value > 0 ? String(Number(value.toFixed(2))) : ''
}

/** Reads "kcal 150, protein 10" as well as "150 kcal, 10 g protein". */
function readNutrients(text: string): TextIngredient['nutrients'] {
  const list = plain(text).replace(new RegExp(`^[\\s|;,(–-]*(${PER_100})?[\\s:=]*`), '')
  const number = '(\\d+(?:[.,]\\d+)?)'
  const words: Record<NutrientKey, string> = {
    kcal: '(?:k?cal(?:ories)?|kaloria)', protein: '(?:protein|feherje)', carbs: '(?:carb(?:ohydrate)?s?|szenhidrat)', fat: '(?:fat|zsir)', salt: '(?:salt|so)',
  }
  const numberFirst = /^\d/.test(list)
  const values = Object.fromEntries(NUTRIENT_KEYS.map((key) => {
    const pattern = numberFirst ? `${number}\\s*g?\\s*(?:of\\s+)?${words[key]}\\b` : `\\b${words[key]}\\s*[:=]?\\s*${number}`
    return [key, new RegExp(pattern, 'i').exec(list)?.[1]?.replace(',', '.') ?? '']
  })) as Record<NutrientKey, string>
  return Object.values(values).some(Boolean) ? values : null
}

function readIngredient(line: string): TextIngredient | null {
  const flavourOnly = new RegExp(FLAVOUR_ONLY, 'i').test(line)
  const whole = line.replace(BULLET, '').replace(new RegExp(`[([]?\\s*(?:${FLAVOUR_ONLY})\\s*[)\\]]?`, 'i'), '').trim()
  const split = new RegExp(`\\s*(\\||[,;(–-]?\\s*\\b${PER_100})`, 'i').exec(whole)?.index ?? whole.length
  const text = whole.slice(0, split)
  // "Name: 200 g" as we asked, or else "200 g name" and "Name 200 g".
  const colon = text.lastIndexOf(':')
  const amount = AMOUNT.exec(text)
  let name = text
  if (colon > 0) name = text.slice(0, colon)
  else if (amount) name = amount.index === 0 ? text.slice(amount[0].length).replace(/^\s*of\s+/i, '') : text.slice(0, amount.index)
  name = name.replace(/[\s:,(–-]+$/, '').trim()
  return name ? { name, grams: readGrams(colon > 0 ? text.slice(colon + 1) : text), flavourOnly, nutrients: readNutrients(whole.slice(split)) } : null
}

export function readRecipe(text: string): ReadRecipe {
  const lines = text.normalize('NFC').replace(/\*\*|__|`/g, '').split(/\r?\n/).map((line) => line.replace(/^[\s#>]+/, '').trim())
  const starts = lines.flatMap((line, index) => (/^(recipe|homemade|recept|hazi)\s*:\s*\S/.test(plain(line.replace(BULLET, ''))) ? [index] : []))
  if (starts.length === 0) return { ok: false, message: tr('No recipe found. The text needs a line like “Recipe: Chicken soup”. Copy the AI’s whole reply.', 'Nem találtam receptet. Kell egy ilyen sor: „Recept: Húsleves”. Az AI teljes válaszát másold be.') }
  if (starts.length > 1) return { ok: false, message: tr(`There are ${starts.length} recipes in this text. Paste them one at a time.`, `Ebben a szövegben ${starts.length} recept van. Egyszerre csak egyet illessz be.`) }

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
      const [, heading, value] = /^([\p{L} ]+?)\s*:\s*(.*)$/u.exec(line.replace(BULLET, '')) ?? []
      const key = heading && (HEADINGS[plain(heading)] ?? plain(heading))
      if (key === 'ingredients') {
        inList = true
        if (value) return { ok: false, message: tr('Each ingredient needs its own line under “Ingredients:”.', 'Minden hozzávaló külön sorba kerüljön a „Hozzávalók:” alá.') }
      } else if (key) fields.set(key, value!)
    }
    gap = false
  }
  if (ingredients.length === 0) return { ok: false, message: tr('No ingredients found. They should be listed under “Ingredients:”, one per line.', 'Nem találtam hozzávalókat. A „Hozzávalók:” alatt legyenek, soronként egy.') }

  const homemade = fields.get('homemade')
  if (homemade) return { ok: true, value: { kind: 'homemade', name: homemade, makes: readGrams(fields.get('makes') ?? ''), ingredients } }
  const suits = MEAL_WORDS.filter(([word]) => word.test(plain(fields.get('good for') ?? ''))).map(([, meal]) => meal)
  const code = /[a-z0-9-]+/.exec(fields.get('id')?.toLowerCase() ?? '')?.[0] ?? null
  return {
    ok: true,
    value: {
      kind: 'recipe', code, name: fields.get('recipe')!, category: fields.get('category') ?? '',
      portions: /\d+/.exec(fields.get('portions') ?? '')?.[0] ?? '',
      suits: suits.length > 0 || code ? suits : ['lunch', 'dinner'], ingredients,
    },
  }
}

const words = (name: string) => plain(name).split(/[^a-z0-9]+/).filter(Boolean)

/** "Eggs" and "egg", "noodles" and "noodle" become the same. Hungarian words end differently, so they stay whole. */
const stem = (word: string) => (language === 'en' && word.length > 3 ? word.replace(/e?s$/, '').replace(/e$/, '') : word)
export const sameNameKey = (name: string) => words(name).map(stem).join(' ')

/** Only the same name counts. "Rice" and "Rice, cooked" differ a lot, so a person decides those. */
export function sameFood<T extends { name: string }>(name: string, foods: T[]): T | undefined {
  const wanted = sameNameKey(name)
  return wanted ? foods.find((food) => sameNameKey(food.name) === wanted) : undefined
}

/** Foods that share words with this name, best first. */
export function similarFoods<T extends { name: string }>(name: string, foods: T[], count = 4): T[] {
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

/** The form for a food the AI told us about. */
export const aiFood = (item: TextIngredient): FoodDraft => ({ ...EMPTY_FOOD, ...item.nutrients, name: item.name, atHome: isHousehold(item.name) })

/** Good enough to add without typing: it has calories, and nothing impossible. */
export const canAddFood = (item: TextIngredient) => checkFood(aiFood(item)).ok

/** Protein and carbs give about 4 kcal per gram, fat 9. A big gap often means a mistake. */
export function caloriesLookOff(item: TextIngredient): boolean {
  const { kcal, protein, carbs, fat } = item.nutrients ?? {}
  if (!kcal || !protein || !carbs || !fat) return false
  const expected = 4 * Number(protein) + 4 * Number(carbs) + 9 * Number(fat)
  return Math.abs(Number(kcal) - expected) > Math.max(40, expected * 0.3)
}
