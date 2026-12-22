import { useState } from 'react'
import { formatAmount } from '../lib/nutrition'
import { totalsFor, type Loggable } from '../lib/loggable'
import { arrangeRecipes } from '../lib/recipeList'
import { Sheet } from './Sheet'

/** Search across everything you can log. */
export function FindFoodSheet({ title = 'Add food', items, onPick, onClose }: { title?: string; items: Loggable[]; onPick: (item: Loggable) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')
  const found = arrangeRecipes(items, search, 'name')[0]?.items ?? []

  return (
    <Sheet title={title} onClose={onClose}>
      <input
        className="search" type="search" placeholder="Search foods and recipes" aria-label="Search foods and recipes"
        value={search} onChange={(event) => setSearch(event.target.value)}
      />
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
      <button className="btn neutral" onClick={onClose}>Cancel</button>
    </Sheet>
  )
}
