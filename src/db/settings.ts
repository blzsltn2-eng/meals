import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Settings } from './db'

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  dailyKcal: 2000,
  saltLimitG: 5,
  sportPercent: 50,
  hasStarterFoods: false,
  lastBackupAt: null,
}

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

/** Every screen reads the target from here. Undefined for a moment while loading. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(getSettings)
}
