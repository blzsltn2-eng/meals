import { useLiveQuery } from 'dexie-react-hooks'
import { DEFAULT_SETTINGS } from '../lib/defaults'
import { db, type Settings } from './db'

export async function getSettings(): Promise<Settings> {
  // Defaults first, so a setting added in a later version has a value on old phones too.
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('main')) }
}

export async function saveSettings(changes: Partial<Omit<Settings, 'id'>>): Promise<void> {
  // A transaction keeps read and write together, so two quick saves can't undo each other.
  await db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...changes })
  })
}

/** Undefined for a moment while loading. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings)
}
