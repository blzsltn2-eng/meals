import { language, type Language } from '../lib/language'
import { STARTER_ACTIVITIES } from '../lib/sport'
import { db, type Food } from './db'
import { FOOD_CATEGORIES, starterId } from './starterFoods'

type Names = Record<Language, string>

const DONE = 'data-language'

/** Changes a name only if it is still exactly ours, so anything you typed yourself stays. */
function translated(names: Names | undefined, now: string): string {
  return names && (now === names.en || now === names.hu) ? names[language] : now
}

/** Starter foods, their categories and starter sports are saved as text, so they need translating in the database. */
export async function translateSaved(): Promise<void> {
  const { default: list } = await import('./starterFoods.json')
  const foods = new Map<string, Names>(list.map((food) => [starterId(food.fdcId), { en: food.name, hu: food.nameHu }]))
  const sports = new Map(STARTER_ACTIVITIES.map((activity) => [activity.id, activity]))

  await db.transaction('rw', [db.foods, db.logEntries, db.activities, db.workouts, db.plannedSport], async () => {
    await db.foods.toCollection().modify((food) => {
      food.name = translated(foods.get(food.id), food.name)
      food.category = translated(FOOD_CATEGORIES.find((names) => names.en === food.category || names.hu === food.category), food.category)
    })
    await db.logEntries.toCollection().modify((entry) => {
      entry.name = translated(foods.get(entry.item.id), entry.name)
    })
    await db.activities.toCollection().modify((activity) => {
      const starter = sports.get(activity.id)
      activity.name = translated(starter?.name, activity.name)
      activity.detail = translated(starter?.detail, activity.detail)
    })
    const renameSport = (item: { activityId: string; name: string }) => {
      item.name = translated(sports.get(item.activityId)?.name, item.name)
    }
    await db.workouts.toCollection().modify(renameSport)
    await db.plannedSport.toCollection().modify(renameSport)
  })
}

/** Foods whose name isn't one of ours in the app's language: added by you, an AI or a barcode, or renamed. */
export async function untranslatedFoods(foods: Food[]): Promise<Food[]> {
  const { default: list } = await import('./starterFoods.json')
  const ours = new Map(list.map((food) => [starterId(food.fdcId), language === 'hu' ? food.nameHu : food.name]))
  return foods.filter((food) => ours.get(food.id) !== food.name)
}

/** Gives foods another name, also in the log. All or none. Returns how many changed. */
export async function renameFoods(names: { id: string; before: string; after: string }[]): Promise<number> {
  const wanted = new Map(names.map((name) => [name.id, name]))
  return db.transaction('rw', db.foods, db.logEntries, async () => {
    await db.logEntries.filter(({ item }) => item.kind === 'food' && wanted.has(item.id)).modify((entry) => {
      const { before, after } = wanted.get(entry.item.id)!
      if (entry.name === before) entry.name = after
    })
    return db.foods.where('id').anyOf([...wanted.keys()]).modify((food) => {
      food.name = wanted.get(food.id)!.after
    })
  })
}

/** Runs at the start of the app, but only does something after the language changed. */
export async function keepTranslated(): Promise<void> {
  if (localStorage.getItem(DONE) === language) return
  await translateSaved()
  localStorage.setItem(DONE, language)
}
