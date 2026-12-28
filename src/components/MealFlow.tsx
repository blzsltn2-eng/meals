import { useState } from 'react'
import type { Food, ItemKind, LogEntry, Meal } from '../db/db'
import { logItem } from '../db/log'
import { eatPlanned, planMeal, removePlannedMeal, type PlannedView } from '../db/plan'
import { longDate } from '../lib/dates'
import type { FoodDraft } from '../lib/forms'
import { tr } from '../lib/language'
import type { Loggable } from '../lib/loggable'
import type { Totals } from '../lib/nutrition'
import { categoriesOf } from '../lib/recipeList'
import { addToMeal, mealName } from '../meals'
import { AmountSheet } from './AmountSheet'
import { FoodEditor } from './FoodEditor'
import { ItemSheet, type MealItem } from './ItemSheet'
import { MealSheet } from './MealSheet'
import { ScanSheet, type Scanned } from './ScanSheet'
import { showToast } from './Toast'
import { SAVE_FAILED } from './messages'

type Step =
  | { at: 'meal' | 'scan' }
  | { at: 'new-food'; draft: FoodDraft; scanned: Scanned }
  | { at: 'amount'; kind: ItemKind; id: string; planned?: PlannedView }
  | { at: 'item'; shown: MealItem; planned?: PlannedView }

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
  if (step.at === 'item') {
    const { planned: plan } = step
    return (
      <ItemSheet shown={step.shown} onClose={back}>
        {plan && (
          <>
            {canEat && <button className="btn primary" onClick={() => run(() => eatPlanned(plan), tr('Logged.', 'Naplózva.'))}>{tr('I ate this', 'Megettem')}</button>}
            <button className="btn soft accent" onClick={() => setStep({ at: 'amount', ...plan.item, planned: plan })}>{tr('Change amount or meal', 'Mennyiség vagy étkezés módosítása')}</button>
            <button className="btn danger" onClick={() => run(() => removePlannedMeal(plan.id), tr('Removed from the plan.', 'Kivéve a tervből.'))}>{tr('Remove from plan', 'Kivétel a tervből')}</button>
          </>
        )}
      </ItemSheet>
    )
  }
  return (
    <MealSheet
      title={mealName(meal)} detail={date === today ? undefined : longDate(date, today)} planning={adds === 'plan'} canEat={canEat}
      entries={entries.filter((entry) => entry.meal === meal)} planned={planned.filter((item) => item.meal === meal)}
      quickAdd={quickAdd[meal]} items={items}
      onPick={({ kind, id }) => setStep({ at: 'amount', kind, id })} onScan={() => setStep({ at: 'scan' })}
      onShow={(shown, plan) => setStep({ at: 'item', shown, planned: plan })} onClose={onClose}
    />
  )
}
