import type { Food, Recipe } from '../db/db'
import { MEALS, mealName } from '../meals'
import type { RecipeDraft } from './forms'
import { formatNumber, formatNutrient } from './format'
import { compareNames, tr } from './language'
import { formatAmount, NUTRIENT_KEYS, type Nutrients } from './nutrition'
import { parseDecimal } from './numbers'
import { recipePortion } from './recipe'
import { canAddFood, sameFood, type RecipeText, type TextIngredient } from './recipeText'

const LABELS = tr(
  { kcal: 'kcal', protein: 'protein', carbs: 'carbs', fat: 'fat', salt: 'salt' },
  { kcal: 'kcal', protein: 'fehérje', carbs: 'szénhidrát', fat: 'zsír', salt: 'só' },
)

const per100g = (values: Nutrients | undefined) =>
  NUTRIENT_KEYS.map((key) => `${LABELS[key]} ${formatNutrient(values?.[key] ?? null)}`).join(', ')

/** The start of the recipe's id: short enough for an AI to copy without mistakes. */
const codeOf = (recipe: Pick<Recipe, 'id'>) => recipe.id.slice(0, 8).toLowerCase()

/** One recipe in the format the app can also read, so a corrected one can be pasted back. */
export function recipeAsText(recipe: Recipe, foods: Map<string, Food>): string {
  const portion = recipePortion(recipe, foods)
  const grams = recipe.ingredients.reduce((sum, item) => sum + item.grams, 0) / recipe.portions
  const values = [
    formatAmount(portion.kcal, 'kcal'),
    `${LABELS.protein} ${formatAmount(portion.protein, 'g', 1)}`, `${LABELS.carbs} ${formatAmount(portion.carbs, 'g', 1)}`,
    `${LABELS.fat} ${formatAmount(portion.fat, 'g', 1)}`, `${LABELS.salt} ${formatAmount(portion.salt, 'g', 1)}`,
  ].join(', ')
  return [
    `${tr('Recipe', 'Recept')}: ${recipe.name}`,
    `${tr('ID', 'Azonosító')}: ${codeOf(recipe)}`,
    recipe.category && `${tr('Category', 'Kategória')}: ${recipe.category}`,
    `${tr('Portions', 'Adagok')}: ${recipe.portions}`,
    `${tr('Good for', 'Mire jó')}: ${recipe.suits.map((meal) => mealName(meal).toLocaleLowerCase()).join(', ')}`,
    `${tr('One portion', 'Egy adag')}: ${Math.round(grams)} g, ${values}`,
    `${tr('Ingredients', 'Hozzávalók')}:`,
    ...recipe.ingredients.map(({ foodId, grams: weight }) => {
      const food = foods.get(foodId)
      return `- ${food?.name ?? tr('Deleted food', 'Törölt étel')}: ${formatNumber(weight)} g | ${tr('per 100 g', '100 g-ban')}: ${per100g(food?.per100g)}`
    }),
  ].filter(Boolean).join('\n')
}

/** All recipes, with a request to look for mistakes. */
export function recipesToCheck(recipes: Recipe[], foods: Map<string, Food>): string {
  const list = [...recipes].sort((a, b) => compareNames(a.name, b.name)).map((recipe) => recipeAsText(recipe, foods)).join('\n\n')
  return tr(
    `These are the recipes from my meal planning app. Please check whether they make sense.

How to read them:
- Ingredient weights are for the whole recipe, mostly raw. "Portions" is how many portions that makes.
- "One portion" is worked out by the app from the ingredients. Its weight is the uncooked weight.
- ? means the value is unknown. "at least" means part of it is unknown.

Look for:
- portions that are too big or too small for the meal, or a wrong number of portions
- ingredient weights that can't be right
- values per 100 g that don't fit the food, for example cooked values for a raw weight
- calories that don't fit the protein, carbs and fat
- an important ingredient that seems to be missing, such as oil

Answer briefly. First list only the recipes with a problem: the name, what is wrong, and which number you would change to what. Then name the recipes that look fine. Say so if you are not sure, and don't invent problems.

If I then ask for a corrected recipe, write that one whole recipe in exactly the same format, without the "One portion" line. Copy the "ID" line unchanged: my app uses it to update the right recipe. Write only one recipe per message.

${list}
`,
    `Ezek az étrendtervező alkalmazásom receptjei. Kérlek, ellenőrizd, hogy reálisak-e.

Így olvasd őket:
- A hozzávalók súlya a teljes receptre vonatkozik, többnyire nyersen. Az „Adagok” azt mutatja, hány adag lesz belőle.
- Az „Egy adag” sort az alkalmazás számolja a hozzávalókból. A súlya a főzés előtti súly.
- A ? jelentése: ismeretlen érték. A „legalább” azt jelenti, hogy egy része ismeretlen.

Ezeket keresd:
- az étkezéshez képest túl nagy vagy túl kicsi adag, vagy rossz adagszám
- olyan hozzávalósúly, ami nem lehet jó
- olyan 100 grammos érték, ami nem illik az ételhez, például főtt érték nyers súlyhoz
- olyan kalória, ami nem illik a fehérjéhez, szénhidráthoz és zsírhoz
- fontos hozzávaló, ami hiányozhat, például az olaj

Röviden válaszolj. Először csak a hibás recepteket sorold fel: a nevét, mi a gond, és melyik számot mire változtatnád. Utána nevezd meg azokat, amelyek rendben vannak. Ha nem vagy biztos valamiben, írd oda, és ne találj ki hibákat.

Ha ezután javított receptet kérek, azt az egy teljes receptet pontosan ugyanebben a formában írd le, az „Egy adag” sor nélkül. Az „Azonosító” sort változtatás nélkül másold le: az alkalmazásom ebből tudja, melyik receptet kell frissíteni. Egy üzenetbe csak egy receptet írj.

${list}
`,
  )
}

/** The recipe that a pasted correction belongs to. */
export function recipeToCorrect(text: RecipeText, recipes: Recipe[]): Recipe | undefined {
  const found = text.kind === 'recipe' && text.code ? recipes.filter((recipe) => codeOf(recipe) === text.code) : []
  return found.length === 1 ? found[0] : undefined
}

/** Whatever the AI left out stays as it was. */
export const correctedDraft = (recipe: Recipe, draft: RecipeDraft): RecipeDraft => ({
  ...draft,
  category: draft.category || recipe.category,
  portions: draft.portions || String(recipe.portions),
  suits: draft.suits.length > 0 ? draft.suits : recipe.suits,
})

export interface Change {
  label: string
  before: string
  after: string
}

/** What a correction changes in a recipe, for a person to look at. */
export function recipeChanges(recipe: Recipe, draft: RecipeDraft, nameOf: (foodId: string) => string): Change[] {
  const meals = (list: Recipe['suits']) => MEALS.filter(({ id }) => list.includes(id)).map(({ label }) => label).join(', ')
  const before = new Map(recipe.ingredients.map((item) => [item.foodId, item.grams]))
  const after = new Map(draft.ingredients.map((item) => [item.foodId, parseDecimal(item.grams)]))
  const weight = (list: Map<string, number | null>, id: string) => (list.has(id) ? `${formatNutrient(list.get(id)!)} g` : '–')
  return [
    { label: tr('Recipe', 'Recept'), before: recipe.name, after: draft.name },
    { label: tr('Category', 'Kategória'), before: recipe.category || '–', after: draft.category || '–' },
    { label: tr('Portions', 'Adagok'), before: String(recipe.portions), after: draft.portions },
    { label: tr('Good for', 'Mire jó'), before: meals(recipe.suits), after: meals(draft.suits) },
    ...[...new Set([...before.keys(), ...after.keys()])].map((id) => ({ label: nameOf(id), before: weight(before, id), after: weight(after, id) })),
  ].filter((change) => change.before !== change.after)
}

export interface FoodChange {
  food: Food
  per100g: Nutrients
  changes: Change[]
}

/** Foods you already have, for which the AI wrote other values. A value it left out or can't be right changes nothing. */
export function foodChanges(ingredients: TextIngredient[], foods: Food[]): FoodChange[] {
  const found = new Map<string, FoodChange>()
  for (const item of ingredients) {
    const food = sameFood(item.name, foods)
    if (!food || !item.nutrients) continue
    const per100g = { ...food.per100g }
    const changes: Change[] = []
    for (const key of NUTRIENT_KEYS) {
      const value = parseDecimal(item.nutrients[key])
      const now = food.per100g[key]
      // The text has two decimals, so a smaller difference is only rounding.
      if (value === null || (now !== null && Math.abs(value - now) < 0.0051)) continue
      per100g[key] = value
      changes.push({ label: LABELS[key], before: formatNutrient(now), after: formatNumber(value) })
    }
    const asText = Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, per100g[key] === null ? '' : String(per100g[key])])) as Record<keyof Nutrients, string>
    if (changes.length > 0 && canAddFood({ ...item, nutrients: asText })) found.set(food.id, { food, per100g, changes })
  }
  return [...found.values()]
}
