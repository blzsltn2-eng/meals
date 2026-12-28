import { checkShopping, type PlanData } from '../db/plan'
import { addDays } from '../lib/dates'
import { tr } from '../lib/language'
import { formatWeight, shoppingList } from '../lib/shopping'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

interface Props {
  plan: PlanData
  monday: string
  title: string
  today: string
  onClose: () => void
}

export function ShoppingSheet({ plan, monday, title, today, onClose }: Props) {
  const lines = shoppingList(plan.planned, plan.recipes, plan.foods, monday, addDays(monday, 6), today)
    .map((line) => ({ ...line, id: `${monday}:${line.foodId}` }))
    .map((line) => ({ ...line, done: (plan.shopping.get(line.id) ?? 0) >= line.grams }))
  const categories = [...new Set(lines.map((line) => line.category))]

  async function copy() {
    const text = lines.filter((line) => !line.done).map((line) => `${line.name}: ${formatWeight(line.grams)}`).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      showToast(tr('List copied.', 'Lista kimásolva.'))
    } catch {
      showToast(tr("Couldn't copy the list.", 'Nem sikerült kimásolni a listát.'))
    }
  }

  return (
    <Sheet title={title} detail={lines.length > 0 ? tr(
        `${lines.filter((line) => !line.done).length} of ${lines.length} left to buy`,
        `Még ${lines.filter((line) => !line.done).length} van hátra ennyiből: ${lines.length}`,
      ) : undefined} onClose={onClose}>
      {lines.length === 0 ? <p>{tr('Nothing to buy. The list fills up when you plan meals for this week.', 'Nincs mit venni. A lista akkor telik meg, ha étkezéseket tervezel erre a hétre.')}</p> : (
        <>
          <p className="small muted">{tr('Cooked portions are used first, and the rest is for full recipes. Foods marked “always at home” are left out.', 'Először a kész adagok fogynak el, a többi teljes receptekhez kell. Ami „mindig van otthon”, az kimarad.')}</p>
          <div>
            {categories.map((category) => (
              <section key={category} className="shopping" aria-label={category}>
                <p className="label">{category}</p>
                {lines.filter((line) => line.category === category).map((line) => (
                  <label key={line.id}>
                    <input
                      type="checkbox" checked={line.done}
                      onChange={() => checkShopping(line.id, line.done ? null : line.grams).catch(() => showToast(tr("Couldn't save the tick.", 'Nem sikerült menteni a pipát.')))}
                    />
                    <span>{line.name}</span>
                    <span className="muted">{formatWeight(line.grams)}</span>
                  </label>
                ))}
              </section>
            ))}
          </div>
        </>
      )}
      <div className="actions">
        <button className="btn neutral" onClick={onClose}>{tr('Close', 'Bezárás')}</button>
        <button className="btn primary" disabled={lines.every((line) => line.done)} onClick={copy}>{tr('Copy list', 'Lista másolása')}</button>
      </div>
    </Sheet>
  )
}
