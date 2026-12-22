import { Fragment, useState } from 'react'
import { Row } from '../components/Row'
import { comingSoon } from '../components/Toast'
import { formatKcal } from '../lib/format'
import { arrangeRecipes, type SortBy } from '../lib/recipeList'
import { SAMPLE_ON, sampleRecipes, type RecipeRow } from '../sample'

const SORTS: { id: SortBy; label: string }[] = [
  { id: 'name', label: 'A–Z' },
  { id: 'newest', label: 'Newest' },
  { id: 'category', label: 'Category' },
]

const recipes: RecipeRow[] = SAMPLE_ON ? sampleRecipes : []

export function RecipesPage() {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('category')
  const groups = arrangeRecipes(recipes, search, sortBy)

  return (
    <>
      <h1>Recipes</h1>
      <input
        className="search" type="search" placeholder="Search recipes" aria-label="Search recipes"
        value={search} onChange={(event) => setSearch(event.target.value)}
      />
      <p className="label" id="sort-label">Sort by</p>
      <div className="choices" role="group" aria-labelledby="sort-label">
        {SORTS.map(({ id, label }) => (
          <button key={id} className="btn pill" aria-pressed={sortBy === id} onClick={() => setSortBy(id)}>{label}</button>
        ))}
      </div>

      {groups.map(({ heading, items }) => (
        <Fragment key={heading}>
          {heading && <h2 className="label">{heading}</h2>}
          {items.map((recipe) => (
            <Row
              key={recipe.name}
              title={recipe.name}
              detail={`${recipe.portions} ${recipe.portions === 1 ? 'portion' : 'portions'} · ${recipe.salt === null ? 'salt unknown' : `${recipe.salt.toFixed(1)} g salt`}`}
              value={`${formatKcal(recipe.kcal)} kcal`}
            />
          ))}
        </Fragment>
      ))}
      {groups.length === 0 && (
        <p className="card muted">{recipes.length === 0 ? 'No recipes yet.' : `No recipes match “${search.trim()}”.`}</p>
      )}

      <button className="btn soft accent" onClick={() => comingSoon('Adding recipes', 2)}>+ New recipe</button>
    </>
  )
}
