import { Fragment, useState } from 'react'
import { FoodEditor } from '../components/FoodEditor'
import { RecipeEditor } from '../components/RecipeEditor'
import { RecipeSheet } from '../components/RecipeSheet'
import { Row } from '../components/Row'
import { AiRecipeSheet } from '../components/AiRecipeSheet'
import { ScanSheet, type Scanned } from '../components/ScanSheet'
import { showToast } from '../components/Toast'
import type { Food, Recipe } from '../db/db'
import { useKitchen } from '../db/kitchen'
import type { FoodDraft, RecipeDraft } from '../lib/forms'
import { formatAmount, formatSalt, totalsForGrams } from '../lib/nutrition'
import { recipePortion } from '../lib/recipe'
import { arrangeRecipes, categoriesOf, type SortBy } from '../lib/recipeList'
import { useRoute } from '../useRoute'

const SORTS: { id: SortBy; label: string }[] = [
  { id: 'name', label: 'A–Z' },
  { id: 'newest', label: 'Newest' },
  { id: 'category', label: 'Category' },
]

/** One line in the list, with its values already formatted. */
interface ListRow {
  id: string
  name: string
  category: string
  detail: string
  kcal: string
  createdAt: number
}

type Open =
  | { kind: 'recipe' | 'ai' | 'scan'; id?: string }
  | { kind: 'food'; id?: string; draft?: FoodDraft; scanned?: Scanned }
  | { kind: 'edit-recipe'; id?: string; draft?: RecipeDraft }
  | null

function recipeRow(recipe: Recipe, foods: Map<string, Food>): ListRow {
  const portion = recipePortion(recipe, foods)
  const left = recipe.portionsLeft > 0 ? ` · ${recipe.portionsLeft} left` : ''
  return {
    id: recipe.id,
    name: recipe.name,
    category: recipe.category,
    createdAt: recipe.createdAt,
    detail: `${recipe.portions} ${recipe.portions === 1 ? 'portion' : 'portions'}${left} · ${formatSalt(portion.salt)}`,
    kcal: formatAmount(portion.kcal, 'kcal'),
  }
}

function foodRow(food: Food): ListRow {
  const { kcal, salt } = totalsForGrams(food.per100g, 100)
  return {
    id: food.id,
    name: food.name,
    category: food.category,
    createdAt: food.createdAt,
    detail: `${food.source === 'ai' ? 'AI estimate · per' : food.homemade ? 'Homemade · per' : 'Per'} 100 g · ${formatSalt(salt)}`,
    kcal: formatAmount(kcal, 'kcal'),
  }
}

export function RecipesPage() {
  const onFoods = useRoute().sub === 'foods'
  const kitchen = useKitchen()
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('category')
  const [open, setOpen] = useState<Open>(null)

  if (!kitchen) return <h1>Recipes</h1>

  const { foods, recipes } = kitchen
  const foodList = [...foods.values()]
  const what = onFoods ? 'foods' : 'recipes'
  const rows = onFoods ? foodList.map(foodRow) : recipes.map((recipe) => recipeRow(recipe, foods))
  const groups = arrangeRecipes(rows, search, sortBy)

  const close = () => setOpen(null)
  const openRecipe = open?.kind === 'food' ? undefined : recipes.find((recipe) => recipe.id === open?.id)
  const openFood = open?.kind === 'food' && open.id ? foods.get(open.id) : undefined

  return (
    <>
      <h1>Recipes</h1>
      <nav className="choices" aria-label="Recipe sections">
        <a className="btn pill" href="#/recipes" aria-current={onFoods ? undefined : 'page'}>Recipes</a>
        <a className="btn pill" href="#/recipes/foods" aria-current={onFoods ? 'page' : undefined}>Foods</a>
      </nav>
      <input
        className="search" type="search" placeholder={`Search ${what}`} aria-label={`Search ${what}`}
        value={search} onChange={(event) => setSearch(event.target.value)}
      />
      <p className="label" id="sort-label">Sort by</p>
      <div className="choices" role="group" aria-labelledby="sort-label">
        {SORTS.map(({ id, label }) => (
          <button key={id} className="btn pill" aria-pressed={sortBy === id} onClick={() => setSortBy(id)}>{label}</button>
        ))}
      </div>

      <button className="btn soft accent" onClick={() => setOpen({ kind: onFoods ? 'food' : 'edit-recipe' })}>
        {onFoods ? '+ New food' : '+ New recipe'}
      </button>
      {!onFoods && <button className="btn soft accent" onClick={() => setOpen({ kind: 'ai' })}>Recipe from an AI</button>}
      {onFoods && <button className="btn soft accent" onClick={() => setOpen({ kind: 'scan' })}>Scan barcode</button>}

      {groups.map(({ heading, items }) => (
        <Fragment key={heading}>
          {heading && <h2 className="label">{heading}</h2>}
          {items.map((row) => (
            <Row
              key={row.id} title={row.name} detail={row.detail} value={row.kcal}
              onClick={() => setOpen({ kind: onFoods ? 'food' : 'recipe', id: row.id })}
            />
          ))}
        </Fragment>
      ))}
      {groups.length === 0 && (
        <p className="card muted">{rows.length === 0 ? `No ${what} yet.` : `No ${what} match “${search.trim()}”.`}</p>
      )}

      {onFoods && <p className="small muted">Starter foods: U.S. Department of Agriculture, FoodData Central. Usual portions are estimates you can change. Scanned foods: <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, Open Database License.</p>}

      {open?.kind === 'food' && (
        <FoodEditor key={open.id} food={openFood} startDraft={open.draft} scanned={open.scanned} foods={foods} categories={categoriesOf(foodList)} onClose={close} />
      )}
      {open?.kind === 'scan' && (
        <ScanSheet
          foods={foods} onClose={close} onNew={(draft, scanned) => setOpen({ kind: 'food', draft, scanned })}
          onKnown={(id) => { showToast('You already have this food.'); setOpen({ kind: 'food', id }) }}
        />
      )}
      {open?.kind === 'ai' && (
        <AiRecipeSheet
          foods={foods} foodCategories={categoriesOf(foodList)} onClose={close}
          onRecipe={(draft) => setOpen({ kind: 'edit-recipe', draft })} onHomemade={(draft) => setOpen({ kind: 'food', draft })}
        />
      )}
      {open?.kind === 'recipe' && openRecipe && (
        <RecipeSheet recipe={openRecipe} foods={foods} onClose={close} onEdit={() => setOpen({ kind: 'edit-recipe', id: openRecipe.id })} />
      )}
      {open?.kind === 'edit-recipe' && (
        <RecipeEditor
          recipe={openRecipe} startDraft={open.draft} foods={foods}
          recipeCategories={categoriesOf(recipes)} foodCategories={categoriesOf(foodList)}
          onClose={() => setOpen(openRecipe ? { kind: 'recipe', id: openRecipe.id } : null)}
          onDeleted={close}
        />
      )}
    </>
  )
}
