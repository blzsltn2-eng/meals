import { isHousehold } from '../lib/defaults'
import type { FoodValues } from '../lib/forms'
import { tr } from '../lib/language'
import { db, type Food } from './db'
import { getSettings, saveSettings } from './settings'

export const starterId = (fdcId: number) => `usda-${fdcId}`

/** The categories of the starter foods, in both languages. */
export const FOOD_CATEGORIES = [
  { en: 'Eggs and dairy', hu: 'Tojás és tejtermék' },
  { en: 'Meat', hu: 'Hús' },
  { en: 'Fish', hu: 'Hal' },
  { en: 'Grains and bread', hu: 'Gabona és pékáru' },
  { en: 'Beans', hu: 'Hüvelyesek' },
  { en: 'Vegetables', hu: 'Zöldség' },
  { en: 'Fruit', hu: 'Gyümölcs' },
  { en: 'Nuts and seeds', hu: 'Olajos magvak' },
  { en: 'Fats and sauces', hu: 'Zsiradék és szósz' },
  { en: 'Basics and drinks', hu: 'Alapanyag és ital' },
]

/** Adds the USDA foods on the very first start. The list is only loaded when it's needed. */
export async function addStarterFoods(): Promise<void> {
  if ((await getSettings()).hasStarterFoods) return
  const { default: list } = await import('./starterFoods.json')
  const foods = list.map(({ fdcId, nameHu, ...values }: Omit<FoodValues, 'homemade' | 'atHome'> & { fdcId: number; nameHu: string }): Food => ({
    ...values,
    name: tr(values.name, nameHu),
    category: tr(values.category, FOOD_CATEGORIES.find(({ en }) => en === values.category)!.hu),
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
