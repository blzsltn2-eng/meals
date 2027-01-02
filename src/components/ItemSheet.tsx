import type { PlannedView } from '../db/plan'
import { tr } from '../lib/language'
import { amountLabel } from '../lib/loggable'
import { IngredientTable } from './IngredientTable'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'

/** How much of something is planned for a meal, and what is in it. */
export function ItemSheet({ planned: { loggable, amount, totals }, onClose, children }: { planned: PlannedView; children: React.ReactNode; onClose: () => void }) {
  return (
    <Sheet title={loggable.name} detail={amountLabel(loggable.kind, amount)} onClose={onClose}>
      {loggable.ingredients.length > 0 ? <IngredientTable item={loggable} portions={amount} /> : <NutrientList totals={totals} />}
      {children}
      <button className="btn neutral" onClick={onClose}>{tr('Back', 'Vissza')}</button>
    </Sheet>
  )
}
