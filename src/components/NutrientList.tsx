import { tr } from '../lib/language'
import { formatAmount, type Totals } from '../lib/nutrition'

const ROWS = [
  { key: 'kcal', label: tr('Calories', 'Kalória'), unit: 'kcal', decimals: 0 },
  { key: 'protein', label: tr('Protein', 'Fehérje'), unit: 'g', decimals: 1 },
  { key: 'carbs', label: tr('Carbs', 'Szénhidrát'), unit: 'g', decimals: 1 },
  { key: 'fat', label: tr('Fat', 'Zsír'), unit: 'g', decimals: 1 },
  { key: 'salt', label: tr('Salt', 'Só'), unit: 'g', decimals: 1 },
] as const

export function NutrientList({ totals }: { totals: Totals }) {
  return (
    <dl className="nutrients">
      {ROWS.map(({ key, label, unit, decimals }) => (
        <div key={key}>
          <dt className="muted">{label}</dt>
          <dd>{formatAmount(totals[key], unit, decimals)}</dd>
        </div>
      ))}
    </dl>
  )
}
