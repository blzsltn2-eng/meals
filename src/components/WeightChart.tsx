import type { Weight } from '../db/db'
import { fromDayKey, showDate } from '../lib/dates'
import { formatNumber } from '../lib/format'
import { tr } from '../lib/language'

/** Weights oldest first, at least two. Spaced by date, so a missed week shows as a longer line. */
export function WeightChart({ weights }: { weights: Weight[] }) {
  const time = (weight: Weight) => fromDayKey(weight.date).getTime()
  const first = weights[0]!
  const last = weights.at(-1)!
  const highest = Math.max(...weights.map((weight) => weight.kg))
  // At least 2 kg from top to bottom, so tiny daily changes don't look dramatic.
  const range = Math.max(2, highest - Math.min(...weights.map((weight) => weight.kg)))
  const points = weights.map((weight) => ({
    x: ((time(weight) - time(first)) / (time(last) - time(first))) * 316 + 4,
    y: ((highest - weight.kg) / range) * 56 + 4,
  }))
  const label = ({ date, kg }: Weight) => `${formatNumber(kg)} kg · ${showDate(date, { day: 'numeric', month: 'short' })}`

  return (
    <figure className="card chart">
      <svg viewBox="0 0 324 64" role="img" aria-label={tr(`Weight went from ${label(first)} to ${label(last)}`, `Testsúly: először ${label(first)}, legutóbb ${label(last)}`)}>
        <polyline points={points.map(({ x, y }) => `${x},${y}`).join(' ')} />
        <circle cx={points.at(-1)!.x} cy={points.at(-1)!.y} r="5" />
      </svg>
      <figcaption className="small muted split"><span>{label(first)}</span><span>{label(last)}</span></figcaption>
    </figure>
  )
}
