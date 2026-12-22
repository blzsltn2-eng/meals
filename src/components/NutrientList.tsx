import { formatAmount, type Totals } from '../lib/nutrition'

const ROWS = [
  { key: 'kcal', label: 'Calories', unit: 'kcal', decimals: 0 },
  { key: 'protein', label: 'Protein', unit: 'g', decimals: 1 },
  { key: 'carbs', label: 'Carbs', unit: 'g', decimals: 1 },
  { key: 'fat', label: 'Fat', unit: 'g', decimals: 1 },
  { key: 'salt', label: 'Salt', unit: 'g', decimals: 1 },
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
