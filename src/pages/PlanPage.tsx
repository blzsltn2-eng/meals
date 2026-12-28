import { useState } from 'react'
import { Flame } from '../components/Flame'
import { MealFlow } from '../components/MealFlow'
import { NextWeekSheet } from '../components/NextWeekSheet'
import { ShoppingSheet } from '../components/ShoppingSheet'
import { PlanSportSheet } from '../components/SportSheets'
import type { Meal, PlannedSport } from '../db/db'
import { usePlan } from '../db/plan'
import { addDays, fromDayKey, longDate, monthGrid, showDate, startOfWeek, toDayKey } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { capital, locale, tr } from '../lib/language'
import { amountLabel } from '../lib/loggable'
import { addTotals, formatAmount, formatSalt } from '../lib/nutrition'
import { expectedCredit, formatMinutes } from '../lib/sport'
import { MEALS } from '../meals'
import { useTodayKey } from '../useTodayKey'

const WEEKDAYS = tr(['M', 'T', 'W', 'T', 'F', 'S', 'S'], ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'])
const shortDate = (day: string) => showDate(day, { day: 'numeric', month: 'short' })

type Open =
  | { sheet: 'week' | 'shopping' }
  | { sheet: 'meal'; meal: Meal }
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
  const plan = usePlan(selected < monthStart ? selected : monthStart, selected > monthEnd ? selected : monthEnd, today)

  const thisYear = month.getFullYear() === fromDayKey(today).getFullYear()
  const title = capital(month.toLocaleDateString(locale, { month: 'long', year: thisYear ? undefined : 'numeric' }))
  const moveMonth = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  const header = (
    <header className="split">
      <h1 aria-live="polite">{title}</h1>
      <div className="day-nav">
        <button aria-label={tr('Previous month', 'Előző hónap')} onClick={() => moveMonth(-1)}>‹</button>
        <button aria-label={tr('Next month', 'Következő hónap')} onClick={() => moveMonth(1)}>›</button>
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
  const weekName = monday === thisMonday ? tr('this week', 'ez a hét') : monday === addDays(thisMonday, 7) ? tr('next week', 'jövő hét')
    : tr(`the week of ${shortDate(monday)}`, `${shortDate(monday)} – ${shortDate(addDays(monday, 6))}`)

  return (
    <>
      {header}

      <section className="card calendar" aria-label={title}>
        {WEEKDAYS.map((letter, index) => (
          <span key={index} className="weekday" aria-hidden="true">{letter}</span>
        ))}
        {monthGrid(month.getFullYear(), month.getMonth()).map((key, index) => {
          if (!key) return <span key={index} />
          const spoken = [
            showDate(key, { weekday: 'long', day: 'numeric', month: 'long' }),
            mealDays.has(key) && tr('has meals', 'van étkezés'), sportDays.has(key) && tr('has sport', 'van sport'), plan.streakDays.has(key) && tr('part of a streak', 'sorozat része'),
          ].filter(Boolean).join(', ')
          return (
            <button
              key={index} aria-label={spoken} aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined} onClick={() => setSelected(key)}
            >
              <span className="day">{plan.streakDays.has(key) ? <Flame>{Number(key.slice(-2))}</Flame> : Number(key.slice(-2))}</span>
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
            <p className="small muted">{formatAmount(totals.kcal, 'kcal')} {tr('of', '/')} {formatKcal(target.kcal + credit)}{credit > 0 && ` ${tr('with sport', '(sporttal)')}`} · {formatSalt(totals.salt)}</p>
          )}
        </div>
        <ul className="marked-list compact">
          {MEALS.map(({ id, label }) => {
            const eaten = entries.filter((entry) => entry.meal === id)
            const coming = planned.filter((item) => item.meal === id)
            return (
              <li key={id} style={{ '--c': `var(--${id})` } as React.CSSProperties}>
                <button className="meal-row" onClick={() => setOpen({ sheet: 'meal', meal: id })}>
                  <span>
                    <span className="marked-title">{label}</span>
                    {eaten.map((entry) => <span key={entry.id} className="planned">✓ {entry.name}</span>)}
                    {coming.map((item) => (
                      <span key={item.id} className="planned">{item.loggable.name} <span className="muted">{amountLabel(item.item.kind, item.amount)}</span></span>
                    ))}
                    {eaten.length + coming.length === 0 && <span className="planned add">{tr('Nothing yet', 'Még semmi')}</span>}
                  </span>
                  <span className="muted" aria-hidden="true">›</span>
                </button>
              </li>
            )
          })}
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
              {plan.activities.length > 0 && <button className="planned add" onClick={() => setOpen({ sheet: 'sport' })}>{tr('+ Plan sport', '+ Sport tervezése')}</button>}
            </div>
          </li>
        </ul>
      </section>

      <button className="btn primary" onClick={() => setOpen({ sheet: 'week' })}>{tr('Plan next week', 'Jövő hét tervezése')}</button>
      <button className="btn soft accent" onClick={() => setOpen({ sheet: 'shopping' })}>{tr(`Shopping list for ${weekName}`, `Bevásárlólista · ${weekName}`)}</button>

      {open?.sheet === 'week' && <NextWeekSheet plan={plan} today={today} onClose={close} />}
      {open?.sheet === 'shopping' && (
        <ShoppingSheet plan={plan} monday={monday} title={tr(`Shopping for ${weekName}`, `Bevásárlás · ${weekName}`)} today={today} onClose={close} />
      )}
      {open?.sheet === 'meal' && (
        <MealFlow
          key={selected} meal={open.meal} date={selected} today={today} adds={selected < today ? 'log' : 'plan'}
          entries={entries} planned={planned} quickAdd={plan.quickAdd} items={plan.items} foods={plan.foods} onClose={close}
        />
      )}
      {open?.sheet === 'sport' && (
        <PlanSportSheet activities={plan.activities} date={selected} planned={open.planned} onClose={close} />
      )}
    </>
  )
}
