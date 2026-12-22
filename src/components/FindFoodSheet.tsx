import { useState } from 'react'
import type { Loggable } from '../lib/loggable'
import { FoodResults } from './FoodResults'
import { Sheet } from './Sheet'

/** Search across everything you can log. */
export function FindFoodSheet({ title, items, onPick, onClose }: { title: string; items: Loggable[]; onPick: (item: Loggable) => void; onClose: () => void }) {
  const [search, setSearch] = useState('')

  return (
    <Sheet title={title} onClose={onClose}>
      <input
        className="search" type="search" placeholder="Search foods and recipes" aria-label="Search foods and recipes"
        value={search} onChange={(event) => setSearch(event.target.value)}
      />
      <FoodResults items={items} search={search} onPick={onPick} />
      <button className="btn neutral" onClick={onClose}>Cancel</button>
    </Sheet>
  )
}
