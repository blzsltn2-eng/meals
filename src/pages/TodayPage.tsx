import { useState } from 'react'
import { AmountSheet } from '../components/AmountSheet'
import { BackupSheet } from '../components/BackupSheet'
import { CalorieRing } from '../components/CalorieRing'
import { DayNav } from '../components/DayNav'
import { ItemSheet, type MealItem } from '../components/ItemSheet'
import { MealSheet } from '../components/MealSheet'
import { SportCard } from '../components/SportCard'
import type { Meal } from '../db/db'
import { logItem } from '../db/log'
import { useDay, type DayData } from '../db/today'
import { dayName, longDate } from '../lib/dates'
import { macroTargets } from '../lib/energy'
import { formatKcal } from '../lib/format'
import type { Loggable } from '../lib/loggable'
import { addTotals, formatAmount, formatSaltOfLimit } from '../lib/nutrition'
import { MEALS, mealName } from '../meals'
import { useTodayKey } from '../useTodayKey'

const MACROS = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbs' },
  { key: 'fat', label: 'Fat' },
] as const

type Open =
  | { sheet: 'backup' }
  | { sheet: 'meal'; meal: Meal }
  | { sheet: 'add'; item: Loggable; meal: Meal }
  | { sheet: 'item'; shown: MealItem; meal: Meal }
  | null

export function TodayPage() {
  const todayKey = useTodayKey()
  // null means "follow today", so the page moves on by itself at midnight.
  const [chosenDay, setChosenDay] = useState<string | null>(null)
  const dayKey = chosenDay ?? todayKey
  const today = useDay(dayKey, todayKey)
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)

  return (
    <>
      <header className="day-header">
        <p className="muted">{longDate(dayKey, todayKey)}</p>
        <button className="text-button" onClick={() => setOpen({ sheet: 'backup' })}>Backup</button>
        <h1 aria-live="polite">{dayName(dayKey, todayKey)}</h1>
        <DayNav day={dayKey} today={todayKey} onChange={(next) => setChosenDay(next === todayKey ? null : next)} />
      </header>

      {today && (
        <>
          <Summary today={today} dayKey={dayKey} />

          {MEALS.map(({ id, label }) => {
            const entries = today.entries.filter((entry) => entry.meal === id)
            const planned = today.planned.filter((item) => item.meal === id)
            const names = entries.map((entry, index) => (index === 0 ? entry.name : entry.name.toLocaleLowerCase()))
            return (
              <button
                key={id} className="card meal-card" style={{ '--c': `var(--${id})` } as React.CSSProperties}
                onClick={() => setOpen({ sheet: 'meal', meal: id })}
              >
                <span>
                  <span className="marked-title">{label}</span>
                  <span className="muted">
                    {names.join(', ') || (planned.length === 0 && 'Nothing logged yet')}
                    {planned.length > 0 && `${names.length ? ' · ' : ''}Planned: ${planned.map((item) => item.loggable.name).join(', ')}`}
                  </span>
                </span>
                {entries.length > 0 && <span className="row-value">{formatAmount(addTotals(entries.map((entry) => entry.totals)).kcal, 'kcal')}</span>}
                <span className="plus" aria-hidden="true">+</span>
              </button>
            )
          })}

          <SportCard day={today} dayKey={dayKey} todayKey={todayKey} />

          {open?.sheet === 'add' && (
            // Closing goes back to the meal, so you can add the next food.
            <AmountSheet
              item={open.item} meal={open.meal} submitLabel={`Add to ${mealName(open.meal).toLocaleLowerCase()}`}
              day={{ eaten: today.eaten, budget: today.budget, saltLimit: today.saltLimit }}
              onSubmit={(amount, meal) => logItem(open.item, amount, meal, dayKey)}
              onClose={() => setOpen({ sheet: 'meal', meal: open.meal })}
            />
          )}
          {open?.sheet === 'meal' && (
            <MealSheet
              title={mealName(open.meal)}
              entries={today.entries.filter((entry) => entry.meal === open.meal)}
              planned={today.planned.filter((item) => item.meal === open.meal)}
              quickAdd={today.quickAdd[open.meal]} items={today.items}
              onPick={(item) => setOpen({ sheet: 'add', item, meal: open.meal })}
              onShow={(shown) => setOpen({ sheet: 'item', shown, meal: open.meal })} onClose={close}
            />
          )}
          {open?.sheet === 'item' && <ItemSheet shown={open.shown} onClose={() => setOpen({ sheet: 'meal', meal: open.meal })} />}
        </>
      )}
      {open?.sheet === 'backup' && <BackupSheet onClose={close} />}
    </>
  )
}

function Summary({ today, dayKey }: { today: DayData; dayKey: string }) {
  const { eaten, target, budget } = today
  const goals = macroTargets(target)
  const tallest = Math.max(...today.week.flatMap((day) => [day.budget, day.kcal]))

  return (
    <>
      <section className="card hero" aria-label="Calories and nutrients">
        <div className="hero-main">
          <CalorieRing
            eaten={eaten.kcal.known} target={budget}
            macros={{ protein: eaten.protein.known, carbs: eaten.carbs.known, fat: eaten.fat.known }}
          />
          <div className="macros">
            {MACROS.map(({ key, label }) => (
              <div key={key} style={{ '--c': `var(--${key})` } as React.CSSProperties}>
                <p className="macro-name">{label}</p>
                <p><strong>{formatAmount(eaten[key], '').trim()}</strong> <span className="small">/ {goals[key]} g</span></p>
                <div className="bar"><i style={{ width: `${Math.min(100, (eaten[key].known / goals[key]) * 100)}%` }} /></div>
              </div>
            ))}
          </div>
        </div>
        <div className="hero-foot">
          <p className={eaten.salt.known > today.saltLimit ? 'over' : undefined}>
            {formatSaltOfLimit(eaten.salt, today.saltLimit).replace('salt', 'Salt')}
          </p>
          <p className="muted">{formatAmount(eaten.kcal, '').trim()} of {formatKcal(budget)} kcal eaten</p>
        </div>
      </section>

      <section className="card">
        <div className="split">
          <h2>{today.isThisWeek ? 'This week' : 'Week'}</h2>
          <p className="muted big">{formatKcal(Math.abs(today.weekLeft))} kcal {today.weekLeft < 0 ? 'over' : 'left'}</p>
        </div>
        <ol className="week">
          {today.week.map((day) => (
            <li key={day.label} className={day.status} aria-current={day.date === dayKey ? 'date' : undefined}>
              <i style={{ height: `${Math.max(6, (day.kcal / tallest) * 43)}px` }} />
              {day.label}
              <span className="sr-only">{day.status === 'future' ? '' : day.status === 'not-logged' ? ': nothing logged' : `: ${formatKcal(day.kcal)} kcal`}</span>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
