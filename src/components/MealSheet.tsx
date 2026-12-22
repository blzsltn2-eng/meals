import type { LogEntry } from '../db/db'
import { removeEntry } from '../db/log'
import { eatPlanned, type PlannedView } from '../db/plan'
import { amountLabel } from '../lib/loggable'
import { formatAmount } from '../lib/nutrition'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

interface Props {
  title: string
  entries: LogEntry[]
  planned: PlannedView[]
  onAdd: () => void
  onClose: () => void
}

export function MealSheet({ title, entries, planned, onAdd, onClose }: Props) {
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
    <Sheet title={title} onClose={onClose}>
      {planned.length > 0 && (
        <ul className="entries">
          {planned.map((meal) => (
            <li key={meal.id} className="is-planned">
              <span>{meal.loggable.name}<span className="muted">Planned · {amountLabel(meal.item.kind, meal.amount)} · {formatAmount(meal.totals.kcal, 'kcal')}</span></span>
              <button className="btn soft accent" aria-label={`I ate ${meal.loggable.name}`} onClick={() => eat(meal)}>I ate this</button>
            </li>
          ))}
        </ul>
      )}
      {entries.length === 0 ? planned.length === 0 && <p className="muted">Nothing logged yet.</p> : (
        <ul className="entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <span>{entry.name}<span className="muted">{entry.amountLabel}</span></span>
              <span>{formatAmount(entry.totals.kcal, 'kcal')}</span>
              <button className="remove" aria-label={`Remove ${entry.name}`} onClick={() => remove(entry)}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button className="btn neutral" onClick={onClose}>Close</button>
        <button className="btn primary" onClick={onAdd}>Add food</button>
      </div>
    </Sheet>
  )
}
