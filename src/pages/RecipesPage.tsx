import { Fragment, useState } from 'react'
import { CheckRecipesSheet } from '../components/CheckRecipesSheet'
import { FoodEditor } from '../components/FoodEditor'
import { RecipeEditor } from '../components/RecipeEditor'
import { RecipeSheet } from '../components/RecipeSheet'
import { Row } from '../components/Row'
import { AiRecipeSheet } from '../components/AiRecipeSheet'
import { ScanSheet, type Scanned } from '../components/ScanSheet'
import { TranslateFoodsSheet } from '../components/TranslateFoodsSheet'
import { showToast } from '../components/Toast'
import type { Food, Recipe } from '../db/db'
import { useKitchen } from '../db/kitchen'
import { formatNumber } from '../lib/format'
import type { FoodDraft, RecipeDraft } from '../lib/forms'
import { tr } from '../lib/language'
import { formatAmount, formatSalt, totalsForGrams } from '../lib/nutrition'
import { recipePortion } from '../lib/recipe'
import { arrangeRecipes, categoriesOf, type SortBy } from '../lib/recipeList'
import { useRoute } from '../useRoute'

const SORTS: { id: SortBy; label: string }[] = [
  { id: 'name', label: 'A–Z' },
  { id: 'newest', label: tr('Newest', 'Legújabb') },
  { id: 'category', label: tr('Category', 'Kategória') },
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
  | { kind: 'recipe' | 'ai' | 'scan' | 'check' | 'translate'; id?: string }
  | { kind: 'food'; id?: string; draft?: FoodDraft; scanned?: Scanned }
  | { kind: 'edit-recipe'; id?: string; draft?: RecipeDraft }
  | null

function recipeRow(recipe: Recipe, foods: Map<string, Food>): ListRow {
  const portion = recipePortion(recipe, foods)
  const left = recipe.portionsLeft > 0 ? tr(` · ${recipe.portionsLeft} left`, ` · még ${formatNumber(recipe.portionsLeft)} van`) : ''
  return {
    id: recipe.id,
    name: recipe.name,
    category: recipe.category,
    createdAt: recipe.createdAt,
    detail: `${recipe.portions} ${tr(recipe.portions === 1 ? 'portion' : 'portions', 'adag')}${left} · ${formatSalt(portion.salt)}`,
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
    detail: `${food.source === 'ai' ? tr('AI estimate · per 100 g', 'AI becslése · 100 g') : food.homemade ? tr('Homemade · per 100 g', 'Házi · 100 g') : tr('Per 100 g', '100 g')} · ${formatSalt(salt)}`,
    kcal: formatAmount(kcal, 'kcal'),
  }
}

export function RecipesPage() {
  const onFoods = useRoute().sub === 'foods'
  const kitchen = useKitchen()
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('category')
  const [open, setOpen] = useState<Open>(null)

  if (!kitchen) return <h1>{tr('Recipes', 'Receptek')}</h1>

  const { foods, recipes } = kitchen
  const foodList = [...foods.values()]
  const searchLabel = onFoods ? tr('Search foods', 'Étel keresése') : tr('Search recipes', 'Recept keresése')
  const rows = onFoods ? foodList.map(foodRow) : recipes.map((recipe) => recipeRow(recipe, foods))
  const groups = arrangeRecipes(rows, search, sortBy)

  const close = () => setOpen(null)
  const openRecipe = open?.kind === 'food' ? undefined : recipes.find((recipe) => recipe.id === open?.id)
  const openFood = open?.kind === 'food' && open.id ? foods.get(open.id) : undefined

  return (
    <>
      <h1>{tr('Recipes', 'Receptek')}</h1>
      <nav className="choices" aria-label={tr('Recipe sections', 'Receptek részei')}>
        <a className="btn pill" href="#/recipes" aria-current={onFoods ? undefined : 'page'}>{tr('Recipes', 'Receptek')}</a>
        <a className="btn pill" href="#/recipes/foods" aria-current={onFoods ? 'page' : undefined}>{tr('Foods', 'Ételek')}</a>
      </nav>
      <input
        className="search" type="search" placeholder={searchLabel} aria-label={searchLabel}
        value={search} onChange={(event) => setSearch(event.target.value)}
      />
      <p className="label" id="sort-label">{tr('Sort by', 'Rendezés')}</p>
      <div className="choices" role="group" aria-labelledby="sort-label">
        {SORTS.map(({ id, label }) => (
          <button key={id} className="btn pill" aria-pressed={sortBy === id} onClick={() => setSortBy(id)}>{label}</button>
        ))}
      </div>

      <button className="btn soft accent" onClick={() => setOpen({ kind: onFoods ? 'food' : 'edit-recipe' })}>
        {onFoods ? tr('+ New food', '+ Új étel') : tr('+ New recipe', '+ Új recept')}
      </button>
      {!onFoods && <button className="btn soft accent" onClick={() => setOpen({ kind: 'ai' })}>{tr('Recipe from an AI', 'Recept AI-tól')}</button>}
      {!onFoods && recipes.length > 0 && (
        <button className="btn soft accent" onClick={() => setOpen({ kind: 'check' })}>{tr('Check recipes with an AI', 'Receptek ellenőrzése AI-val')}</button>
      )}
      {onFoods && <button className="btn soft accent" onClick={() => setOpen({ kind: 'scan' })}>{tr('Scan barcode', 'Vonalkód beolvasása')}</button>}
      {onFoods && <button className="btn soft accent" onClick={() => setOpen({ kind: 'translate' })}>{tr('Translate names with an AI', 'Nevek fordítása AI-val')}</button>}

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
        <p className="card muted">{rows.length > 0 ? tr(`Nothing matches “${search.trim()}”.`, `Nincs találat erre: „${search.trim()}”.`)
            : onFoods ? tr('No foods yet.', 'Még nincs étel.') : tr('No recipes yet.', 'Még nincs recept.')}</p>
      )}

      {onFoods && <p className="small muted">{tr('Starter foods: U.S. Department of Agriculture, FoodData Central. Usual portions are estimates you can change. Scanned foods:', 'Alapételek: az USA mezőgazdasági minisztériuma, FoodData Central. A szokásos adagok becslések, átírhatod őket. Beolvasott ételek:')} <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>, Open Database License.</p>}

      {open?.kind === 'food' && (
        <FoodEditor key={open.id} food={openFood} startDraft={open.draft} scanned={open.scanned} foods={foods} categories={categoriesOf(foodList)} onClose={close} />
      )}
      {open?.kind === 'scan' && (
        <ScanSheet
          foods={foods} onClose={close} onNew={(draft, scanned) => setOpen({ kind: 'food', draft, scanned })}
          onKnown={(id) => { showToast(tr('You already have this food.', 'Ez az étel már megvan.')); setOpen({ kind: 'food', id }) }}
        />
      )}
      {open?.kind === 'check' && <CheckRecipesSheet recipes={recipes} foods={foods} onClose={close} />}
      {open?.kind === 'translate' && <TranslateFoodsSheet foods={foodList} onClose={close} />}
      {open?.kind === 'ai' && (
        <AiRecipeSheet
          foods={foods} recipes={recipes} foodCategories={categoriesOf(foodList)} onClose={close}
          onRecipe={(draft, id) => setOpen({ kind: 'edit-recipe', draft, id })} onHomemade={(draft) => setOpen({ kind: 'food', draft })}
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
