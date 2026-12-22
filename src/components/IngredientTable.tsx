import type { Loggable } from '../lib/loggable'
import { NUTRIENT_KEYS, scaleTotals, type Amount, type NutrientKey, type Totals } from '../lib/nutrition'

const HEADS: Record<NutrientKey, { short: string; full: string }> = {
  kcal: { short: 'kcal', full: 'Calories' },
  protein: { short: 'Prot', full: 'Protein in grams' },
  carbs: { short: 'Carb', full: 'Carbs in grams' },
  fat: { short: 'Fat', full: 'Fat in grams' },
  salt: { short: 'Salt', full: 'Salt in grams' },
}

/** Short enough for a narrow column: "12", "12+" when part of it is unknown, "?" when all of it is. */
function cell(key: NutrientKey, { known, complete }: Amount): string {
  const text = known.toLocaleString('en-GB', { maximumFractionDigits: key === 'kcal' ? 0 : 1 })
  if (complete) return text
  return text === '0' ? '?' : `${text}+`
}

const grams = (value: number) => `${value.toLocaleString('en-GB', { maximumFractionDigits: value < 10 ? 1 : 0 })} g`

/** What is in `portions` of a recipe. Shows nothing for a single food. */
export function IngredientTable({ item, portions }: { item: Loggable; portions: number }) {
  if (item.ingredients.length === 0) return null
  const weight = item.ingredients.reduce((sum, ingredient) => sum + ingredient.grams, 0)
  const total = scaleTotals(item.perUnit, portions)
  const cells = (totals: Totals) => NUTRIENT_KEYS.map((key) => <td key={key}>{cell(key, totals[key])}</td>)

  return (
    <div>
      <p><strong>{grams(weight * portions)}</strong> of ingredients{portions !== 1 && <span className="muted"> · 1 portion is {grams(weight)}</span>}</p>
      <p className="small muted">Weighed as in the recipe. The cooked weight can differ.</p>
      <table className="ingredient-table">
        <thead>
          <tr>
            <th scope="col">Ingredient</th>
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
          <tr><th scope="row">Total</th>{cells(total)}</tr>
        </tfoot>
      </table>
      {NUTRIENT_KEYS.some((key) => !total[key].complete) && (
        <p className="small muted">? means not known, and + means at least this much.</p>
      )}
    </div>
  )
}
