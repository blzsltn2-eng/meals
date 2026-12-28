import { formatKcal } from '../lib/format'
import type { MacroTargets } from '../lib/energy'
import { tr } from '../lib/language'

const RADIUS = 63
const LENGTH = 2 * Math.PI * RADIUS

interface Props {
  eaten: number
  target: number
  macros: MacroTargets
}

/** The filled part is what you've eaten; its colours show where those calories came from. */
export function CalorieRing({ eaten, target, macros }: Props) {
  const left = target - eaten
  const parts = [
    { key: 'protein', kcal: macros.protein * 4 },
    { key: 'carbs', kcal: macros.carbs * 4 },
    { key: 'fat', kcal: macros.fat * 9 },
  ]
  const macroKcal = parts.reduce((sum, part) => sum + part.kcal, 0)
  // Label calories rarely equal the macro sum exactly, so share out the eaten part.
  const filled = Math.min(eaten / target, 1)
  let start = 0

  return (
    <div className="ring">
      <svg viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={RADIUS} stroke="var(--track)" />
        {macroKcal === 0 && filled > 0 && (
          <circle cx="70" cy="70" r={RADIUS} stroke="var(--mint)" strokeDasharray={`${filled * LENGTH} ${LENGTH}`} />
        )}
        {macroKcal > 0 && parts.map((part) => {
          const size = (part.kcal / macroKcal) * filled * LENGTH
          const offset = -start
          start += size
          return (
            <circle
              key={part.key} cx="70" cy="70" r={RADIUS} stroke={`var(--${part.key})`}
              strokeDasharray={`${size} ${LENGTH}`} strokeDashoffset={offset}
            />
          )
        })}
      </svg>
      <p>
        <strong>{formatKcal(Math.abs(left))}</strong>
        <span className="small muted">{left < 0 ? tr('kcal over', 'kcal túllépés') : tr('kcal left', 'kcal maradt')}</span>
      </p>
    </div>
  )
}
