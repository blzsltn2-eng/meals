import { locale, tr } from '../lib/language'
import type { Loggable } from '../lib/loggable'
import { NUTRIENT_KEYS, scaleTotals, shortAmount, type NutrientKey, type Totals } from '../lib/nutrition'

const HEADS: Record<NutrientKey, { short: string; full: string }> = {
  kcal: { short: 'kcal', full: tr('Calories', 'Kalória') },
  protein: { short: tr('Prot', 'Feh.'), full: tr('Protein in grams', 'Fehérje grammban') },
  carbs: { short: tr('Carb', 'Szh.'), full: tr('Carbs in grams', 'Szénhidrát grammban') },
  fat: { short: tr('Fat', 'Zsír'), full: tr('Fat in grams', 'Zsír grammban') },
  salt: { short: tr('Salt', 'Só'), full: tr('Salt in grams', 'Só grammban') },
}

const grams = (value: number) => `${value.toLocaleString(locale, { maximumFractionDigits: value < 10 ? 1 : 0 })} g`

/** What is in `portions` of a recipe. Shows nothing for a single food. */
export function IngredientTable({ item, portions }: { item: Loggable; portions: number }) {
  if (item.ingredients.length === 0) return null
  const weight = item.ingredients.reduce((sum, ingredient) => sum + ingredient.grams, 0)
  const total = scaleTotals(item.perUnit, portions)
  const cells = (totals: Totals) => NUTRIENT_KEYS.map((key) => <td key={key}>{shortAmount(key, totals[key])}</td>)

  return (
    <div>
      <p><strong>{grams(weight * portions)}</strong> {tr('of ingredients', 'hozzávaló')}{portions !== 1 && <span className="muted"> · {tr('1 portion is', '1 adag:')} {grams(weight)}</span>}</p>
      <p className="small muted">{tr('Weighed as in the recipe. The cooked weight can differ.', 'A receptben megadott súly. A kész étel súlya eltérhet.')}</p>
      <table className="ingredient-table">
        <thead>
          <tr>
            <th scope="col">{tr('Ingredient', 'Hozzávaló')}</th>
            {NUTRIENT_KEYS.map((key) => <th key={key} scope="col" aria-label={HEADS[key].full} style={{ '--c': `var(--${key}, var(--muted))` } as React.CSSProperties}>{HEADS[key].short}</th>)}
          </tr>
        </thead>
        <tbody>
          {item.ingredients.map((ingredient, index) => (
            <tr key={index}>
              <th scope="row">{ingredient.name}<span className="muted">{grams(ingredient.grams * portions)}</span></th>
              {cells(scaleTotals(ingredient.totals, portions))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><th scope="row">{tr('Total', 'Összesen')}</th>{cells(total)}</tr>
        </tfoot>
      </table>
      {NUTRIENT_KEYS.some((key) => !total[key].complete) && (
        <p className="small muted">{tr('? means not known, and + means at least this much.', 'A ? jelentése: ismeretlen, a + jelentése: legalább ennyi.')}</p>
      )}
    </div>
  )
}
