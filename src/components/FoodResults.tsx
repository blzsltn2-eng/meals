import { totalsFor, type Loggable } from '../lib/loggable'
import { formatAmount } from '../lib/nutrition'
import { arrangeRecipes } from '../lib/recipeList'

/** The foods and recipes that match a search. */
export function FoodResults({ items, search, onPick }: { items: Loggable[]; search: string; onPick: (item: Loggable) => void }) {
  const found = arrangeRecipes(items, search, 'name')[0]?.items ?? []
  return (
    <div className="results">
      {found.map((item) => (
        <button key={`${item.kind}:${item.id}`} className="match" onClick={() => onPick(item)}>
          {item.name}
          <span className="muted">
            {formatAmount(totalsFor(item, item.serving).kcal, 'kcal')} / {item.kind === 'recipe' ? 'portion' : `${item.serving} g`}
          </span>
        </button>
      ))}
      {found.length === 0 && <p className="muted">Nothing found. You can add new foods under Recipes → Foods.</p>}
    </div>
  )
}
