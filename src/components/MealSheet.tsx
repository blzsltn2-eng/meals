import { useState } from 'react'
import type { LogEntry } from '../db/db'
import { removeEntry } from '../db/log'
import { eatPlanned, type PlannedView } from '../db/plan'
import { amountFromLabel, amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { formatAmount } from '../lib/nutrition'
import { FoodResults } from './FoodResults'
import type { MealItem } from './ItemSheet'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

/** "Yogurt, plain, whole milk" -> "Yogurt". The next step shows the full name. */
const shortName = (name: string) => (name.length > 14 ? name.split(',')[0]! : name)

interface Props {
  title: string
  entries: LogEntry[]
  planned: PlannedView[]
  /** The usual foods of this meal. */
  quickAdd: Loggable[]
  /** Everything the search looks through. */
  items: Loggable[]
  onPick: (item: Loggable) => void
  /** Tapped something that is already in the meal. */
  onShow: (shown: MealItem) => void
  onClose: () => void
}

/** One meal of a day: add to it, and see or remove what is in it. */
export function MealSheet({ title, entries, planned, quickAdd, items, onPick, onShow, onClose }: Props) {
  const [search, setSearch] = useState('')
  const showEntry = ({ name, item: { kind, id }, amountLabel: label, totals }: LogEntry) =>
    onShow({ name, kind, amount: amountFromLabel(label), totals, item: items.find((item) => item.kind === kind && item.id === id) })

  async function remove(entry: LogEntry) {
    try {
      await removeEntry(entry.id)
      showToast(entry.fromPrep > 0 ? `Removed ${entry.name}. Its portions are back.` : `Removed ${entry.name}.`)
    } catch {
      showToast("Couldn't remove it. Try again.")
    }
  }

  async function eat(meal: PlannedView) {
    try {
      await eatPlanned(meal)
      showToast(`Logged ${meal.loggable.name}.`)
    } catch {
      showToast("Couldn't save on this device. Try again.")
    }
  }

  return (
    <Sheet title={title} done onClose={onClose}>
      <div className="meal-panel">
        <input
          className="search" type="search" placeholder="Search foods and recipes" aria-label="Search foods and recipes"
          value={search} onChange={(event) => setSearch(event.target.value)}
        />
        {search.trim() ? <FoodResults items={items} search={search} onPick={onPick} /> : (
          <>
            {planned.length > 0 && (
              <ul className="entries">
                {planned.map((meal) => (
                  <li key={meal.id} className="is-planned">
                    <button
                      className="entry-name"
                      onClick={() => onShow({ name: meal.loggable.name, kind: meal.item.kind, amount: meal.amount, totals: meal.totals, item: meal.loggable })}
                    >
                      {meal.loggable.name} ›
                      <span className="muted">Planned · {amountLabel(meal.item.kind, meal.amount)} · {formatAmount(meal.totals.kcal, 'kcal')}</span>
                    </button>
                    <button className="btn soft accent" aria-label={`I ate ${meal.loggable.name}`} onClick={() => eat(meal)}>I ate this</button>
                  </li>
                ))}
              </ul>
            )}
            {quickAdd.length > 0 && (
              <section>
                <h3 className="label">Quick add</h3>
                <div className="pills">
                  {quickAdd.map((item) => (
                    <button key={`${item.kind}:${item.id}`} aria-label={`Add ${item.name}`} onClick={() => onPick(item)}>
                      <span className="pill-name">{shortName(item.name)}</span>
                      <span className="muted">{formatAmount(totalsFor(item, item.serving).kcal, 'kcal')}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section>
              <h3 className="label">Logged</h3>
              {entries.length === 0 ? <p className="muted">Nothing logged yet.</p> : (
                <ul className="entries">
                  {entries.map((entry) => (
                    <li key={entry.id}>
                      <button className="entry-name" onClick={() => showEntry(entry)}>{entry.name} ›<span className="muted">{entry.amountLabel}</span></button>
                      <span>{formatAmount(entry.totals.kcal, 'kcal')}</span>
                      <button className="remove" aria-label={`Remove ${entry.name}`} onClick={() => remove(entry)}>×</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Sheet>
  )
}
