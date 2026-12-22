import { useSyncExternalStore } from 'react'

export const TABS = ['today', 'plan', 'recipes', 'sport'] as const
export type Tab = (typeof TABS)[number]

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function readTab(): Tab {
  const name = window.location.hash.replace('#/', '')
  return TABS.find((tab) => tab === name) ?? 'today'
}

/** The open tab lives in the address (#/recipes), so Back and reload just work. */
export function useTab(): Tab {
  return useSyncExternalStore(subscribe, readTab)
}
