import { useState } from 'react'
import type { Food, ItemKind, LogEntry, Meal } from '../db/db'
import { changeEntry, logItem, removeEntry } from '../db/log'
import { eatPlanned, planMeal, removePlannedMeal, type PlannedView } from '../db/plan'
import { longDate } from '../lib/dates'
import type { FoodDraft } from '../lib/forms'
import { tr } from '../lib/language'
import { amountFromLabel, fromEntry, totalsFor, type Loggable } from '../lib/loggable'
import { addTotals, sameTotals, type Totals } from '../lib/nutrition'
import { categoriesOf } from '../lib/recipeList'
import { addToMeal, mealName } from '../meals'
import { AmountSheet } from './AmountSheet'
import { FoodEditor } from './FoodEditor'
import { ItemSheet } from './ItemSheet'
import { MealSheet } from './MealSheet'
import { ScanSheet, type Scanned } from './ScanSheet'
import { showToast } from './Toast'
import { REMOVE_FAILED, SAVE_FAILED } from './messages'

type Step =
  | { at: 'meal' | 'scan' }
  | { at: 'new-food'; draft: FoodDraft; scanned: Scanned }
  | { at: 'amount'; kind: ItemKind; id: string; planned?: PlannedView }
  | { at: 'item'; planned: PlannedView }
  | { at: 'entry'; entry: LogEntry }

interface Props {
  meal: Meal
  date: string
  today: string
  /** What adding does: log it as eaten, or put it in the plan. */
  adds: 'log' | 'plan'
  /** Everything logged and planned on this day; other meals are left out here. */
  entries: LogEntry[]
  planned: PlannedView[]
  quickAdd: Record<Meal, Loggable[]>
  items: Loggable[]
  foods: Map<string, Food>
  /** The day so far, to preview what's left when logging. */
  day?: { eaten: Totals; budget: number; saltLimit: number }
  onClose: () => void
}

/** The panel of one meal and every step from it. The Today and Plan pages both open this. */
export function MealFlow({ meal, date, today, adds, entries, planned, quickAdd, items, foods, day, onClose }: Props) {
  const [step, setStep] = useState<Step>({ at: 'meal' })
  const back = () => setStep({ at: 'meal' })
  const canEat = date <= today

  async function remove(entry: LogEntry) {
    try {
      await removeEntry(entry.id)
      showToast(entry.fromPrep > 0 ? tr(`Removed ${entry.name}. Its portions are back.`, `Eltávolítva: ${entry.name}. Az adagok visszakerültek.`) : tr(`Removed ${entry.name}.`, `Eltávolítva: ${entry.name}.`))
      back()
    } catch {
      showToast(REMOVE_FAILED)
    }
  }

  async function run(task: () => Promise<unknown>, done: string) {
    try {
      await task()
      showToast(done)
      back()
    } catch {
      showToast(SAVE_FAILED)
    }
  }

  if (step.at === 'scan') {
    return (
      <ScanSheet
        foods={foods} onClose={back}
        onKnown={(id) => setStep({ at: 'amount', kind: 'food', id })}
        onNew={(draft, scanned) => setStep({ at: 'new-food', draft, scanned })}
      />
    )
  }
  if (step.at === 'new-food') {
    return (
      <FoodEditor
        startDraft={step.draft} scanned={step.scanned} foods={foods} categories={categoriesOf([...foods.values()])}
        onSaved={(id) => setStep({ at: 'amount', kind: 'food', id })}
        // Also called after saving; then the next step is already open and stays.
        onClose={() => setStep((now) => (now.at === 'new-food' ? { at: 'meal' } : now))}
      />
    )
  }
  if (step.at === 'amount') {
    // Looked up here, so a food that was saved a moment ago appears as soon as it's there.
    const item = items.find((other) => other.kind === step.kind && other.id === step.id)
    if (!item) return null
    const plans = adds === 'plan' || step.planned
    return (
      <AmountSheet
        item={item} meal={meal} canChangeMeal={!!step.planned} startAmount={step.planned?.amount} day={plans ? undefined : day}
        submitLabel={step.planned ? tr('Save', 'Mentés') : plans ? tr(`Plan for ${mealName(meal).toLocaleLowerCase()}`, 'Betervezem') : addToMeal(meal)}
        onSubmit={(amount, chosen) => plans
          ? planMeal({ date, meal: chosen, amount, item: { kind: item.kind, id: item.id } }, step.planned?.id)
          : logItem(item, amount, chosen, date)}
        onClose={back} // to the meal, so you can add the next food
      />
    )
  }
  if (step.at === 'entry') {
    const { entry } = step
    const now = items.find((item) => item.kind === entry.item.kind && item.id === entry.item.id)
    const amount = amountFromLabel(entry.amountLabel)
    // Logged values never change by themselves, but the recipe may have been edited since.
    const note = entry.item.kind === 'food' ? undefined
      : !now ? tr('This recipe was deleted, so its ingredients can’t be shown.', 'Ezt a receptet törölted, ezért a hozzávalói nem láthatók.')
      : sameTotals(entry.totals, totalsFor(now, amount)) ? undefined
      : tr('This recipe or its foods changed after you logged it. The table shows it as it is now; the values below are what was logged.', 'A recept vagy a hozzávalói változtak a naplózás óta. A táblázat a mostani állapotot mutatja, alatta a naplózott értékek vannak.')
    return (
      <AmountSheet
        item={fromEntry(entry, now)} meal={entry.meal} canChangeMeal startAmount={amount}
        // Without this entry, because the new amount is added again.
        day={day && { ...day, eaten: addTotals(entries.filter((other) => other.id !== entry.id).map(({ totals }) => totals)) }}
        submitLabel={tr('Save', 'Mentés')} logged={{ note, onRemove: () => remove(entry) }}
        onSubmit={(newAmount, chosen) => changeEntry(entry.id, newAmount, chosen)} onClose={back}
      />
    )
  }
  if (step.at === 'item') {
    const { planned: plan } = step
    return (
      <ItemSheet planned={plan} onClose={back}>
        {canEat && <button className="btn primary" onClick={() => run(() => eatPlanned(plan), tr('Logged.', 'Naplózva.'))}>{tr('I ate this', 'Megettem')}</button>}
        <button className="btn soft accent" onClick={() => setStep({ at: 'amount', ...plan.item, planned: plan })}>{tr('Change amount or meal', 'Mennyiség vagy étkezés módosítása')}</button>
        <button className="btn danger" onClick={() => run(() => removePlannedMeal(plan.id), tr('Removed from the plan.', 'Kivéve a tervből.'))}>{tr('Remove from plan', 'Kivétel a tervből')}</button>
      </ItemSheet>
    )
  }
  return (
    <MealSheet
      title={mealName(meal)} detail={date === today ? undefined : longDate(date, today)} planning={adds === 'plan'} canEat={canEat}
      entries={entries.filter((entry) => entry.meal === meal)} planned={planned.filter((item) => item.meal === meal)}
      quickAdd={quickAdd[meal]} items={items}
      onPick={({ kind, id }) => setStep({ at: 'amount', kind, id })} onScan={() => setStep({ at: 'scan' })}
      onShow={(plan) => setStep({ at: 'item', planned: plan })} onEdit={(entry) => setStep({ at: 'entry', entry })} onRemove={remove} onClose={onClose}
    />
  )
}
