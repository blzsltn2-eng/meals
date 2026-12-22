import { addDays } from '../lib/dates'
import { pickQuickAdd, type Loggable } from '../lib/loggable'
import type { LogEntry, Meal } from './db'
import { starterId } from './starterFoods'

/** Everyday foods that fill the quick-add buttons until you have logged enough of your own. */
const BASICS: Record<Meal, string[]> = {
  // Egg, oats, coffee, yogurt, banana, apple, bread, whole milk, blueberries
  breakfast: [748967, 2346396, 171890, 2259793, 1105314, 1750341, 172688, 746782, 2346411].map(starterId),
  // Bread, cooked chicken, cooked rice, tuna, egg, ham, tomato, cucumber, mozzarella
  lunch: [172688, 331960, 168878, 334194, 748967, 332397, 1999634, 2346406, 329370].map(starterId),
  // Cooked chicken, cooked rice, potato, pasta, salmon, broccoli, carrot, tomato, olive oil
  dinner: [331960, 168878, 2346403, 169736, 2684441, 747447, 2258586, 1999634, 171413].map(starterId),
  // Apple, banana, yogurt, almonds, dark chocolate, orange, coffee, strawberries, peanut butter
  snacks: [1750341, 1105314, 2259793, 2346393, 170273, 746771, 171890, 2346409, 2262072].map(starterId),
}

/** Only what you ate lately says what is usual now. */
export const usualSince = (today: string) => addDays(today, -60)

/** The quick-add foods of each meal. `recent` are the entries since `usualSince`. */
export function usualFoods(items: Loggable[], recent: LogEntry[]): Record<Meal, Loggable[]> {
  const pick = (meal: Meal) => pickQuickAdd(meal, items, recent, BASICS[meal])
  return { breakfast: pick('breakfast'), lunch: pick('lunch'), dinner: pick('dinner'), snacks: pick('snacks') }
}
