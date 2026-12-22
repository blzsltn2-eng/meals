import { useEffect, useRef } from 'react'
import { direction, startsAtEdge, swipeStep } from './lib/swipe'
import { TABS, type Tab } from './useRoute'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Swipe left or right on the page to go to the next or previous tab. */
export function useSwipe(tab: Tab) {
  const ref = useRef<HTMLElement>(null)
  /** Which way the last swipe went, so the new page slides in from that side. */
  const cameFrom = useRef(0)

  useEffect(() => {
    const page = ref.current
    if (!page) return
    if (cameFrom.current && !calm()) {
      page.animate([{ transform: `translateX(${cameFrom.current * 40}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' })
    }
    cameFrom.current = 0

    let start: { x: number; y: number; time: number; swiping: boolean } | null = null

    /** The page follows the finger, and only a little where there is no next tab. */
    const offset = (dx: number) => (TABS[TABS.indexOf(tab) + (dx < 0 ? 1 : -1)] ? dx : dx * 0.2)
    const place = (dx: number) => { page.style.transform = dx ? `translateX(${dx}px)` : '' }
    const settle = (dx: number) => {
      place(0)
      if (!calm()) page.animate([{ transform: `translateX(${offset(dx)}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    }

    function onStart(event: TouchEvent) {
      if (start?.swiping) place(0)
      start = null
      const touch = event.touches[0]!
      const blocked = event.touches.length > 1 || startsAtEdge(touch.clientX, window.innerWidth)
        // Panels live inside the page; text fields need sideways drags to move the cursor.
        || (event.target as Element).closest('dialog, input, textarea, select')
      if (!blocked) start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp, swiping: false }
    }

    function onMove(event: TouchEvent) {
      if (!start) return
      const dx = event.touches[0]!.clientX - start.x
      if (!start.swiping) {
        const kind = direction(dx, event.touches[0]!.clientY - start.y)
        if (kind === 'scroll') start = null
        if (kind !== 'swipe') return
        start!.swiping = true
      }
      place(offset(dx))
    }

    function onEnd(event: TouchEvent) {
      if (!start?.swiping) return void (start = null)
      const dx = event.changedTouches[0]!.clientX - start.x
      const step = event.type === 'touchcancel' ? 0 : swipeStep(dx, event.timeStamp - start.time, window.innerWidth)
      const next = TABS[TABS.indexOf(tab) + step]
      start = null
      if (!step || !next) return settle(dx)
      // Leaving a field saves it, just as when you tap a tab.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      cameFrom.current = step
      place(0)
      window.location.hash = `#/${next}`
    }

    page.addEventListener('touchstart', onStart, { passive: true })
    page.addEventListener('touchmove', onMove, { passive: true })
    page.addEventListener('touchend', onEnd)
    page.addEventListener('touchcancel', onEnd)
    return () => {
      page.removeEventListener('touchstart', onStart)
      page.removeEventListener('touchmove', onMove)
      page.removeEventListener('touchend', onEnd)
      page.removeEventListener('touchcancel', onEnd)
    }
  }, [tab])

  return ref
}
