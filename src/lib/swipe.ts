/** Swipes that start this close to the side belong to the phone (iPhone and Samsung use them for Back). */
const EDGE = 28

export const startsAtEdge = (x: number, width: number) => x < EDGE || x > width - EDGE

/** What a finger is doing. Undecided until it has moved a little; mostly sideways counts as a swipe. */
export function direction(dx: number, dy: number): 'undecided' | 'swipe' | 'scroll' {
  if (Math.hypot(dx, dy) < 10) return 'undecided'
  return Math.abs(dx) > Math.abs(dy) * 1.5 ? 'swipe' : 'scroll'
}

/** How many tabs to move when the finger lifts: a long drag or a quick flick counts, a small nudge doesn't. */
export function swipeStep(dx: number, ms: number, width: number): -1 | 0 | 1 {
  const far = Math.abs(dx) > width * 0.3
  const flicked = Math.abs(dx) > 40 && Math.abs(dx) / Math.max(ms, 1) > 0.4
  if (!far && !flicked) return 0
  return dx < 0 ? 1 : -1 // moving the page left brings in the tab on the right
}
