/** Weekly weights, oldest first. Needs at least two. */
export function WeightChart({ weights }: { weights: number[] }) {
  const first = weights[0]!
  const last = weights.at(-1)!
  const highest = Math.max(...weights)
  const range = highest - Math.min(...weights) || 1
  const points = weights
    .map((kg, index) => `${(index / (weights.length - 1)) * 316 + 4},${((highest - kg) / range) * 56 + 4}`)
    .join(' ')

  return (
    <figure className="card chart">
      <svg viewBox="0 0 324 64" role="img" aria-label={`Weight went from ${first} kg to ${last} kg`}>
        <polyline points={points} />
      </svg>
      <figcaption className="small muted split"><span>{first} kg</span><span>{last} kg</span></figcaption>
    </figure>
  )
}
