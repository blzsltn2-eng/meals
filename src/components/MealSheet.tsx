import { useState } from 'react'
import type { LogEntry } from '../db/db'
import { removeEntry } from '../db/log'
import { eatPlanned, removePlannedMeal, type PlannedView } from '../db/plan'
import { tr } from '../lib/language'
import { amountFromLabel, amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { addTotals, formatAmount, shortAmount } from '../lib/nutrition'
import { FoodResults } from './FoodResults'
import type { MealItem } from './ItemSheet'
import { Sheet } from './Sheet'
import { showToast } from './Toast'
import { REMOVE_FAILED, SAVE_FAILED } from './messages'

/** "Yogurt, plain, whole milk" -> "Yogurt". The next step shows the full name. */
const shortName = (name: string) => (name.length > 14 ? name.split(',')[0]! : name)

const SUMMARY = [
  { key: 'kcal', label: 'kcal', unit: '' },
  { key: 'protein', label: tr('Protein', 'Fehérje'), unit: ' g' },
  { key: 'carbs', label: tr('Carbs', 'Szénh.'), unit: ' g' },
  { key: 'fat', label: tr('Fat', 'Zsír'), unit: ' g' },
  { key: 'salt', label: tr('Salt', 'Só'), unit: ' g' },
] as const

interface Props {
  title: string
  detail?: string
  /** Opened to plan: planned food counts in the summary, and is what you came to see. */
  planning: boolean
  /** False for days ahead. */
  canEat: boolean
  entries: LogEntry[]
  planned: PlannedView[]
  /** The usual foods of this meal. */
  quickAdd: Loggable[]
  /** Everything the search looks through. */
  items: Loggable[]
  onPick: (item: Loggable) => void
  onScan: () => void
  /** Tapped something that is already in the meal. */
  onShow: (shown: MealItem, planned?: PlannedView) => void
  onClose: () => void
}

/** One meal of a day: add to it, and see or remove what is in it. */
export function MealSheet({ title, detail, planning, canEat, entries, planned, quickAdd, items, onPick, onScan, onShow, onClose }: Props) {
  const [search, setSearch] = useState('')
  const showEntry = ({ name, item: { kind, id }, amountLabel: label, totals }: LogEntry) =>
    onShow({ name, kind, amount: amountFromLabel(label), totals, item: items.find((item) => item.kind === kind && item.id === id) })

  const eaten = addTotals([...entries, ...(planning ? planned : [])].map(({ totals }) => totals))

  async function remove(entry: LogEntry) {
    try {
      await removeEntry(entry.id)
      showToast(entry.fromPrep > 0 ? tr(`Removed ${entry.name}. Its portions are back.`, `Eltávolítva: ${entry.name}. Az adagok visszakerültek.`) : tr(`Removed ${entry.name}.`, `Eltávolítva: ${entry.name}.`))
    } catch {
      showToast(REMOVE_FAILED)
    }
  }

  async function eat(meal: PlannedView) {
    try {
      await eatPlanned(meal)
      showToast(`${tr('Logged', 'Naplózva:')} ${meal.loggable.name}.`)
    } catch {
      showToast(SAVE_FAILED)
    }
  }

  async function unplan(meal: PlannedView) {
    try {
      await removePlannedMeal(meal.id)
      showToast(tr(`Removed ${meal.loggable.name} from the plan.`, `Kivéve a tervből: ${meal.loggable.name}.`))
    } catch {
      showToast(REMOVE_FAILED)
    }
  }

  return (
    <Sheet title={title} detail={detail} done onClose={onClose}>
      <div className="meal-panel">
        <dl className="meal-summary" aria-label={planning ? tr('Planned and logged in this meal', 'Ehhez az étkezéshez tervezve és naplózva') : tr('Logged in this meal', 'Ehhez az étkezéshez naplózva')}>
          {SUMMARY.map(({ key, label, unit }) => (
            <div key={key} style={{ '--c': `var(--${key}, var(--muted))` } as React.CSSProperties}>
              <dt>{label}</dt>
              <dd>{shortAmount(key, eaten[key])}{unit}</dd>
            </div>
          ))}
        </dl>
        <div className="search-row">
          <input
            className="search" type="search" placeholder={tr('Search foods and recipes', 'Étel, recept keresése')} aria-label={tr('Search foods and recipes', 'Étel vagy recept keresése')}
            value={search} onChange={(event) => setSearch(event.target.value)}
          />
          <button className="btn soft accent" aria-label={tr('Scan barcode', 'Vonalkód beolvasása')} onClick={onScan}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V5h3M18 5h3v3M21 16v3h-3M6 19H3v-3M7 9v6M10.5 9v6M13.5 9v6M17 9v6" /></svg>
          </button>
        </div>
        {search.trim() ? <FoodResults items={items} search={search} onPick={onPick} /> : (
          <>
            {planning && planned.length === 0 && <p className="muted">{tr('Nothing planned yet.', 'Még nincs tervezve semmi.')}</p>}
            {planned.length > 0 && (
              <ul className="entries">
                {planned.map((meal) => (
                  <li key={meal.id} className="is-planned">
                    <button
                      className="entry-name"
                      onClick={() => onShow({ name: meal.loggable.name, kind: meal.item.kind, amount: meal.amount, totals: meal.totals, item: meal.loggable }, meal)}
                    >
                      {meal.loggable.name} ›
                      <span className="muted">{tr('Planned', 'Tervezve')} · {amountLabel(meal.item.kind, meal.amount)} · {formatAmount(meal.totals.kcal, 'kcal')}</span>
                    </button>
                    {canEat
                      ? <button className="btn soft accent" aria-label={tr(`I ate ${meal.loggable.name}`, `Megettem: ${meal.loggable.name}`)} onClick={() => eat(meal)}>{tr('I ate this', 'Megettem')}</button>
                      : <button className="remove" aria-label={tr(`Remove ${meal.loggable.name} from the plan`, `${meal.loggable.name} kivétele a tervből`)} onClick={() => unplan(meal)}>×</button>}
                  </li>
                ))}
              </ul>
            )}
            {quickAdd.length > 0 && (
              <section>
                <h3 className="label">{tr('Quick add', 'Gyors hozzáadás')}</h3>
                <div className="pills">
                  {quickAdd.map((item) => (
                    <button key={`${item.kind}:${item.id}`} aria-label={tr(`Add ${item.name}`, `${item.name} hozzáadása`)} onClick={() => onPick(item)}>
                      <span className="pill-name">{shortName(item.name)}</span>
                      <span className="muted">{formatAmount(totalsFor(item, item.serving).kcal, 'kcal')}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}
            {(!planning || entries.length > 0) && (
              <section>
                <h3 className="label">{tr('Logged', 'Naplózva')}</h3>
                {entries.length === 0 ? <p className="muted">{tr('Nothing logged yet.', 'Még nincs naplózva semmi.')}</p> : (
                  <ul className="entries">
                    {entries.map((entry) => (
                      <li key={entry.id}>
                        <button className="entry-name" onClick={() => showEntry(entry)}>{entry.name} ›<span className="muted">{amountLabel(entry.item.kind, amountFromLabel(entry.amountLabel))}</span></button>
                        <span>{formatAmount(entry.totals.kcal, 'kcal')}</span>
                        <button className="remove" aria-label={tr(`Remove ${entry.name}`, `${entry.name} eltávolítása`)} onClick={() => remove(entry)}>×</button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </Sheet>
  )
}
