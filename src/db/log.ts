import { amountFromLabel, amountLabel, fromEntry, totalsFor, type Loggable } from '../lib/loggable'
import { db, type Meal } from './db'

/** Logs an amount (portions of a recipe, or grams of a food) and uses up meal-prep portions. */
export async function logItem(item: Loggable, amount: number, meal: Meal, date: string): Promise<void> {
  await db.transaction('rw', db.logEntries, db.recipes, async () => {
    let fromPrep = 0
    if (item.kind === 'recipe') {
      const recipe = await db.recipes.get(item.id)
      if (recipe) {
        fromPrep = Math.min(amount, recipe.portionsLeft)
        await db.recipes.update(item.id, { portionsLeft: recipe.portionsLeft - fromPrep })
      }
    }
    await db.logEntries.add({
      id: crypto.randomUUID(),
      date,
      meal,
      item: { kind: item.kind, id: item.id },
      name: item.name,
      amountLabel: amountLabel(item.kind, amount),
      totals: totalsFor(item, amount),
      fromPrep,
      createdAt: Date.now(),
    })
  })
}

/** Changes how much was eaten, or at which meal. The values per gram or portion stay as they were logged. */
export async function changeEntry(id: string, amount: number, meal: Meal): Promise<void> {
  await db.transaction('rw', db.logEntries, db.recipes, async () => {
    const entry = await db.logEntries.get(id)
    if (!entry) return
    const before = amountFromLabel(entry.amountLabel)
    if (amount === before) {
      await db.logEntries.update(id, { meal })
      return
    }
    // Eating more uses up what is left from meal prep; eating less gives back what the smaller amount didn't use.
    const recipe = entry.item.kind === 'recipe' ? await db.recipes.get(entry.item.id) : undefined
    const fromPrep = amount < before
      ? Math.min(entry.fromPrep, amount)
      : entry.fromPrep + Math.min(amount - before, recipe?.portionsLeft ?? 0)
    if (recipe) await db.recipes.update(recipe.id, { portionsLeft: recipe.portionsLeft + entry.fromPrep - fromPrep })
    await db.logEntries.update(id, {
      meal, fromPrep, amountLabel: amountLabel(entry.item.kind, amount),
      totals: before > 0 ? totalsFor(fromEntry(entry, undefined), amount) : entry.totals,
    })
  })
}

/** Removes an entry and puts its meal-prep portions back. */
export async function removeEntry(id: string): Promise<void> {
  await db.transaction('rw', db.logEntries, db.recipes, async () => {
    const entry = await db.logEntries.get(id)
    if (!entry) return
    await db.logEntries.delete(id)
    const recipe = entry.fromPrep > 0 ? await db.recipes.get(entry.item.id) : undefined
    if (recipe) await db.recipes.update(recipe.id, { portionsLeft: recipe.portionsLeft + entry.fromPrep })
  })
}
