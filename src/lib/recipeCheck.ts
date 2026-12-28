import type { Food, Recipe } from '../db/db'
import { mealName } from '../meals'
import { formatNumber, formatNutrient } from './format'
import { compareNames, tr } from './language'
import { formatAmount, type Nutrients } from './nutrition'
import { recipePortion } from './recipe'

const LABELS = tr(
  { kcal: 'kcal', protein: 'protein', carbs: 'carbs', fat: 'fat', salt: 'salt' },
  { kcal: 'kcal', protein: 'fehérje', carbs: 'szénhidrát', fat: 'zsír', salt: 'só' },
)

const per100g = (values: Nutrients | undefined) =>
  (Object.keys(LABELS) as (keyof Nutrients)[]).map((key) => `${LABELS[key]} ${formatNutrient(values?.[key] ?? null)}`).join(', ')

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

If I then ask for a corrected recipe, write that one recipe in exactly the same format, without the "One portion" line.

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

Ha ezután javított receptet kérek, azt az egy receptet pontosan ugyanebben a formában írd le, az „Egy adag” sor nélkül.

${list}
`,
  )
}
