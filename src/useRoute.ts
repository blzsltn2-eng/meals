import { useSyncExternalStore } from 'react'

export const TABS = ['today', 'plan', 'recipes', 'sport'] as const
export type Tab = (typeof TABS)[number]

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

/** The open screen lives in the address (#/sport/progress), so Back and reload just work. */
export function useRoute(): { tab: Tab; sub: string | undefined } {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  const [name, sub] = hash.replace('#/', '').split('/')
  return { tab: TABS.find((tab) => tab === name) ?? 'today', sub }
}
