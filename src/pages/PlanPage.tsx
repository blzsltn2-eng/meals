import { useState } from 'react'
import { AmountSheet } from '../components/AmountSheet'
import { FindFoodSheet } from '../components/FindFoodSheet'
import { IngredientTable } from '../components/IngredientTable'
import { NextWeekSheet } from '../components/NextWeekSheet'
import { Sheet } from '../components/Sheet'
import { ShoppingSheet } from '../components/ShoppingSheet'
import { PlanSportSheet } from '../components/SportSheets'
import { showToast } from '../components/Toast'
import type { Meal, PlannedSport } from '../db/db'
import { eatPlanned, planMeal, removePlannedMeal, usePlan, type PlannedView } from '../db/plan'
import { addDays, fromDayKey, longDate, monthGrid, startOfWeek, toDayKey } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { amountLabel, type Loggable } from '../lib/loggable'
import { addTotals, formatAmount, formatSalt } from '../lib/nutrition'
import { expectedCredit, formatMinutes } from '../lib/sport'
import { MEALS, mealName } from '../meals'
import { useTodayKey } from '../useTodayKey'

type Open =
  | { sheet: 'week' | 'shopping' }
  | { sheet: 'find'; meal: Meal }
  | { sheet: 'amount'; item: Loggable; meal: Meal; planned?: PlannedView }
  | { sheet: 'planned'; planned: PlannedView }
  | { sheet: 'sport'; planned?: PlannedSport }
  | null

export function PlanPage() {
  const today = useTodayKey()
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(() => new Date(fromDayKey(today).getFullYear(), fromDayKey(today).getMonth(), 1))
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  const monthStart = toDayKey(month)
  const monthEnd = toDayKey(new Date(month.getFullYear(), month.getMonth() + 1, 0))
  // The chosen day can be outside the month on screen.
  const plan = usePlan(selected < monthStart ? selected : monthStart, selected > monthEnd ? selected : monthEnd)

  const thisYear = month.getFullYear() === fromDayKey(today).getFullYear()
  const title = month.toLocaleDateString('en-GB', { month: 'long', year: thisYear ? undefined : 'numeric' })
  const moveMonth = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  const header = (
    <header className="split">
      <h1 aria-live="polite">{title}</h1>
      <div className="day-nav">
        <button aria-label="Previous month" onClick={() => moveMonth(-1)}>‹</button>
        <button aria-label="Next month" onClick={() => moveMonth(1)}>›</button>
      </div>
    </header>
  )
  if (!plan) return header

  const mealDays = new Set([...plan.planned, ...plan.entries].map((item) => item.date))
  const sportDays = new Set([...plan.sport, ...plan.workouts].map((item) => item.date))
  const planned = plan.planned.filter((item) => item.date === selected)
  const entries = plan.entries.filter((item) => item.date === selected)
  const sport = plan.sport.filter((item) => item.date === selected)
  const workouts = plan.workouts.filter((item) => item.date === selected)
  const totals = addTotals([...planned, ...entries].map((item) => item.totals))

  const { target, weightKg, settings } = plan.body
  const credit = expectedCredit(sport, plan.activities, weightKg, settings.sportPercent)
    + workouts.reduce((sum, workout) => sum + sportCredit(workout.activeKcal, workout.percent), 0)

  const monday = startOfWeek(selected)
  const thisMonday = startOfWeek(today)
  const weekName = monday === thisMonday ? 'this week' : monday === addDays(thisMonday, 7) ? 'next week' : `the week of ${fromDayKey(monday).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`

  async function run(task: () => Promise<unknown>, done: string) {
    try {
      await task()
      showToast(done)
      close()
    } catch {
      showToast("Couldn't save on this device. Try again.")
    }
  }

  return (
    <>
      {header}

      <section className="card calendar" aria-label={title}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, index) => (
          <span key={index} className="weekday" aria-hidden="true">{letter}</span>
        ))}
        {monthGrid(month.getFullYear(), month.getMonth()).map((key, index) => {
          if (!key) return <span key={index} />
          const spoken = [
            fromDayKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
            mealDays.has(key) && 'has meals', sportDays.has(key) && 'has sport',
          ].filter(Boolean).join(', ')
          return (
            <button
              key={index} aria-label={spoken} aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined} onClick={() => setSelected(key)}
            >
              <span className="day">{Number(key.slice(-2))}</span>
              <span className="dots">
                {mealDays.has(key) && <i style={{ background: 'var(--mint)' }} />}
                {sportDays.has(key) && <i style={{ background: 'var(--sport)' }} />}
              </span>
            </button>
          )
        })}
      </section>

      <section className="card">
        <div>
          <h2>{longDate(selected, today)}</h2>
          {planned.length + entries.length > 0 && (
            <p className="small muted">{formatAmount(totals.kcal, 'kcal')} of {formatKcal(target.kcal + credit)}{credit > 0 && ' with sport'} · {formatSalt(totals.salt)}</p>
          )}
        </div>
        <ul className="marked-list compact">
          {MEALS.map(({ id, label }) => (
            <li key={id} style={{ '--c': `var(--${id})` } as React.CSSProperties}>
              <div>
                <p className="marked-title">{label}</p>
                {entries.filter((entry) => entry.meal === id).map((entry) => <p key={entry.id} className="planned">✓ {entry.name}</p>)}
                {planned.filter((item) => item.meal === id).map((item) => (
                  <button key={item.id} className="planned" onClick={() => setOpen({ sheet: 'planned', planned: item })}>
                    {item.loggable.name} <span className="muted">{amountLabel(item.item.kind, item.amount)}</span>
                  </button>
                ))}
                <button className="planned add" aria-label={`Plan ${label.toLocaleLowerCase()}`} onClick={() => setOpen({ sheet: 'find', meal: id })}>+ Plan a meal</button>
              </div>
            </li>
          ))}
          <li className="with-icon" style={{ '--c': 'var(--sport)' } as React.CSSProperties}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7v10M17 7v10M3.5 9.5v5M20.5 9.5v5M7 12h10" /></svg>
            <div>
              <p className="marked-title">Sport</p>
              {workouts.map((workout) => <p key={workout.id} className="planned">✓ {workout.name}</p>)}
              {sport.map((item) => (
                <button key={item.id} className="planned" onClick={() => setOpen({ sheet: 'sport', planned: item })}>
                  {item.name} <span className="muted">{formatMinutes(item.minutes)}</span>
                </button>
              ))}
              {plan.activities.length > 0 && <button className="planned add" onClick={() => setOpen({ sheet: 'sport' })}>+ Plan sport</button>}
            </div>
          </li>
        </ul>
      </section>

      <button className="btn primary" onClick={() => setOpen({ sheet: 'week' })}>Plan next week</button>
      <button className="btn soft accent" onClick={() => setOpen({ sheet: 'shopping' })}>Shopping list for {weekName}</button>

      {open?.sheet === 'week' && <NextWeekSheet plan={plan} today={today} onClose={close} />}
      {open?.sheet === 'shopping' && (
        <ShoppingSheet plan={plan} monday={monday} title={`Shopping for ${weekName}`} today={today} onClose={close} />
      )}
      {open?.sheet === 'find' && (
        <FindFoodSheet
          title={`Plan ${mealName(open.meal).toLocaleLowerCase()}`} items={plan.items} onClose={close}
          onPick={(item) => setOpen({ sheet: 'amount', item, meal: open.meal })}
        />
      )}
      {open?.sheet === 'amount' && (
        <AmountSheet
          item={open.item} meal={open.meal} canChangeMeal={!!open.planned} startAmount={open.planned?.amount}
          submitLabel={open.planned ? 'Save' : `Plan for ${mealName(open.meal).toLocaleLowerCase()}`} onClose={close}
          onSubmit={(amount, meal) => planMeal({ date: selected, meal, amount, item: { kind: open.item.kind, id: open.item.id } }, open.planned?.id)}
        />
      )}
      {open?.sheet === 'planned' && (
        <Sheet title={open.planned.loggable.name} detail={`${amountLabel(open.planned.item.kind, open.planned.amount)} · ${formatAmount(open.planned.totals.kcal, 'kcal')} · ${formatSalt(open.planned.totals.salt)}`} onClose={close}>
          <IngredientTable item={open.planned.loggable} portions={open.planned.amount} />
          {selected <= today && (
            <button className="btn primary" onClick={() => run(() => eatPlanned(open.planned), 'Logged.')}>I ate this</button>
          )}
          <button
            className="btn soft accent"
            onClick={() => setOpen({ sheet: 'amount', item: open.planned.loggable, meal: open.planned.meal, planned: open.planned })}
          >Change amount or meal</button>
          <button className="btn danger" onClick={() => run(() => removePlannedMeal(open.planned.id), 'Removed from the plan.')}>Remove from plan</button>
          <button className="btn neutral" onClick={close}>Close</button>
        </Sheet>
      )}
      {open?.sheet === 'sport' && (
        <PlanSportSheet activities={plan.activities} date={selected} planned={open.planned} onClose={close} />
      )}
    </>
  )
}
