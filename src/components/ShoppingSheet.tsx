import { checkShopping, type PlanData } from '../db/plan'
import { addDays } from '../lib/dates'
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
      showToast('List copied.')
    } catch {
      showToast("Couldn't copy the list.")
    }
  }

  return (
    <Sheet title={title} detail={lines.length > 0 ? `${lines.filter((line) => !line.done).length} of ${lines.length} left to buy` : undefined} onClose={onClose}>
      {lines.length === 0 ? <p>Nothing to buy. The list fills up when you plan meals for this week.</p> : (
        <>
          <p className="small muted">Cooked portions are used first, and the rest is for full recipes. Foods marked “always at home” are left out.</p>
          <div>
            {categories.map((category) => (
              <section key={category} className="shopping" aria-label={category}>
                <p className="label">{category}</p>
                {lines.filter((line) => line.category === category).map((line) => (
                  <label key={line.id}>
                    <input
                      type="checkbox" checked={line.done}
                      onChange={() => checkShopping(line.id, line.done ? null : line.grams).catch(() => showToast("Couldn't save the tick."))}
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
        <button className="btn neutral" onClick={onClose}>Close</button>
        <button className="btn primary" disabled={lines.every((line) => line.done)} onClick={copy}>Copy list</button>
      </div>
    </Sheet>
  )
}
