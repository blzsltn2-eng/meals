import { isHousehold } from '../lib/defaults'
import type { FoodValues } from '../lib/forms'
import { db, type Food } from './db'
import { getSettings, saveSettings } from './settings'

export const starterId = (fdcId: number) => `usda-${fdcId}`

/** Adds the USDA foods on the very first start. The list is only loaded when it's needed. */
export async function addStarterFoods(): Promise<void> {
  if ((await getSettings()).hasStarterFoods) return
  const { default: list } = await import('./starterFoods.json')
  const foods = list.map(({ fdcId, ...values }: Omit<FoodValues, 'homemade' | 'atHome'> & { fdcId: number }): Food => ({
    ...values,
    id: starterId(fdcId),
    homemade: null,
    atHome: isHousehold(values.name),
    barcode: null,
    source: 'usda',
    createdAt: 0, // sorts your own foods first under "Newest"
  }))
  await db.transaction('rw', db.foods, db.settings, async () => {
    await db.foods.bulkPut(foods)
    await saveSettings({ hasStarterFoods: true })
  })
}
