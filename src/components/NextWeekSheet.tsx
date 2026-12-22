import { useState } from 'react'
import type { Meal } from '../db/db'
import { acceptWeek, clearPlannedMeals, type PlanData } from '../db/plan'
import { addDays, fromDayKey, startOfWeek } from '../lib/dates'
import { formatKcal } from '../lib/format'
import { totalsFor } from '../lib/loggable'
import { addTotals, formatSalt } from '../lib/nutrition'
import { planWeek, shareOfDay, type PlanDay, type Slot } from '../lib/planner'
import { expectedCredit } from '../lib/sport'
import { MEALS } from '../meals'
import { ChoiceField } from './ChoiceField'
import { askConfirm } from './Confirm'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

const newSeed = () => Math.floor(Math.random() * 2 ** 32)
const shortDate = (day: string) => fromDayKey(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

/** ["lunch", "dinner"] -> "lunch and dinner" */
const listOf = (names: string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1')
const namesOf = (meals: Meal[]) => listOf(MEALS.filter(({ id }) => meals.includes(id)).map(({ label }) => label.toLocaleLowerCase()))

function prepare(plan: PlanData, today: string) {
  const monday = addDays(startOfWeek(today), 7)
  const dates = Array.from({ length: 7 }, (_, index) => addDays(monday, index))
  const { settings, target, weightKg } = plan.body

  const candidates = plan.items.filter((item) => item.kind === 'recipe' && item.perUnit.kcal.known > 0).map((item) => {
    const recipe = plan.recipes.find((other) => other.id === item.id)!
    // Portions already planned for this week won't be there next week.
    const spokenFor = plan.planned
      .filter((meal) => meal.item.kind === 'recipe' && meal.item.id === item.id && meal.date >= today && meal.date < monday)
      .reduce((sum, meal) => sum + meal.amount, 0)
    return {
      id: item.id, kcal: item.perUnit.kcal.known, salt: item.perUnit.salt.known,
      suits: recipe.suits, portions: recipe.portions, left: Math.max(0, item.portionsLeft - spokenFor),
    }
  })
  const sport = dates.map((date) => plan.sport.filter((item) => item.date === date))
  const kept = dates.map((date) => plan.planned.filter((meal) => meal.date === date))
  const days = dates.map((_, index): PlanDay => ({
    target: target.kcal + expectedCredit(sport[index]!, plan.activities, weightKg, settings.sportPercent),
    kept: kept[index]!.map((meal) => ({
      meal: meal.meal, recipeId: meal.item.kind === 'recipe' ? meal.item.id : null, amount: meal.amount,
      kcal: meal.totals.kcal.known, salt: meal.totals.salt.known,
    })),
  }))
  return { dates, days, candidates, sport, kept, saltLimit: settings.saltLimitG }
}

export function NextWeekSheet({ plan, today, onClose }: { plan: PlanData; today: string; onClose: () => void }) {
  // Fixed while the sheet is open, so the suggestion doesn't shift under your fingers.
  const [input, setInput] = useState(() => prepare(plan, today))
  const { dates, days, candidates, sport, kept, saltLimit } = input
  const [meals, setMeals] = useState<Meal[]>(() => MEALS.map(({ id }) => id))
  const [week, setWeek] = useState(() => planWeek({ candidates, days, saltLimit, seed: newSeed() }))
  const [locked, setLocked] = useState<boolean[]>(() => dates.map(() => false))
  const [saving, setSaving] = useState(false)
  const from = dates[0]!
  const to = dates[6]!

  /** Adds or leaves out a meal and plans again. Locked days keep what they have. */
  function toggle(meal: Meal) {
    const next = MEALS.map(({ id }) => id).filter((id) => (id === meal) !== meals.includes(id))
    const keep = week.map((slots, index) => (locked[index] ? slots.filter((slot) => next.includes(slot.meal)) : undefined))
    const added = next.includes(meal)
    // A locked day has no place yet for a meal you add back, so there its other meals count as planned by hand.
    const asKept = (slots: Slot[] = []): PlanDay['kept'] => slots.map((slot) => {
      const recipe = candidates.find((candidate) => candidate.id === slot.recipeId)!
      return { ...slot, kcal: recipe.kcal * slot.amount, salt: recipe.salt * slot.amount }
    })
    const planned = planWeek({
      candidates, saltLimit, meals: next, seed: newSeed(),
      days: added ? days.map((day, index) => ({ ...day, kept: [...day.kept, ...asKept(keep[index])] })) : days,
      fixed: added ? undefined : keep,
    })
    setMeals(next)
    setWeek(added ? planned.map((slots, index) => [...(keep[index] ?? []), ...slots]) : planned)
  }

  const shuffle = () => setWeek(planWeek({
    candidates, days, saltLimit, meals, seed: newSeed(), fixed: week.map((slots, index) => (locked[index] ? slots : undefined)),
  }))
  const swap = (day: number) => setWeek(planWeek({
    candidates, days, saltLimit, meals, seed: newSeed(),
    fixed: week.map((slots, index) => (index === day ? undefined : slots)), avoid: { day, slots: week[day]! },
  }))

  async function accept() {
    if (saving) return
    setSaving(true)
    try {
      await acceptWeek(dates, week)
      showToast('Next week is planned.')
      onClose()
    } catch {
      setSaving(false)
      showToast("Couldn't save the plan. Try again.")
    }
  }

  async function startOver() {
    const agreed = await askConfirm({
      title: `Clear next week’s ${meals.length === MEALS.length ? 'meals' : namesOf(meals)}?`, detail: 'This also removes what you planned by hand. Planned sport stays.', yes: 'Clear', no: 'Keep them',
    })
    if (!agreed) return
    try {
      await clearPlannedMeals(from, to, meals)
    } catch {
      return showToast("Couldn't clear the week. Try again.")
    }
    const fresh = prepare({ ...plan, planned: plan.planned.filter((meal) => meal.date < from || meal.date > to || !meals.includes(meal.meal)) }, today)
    setInput(fresh)
    setLocked(dates.map(() => false))
    setWeek(planWeek({ ...fresh, meals, seed: newSeed() }))
  }

  const range = `${shortDate(from)} – ${shortDate(to)}`
  const hasKept = kept.some((list) => list.length > 0)

  if (candidates.length === 0 && !hasKept) {
    return (
      <Sheet title="Next week" detail={range} onClose={onClose}>
        <p>The planner builds your week from your recipes, so add a few first. About two for breakfast and four for lunch and dinner give a varied week.</p>
        <div className="actions">
          <button className="btn neutral" onClick={onClose}>Close</button>
          <a className="btn primary" href="#/recipes">Go to Recipes</a>
        </div>
      </Sheet>
    )
  }

  const shares = days.map((day) => shareOfDay(day, meals))
  const rows = dates.map((date, index) => {
    const slots = week[index]!
    const chosen = slots.map((slot) => ({ ...slot, item: plan.items.find((item) => item.kind === 'recipe' && item.id === slot.recipeId)! }))
    const dishes = [
      ...kept[index]!.map((meal) => ({ meal: meal.meal, name: meal.loggable.name, totals: meal.totals })),
      ...chosen.map(({ meal, amount, item }) => ({ meal, name: amount === 1 ? item.name : `${amount}× ${item.name}`, totals: totalsFor(item, amount) })),
    ].sort((a, b) => MEALS.findIndex(({ id }) => id === a.meal) - MEALS.findIndex(({ id }) => id === b.meal))
    return {
      date, slots, totals: addTotals(dishes.map((dish) => dish.totals)),
      names: [...dishes.map((dish) => dish.name), ...sport[index]!.map((item) => item.name.toLocaleLowerCase())],
    }
  })
  const skipped = MEALS.map(({ id }) => id).filter((id) => !meals.includes(id))
  const partly = shares.some((share) => share < 1)
  const roomLeft = days.reduce((sum, day, index) => sum + day.target * (1 - shares[index]!), 0) / days.length
  const tooSalty = rows.filter((row, index) => row.totals.salt.known > saltLimit * shares[index]!).length
  const saltUnknown = rows.some((row) => !row.totals.salt.complete)
  const farOff = rows.filter((row, index) => shares[index]! > 0 && Math.abs(row.totals.kcal.known / (days[index]!.target * shares[index]!) - 1) > 0.15).length
  const saltText = partly
    ? tooSalty > 0 ? `${tooSalty} ${tooSalty === 1 ? 'day' : 'days'} with a lot of salt` : saltUnknown ? 'some salt values unknown' : 'salt looks fine'
    : tooSalty > 0
    ? `${tooSalty} ${tooSalty === 1 ? 'day' : 'days'} over ${saltLimit} g salt`
    : saltUnknown ? 'some salt values unknown' : `every day under ${saltLimit} g salt`
  const nothingNew = week.every((slots) => slots.length === 0)
  /** Whether clearing would make room for the chosen meals. */
  const canClear = kept.some((list) => list.some((item) => meals.includes(item.meal)))

  return (
    <Sheet title="Next week" detail={`${range} · ${saltText}`} onClose={onClose}>
      <ChoiceField label="Meals to plan" options={MEALS.map(({ id, label }) => ({ value: id, label }))} value={meals} onChange={toggle} />
      {meals.length > 0 && partly && (
        <p className="small muted">Leaves about {formatKcal(Math.round(roomLeft / 50) * 50)} kcal a day for {namesOf(skipped)}.</p>
      )}
      {farOff > 0 && meals.length > 0 && !nothingNew && (
        <p className="small over">{farOff} {farOff === 1 ? 'day is' : 'days are'} far from {partly ? 'the calories for these meals' : 'your calorie target'}. More recipes would help.</p>
      )}
      <ul className="week-plan">
        {rows.map((row, index) => {
          const name = fromDayKey(row.date).toLocaleDateString('en-GB', { weekday: 'short' })
          return (
            <li key={row.date}>
              <strong>{name}</strong>
              <div>
                <p>{row.names.join(' · ') || 'Nothing yet'}</p>
                <p className="muted">{formatKcal(row.totals.kcal.known)} kcal · {formatSalt(row.totals.salt)}</p>
              </div>
              {row.slots.length > 0 && (
                <>
                  <button
                    className="lock" aria-label={`Lock ${name}`} aria-pressed={locked[index]}
                    onClick={() => setLocked(locked.map((value, other) => (other === index ? !value : value)))}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="5" y="11" width="14" height="9" rx="2.5" />
                      <path d={locked[index] ? 'M8 11V8a4 4 0 0 1 8 0v3' : 'M8 11V7a4 4 0 0 1 7.5-2'} />
                    </svg>
                  </button>
                  <button className="btn soft accent" aria-label={`Swap ${name}`} disabled={locked[index]} onClick={() => swap(index)}>Swap</button>
                </>
              )}
            </li>
          )
        })}
      </ul>
      {nothingNew && !canClear && (
        <p className="muted">{meals.length === 0 ? 'Choose at least one meal.' : `None of your recipes are marked as good for ${namesOf(meals)}. You can change that when you edit a recipe.`}</p>
      )}
      {nothingNew && !canClear ? <button className="btn neutral" onClick={onClose}>Close</button> : nothingNew ? (
        <div className="actions">
          <button className="btn neutral" onClick={onClose}>Close</button>
          <button className="btn primary" onClick={startOver}>Clear and plan again</button>
        </div>
      ) : (
        <div className="actions">
          <button className="btn neutral" onClick={shuffle}>Shuffle</button>
          <button className="btn primary" disabled={saving} onClick={accept}>Accept week</button>
        </div>
      )}
    </Sheet>
  )
}
