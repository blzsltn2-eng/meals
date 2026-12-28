import type { ItemKind } from '../db/db'
import { tr } from '../lib/language'
import { amountLabel, totalsFor, type Loggable } from '../lib/loggable'
import { sameTotals, type Totals } from '../lib/nutrition'
import { IngredientTable } from './IngredientTable'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'

/** Something in a meal, logged or planned. */
export interface MealItem {
  name: string
  kind: ItemKind
  amount: number
  totals: Totals
  /** The food or recipe as it is now. Missing if it was deleted after logging. */
  item: Loggable | undefined
}

/** How much of something is in a meal, and what is in it. */
export function ItemSheet({ shown: { name, kind, amount, totals, item }, onClose, children }: { shown: MealItem; children?: React.ReactNode; onClose: () => void }) {
  const hasTable = item !== undefined && item.ingredients.length > 0
  // Logged totals never change, but the recipe may have been edited since.
  const changed = hasTable && !sameTotals(totals, totalsFor(item, amount))

  return (
    <Sheet title={name} detail={amountLabel(kind, amount)} onClose={onClose}>
      {hasTable && <IngredientTable item={item} portions={amount} />}
      {changed && <p className="small over">{tr('This recipe or its foods changed after you logged it. The table shows it as it is now; the values below are what was logged.', 'A recept vagy a hozzávalói változtak a naplózás óta. A táblázat a mostani állapotot mutatja, alatta a naplózott értékek vannak.')}</p>}
      {kind === 'recipe' && !hasTable && <p className="muted">{tr('This recipe was deleted, so its ingredients can’t be shown.', 'Ezt a receptet törölted, ezért a hozzávalói nem láthatók.')}</p>}
      {(!hasTable || changed) && <NutrientList totals={totals} />}
      {children}
      <button className="btn neutral" onClick={onClose}>{tr('Back', 'Vissza')}</button>
    </Sheet>
  )
}
