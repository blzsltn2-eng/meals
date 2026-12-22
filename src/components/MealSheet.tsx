import type { LogEntry } from '../db/db'
import { removeEntry } from '../db/log'
import { formatAmount } from '../lib/nutrition'
import { SAMPLE_NOTE, SAMPLE_ON } from '../sample'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

interface Props {
  title: string
  entries: LogEntry[]
  onAdd: () => void
  onClose: () => void
}

export function MealSheet({ title, entries, onAdd, onClose }: Props) {
  async function remove(entry: LogEntry) {
    if (SAMPLE_ON) return showToast(SAMPLE_NOTE)
    try {
      await removeEntry(entry.id)
      showToast(entry.fromPrep > 0 ? `Removed ${entry.name}. Its portions are back.` : `Removed ${entry.name}.`)
    } catch {
      showToast("Couldn't remove it. Try again.")
    }
  }

  return (
    <Sheet title={title} onClose={onClose}>
      {entries.length === 0 ? <p className="muted">Nothing logged yet.</p> : (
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
