import { BACKUP_APP, BACKUP_VERSION, type Backup } from '../lib/backup'
import { db } from './db'
import { getSettings } from './settings'
import { translateSaved } from './translate'

export async function createBackup(): Promise<Backup> {
  // One transaction, so the file is a single consistent moment.
  return db.transaction('r', db.tables, async () => ({
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      foods: await db.foods.toArray(),
      recipes: await db.recipes.toArray(),
      logEntries: await db.logEntries.toArray(),
      settings: [await getSettings()],
      activities: await db.activities.toArray(),
      workouts: await db.workouts.toArray(),
      weights: await db.weights.toArray(),
      plannedMeals: await db.plannedMeals.toArray(),
      plannedSport: await db.plannedSport.toArray(),
      shopping: await db.shopping.toArray(),
    },
  }))
}

/** Replaces everything. If any part fails, the transaction undoes it all and the old data stays. */
export async function restoreBackup({ data }: Backup): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()))
    await db.foods.bulkAdd(data.foods)
    await db.recipes.bulkAdd(data.recipes)
    await db.logEntries.bulkAdd(data.logEntries)
    await db.settings.bulkAdd(data.settings)
    await db.activities.bulkAdd(data.activities)
    await db.workouts.bulkAdd(data.workouts)
    await db.weights.bulkAdd(data.weights)
    await db.plannedMeals.bulkAdd(data.plannedMeals)
    await db.plannedSport.bulkAdd(data.plannedSport)
    await db.shopping.bulkAdd(data.shopping)
  })
  // The file may be in the other language. If this fails, the names stay as they are, but the data is in.
  await translateSaved().catch(() => {})
}
