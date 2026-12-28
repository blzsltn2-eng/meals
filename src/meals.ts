import type { Meal } from './db/db'
import { tr } from './lib/language'

export const MEALS: { id: Meal; label: string }[] = [
  { id: 'breakfast', label: tr('Breakfast', 'Reggeli') },
  { id: 'lunch', label: tr('Lunch', 'Ebéd') },
  { id: 'dinner', label: tr('Dinner', 'Vacsora') },
  { id: 'snacks', label: tr('Snacks', 'Nasi') },
]

export const mealName = (id: Meal) => MEALS.find((meal) => meal.id === id)!.label

const TO_MEAL: Record<Meal, string> = { breakfast: 'a reggelihez', lunch: 'az ebédhez', dinner: 'a vacsorához', snacks: 'a nasihoz' }
/** "Add to lunch". Hungarian changes the ending of the word, so each meal has its own form. */
export const addToMeal = (id: Meal) => tr(`Add to ${mealName(id).toLocaleLowerCase()}`, `Hozzáadás ${TO_MEAL[id]}`)
