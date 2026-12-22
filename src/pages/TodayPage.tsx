import { useState } from 'react'
import { AmountSheet } from '../components/AmountSheet'
import { BackupSheet } from '../components/BackupSheet'
import { CalorieRing } from '../components/CalorieRing'
import { DayNav } from '../components/DayNav'
import { FindFoodSheet } from '../components/FindFoodSheet'
import { MealSheet } from '../components/MealSheet'
import { SportCard } from '../components/SportCard'
import type { Meal } from '../db/db'
import { logItem } from '../db/log'
import { useDay, type DayData } from '../db/today'
import { dayName, longDate } from '../lib/dates'
import { macroTargets } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { totalsFor, type Loggable } from '../lib/loggable'
import { addTotals, formatAmount, formatSaltOfLimit } from '../lib/nutrition'
import { MEALS } from '../meals'
import { useTodayKey } from '../useTodayKey'

const MACROS = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbs' },
  { key: 'fat', label: 'Fat' },
] as const

/** "Yogurt, plain, whole milk" -> "Yogurt". The sheet shows the full name. */
const shortName = (name: string) => (name.length > 14 ? name.split(',')[0]! : name)

type Open =
  | { sheet: 'backup' }
  | { sheet: 'find'; meal?: Meal }
  | { sheet: 'meal'; meal: Meal }
  | { sheet: 'add'; item: Loggable; meal?: Meal }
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

          <section className="card">
            <div className="split">
              <h2>Quick add</h2>
              <button className="text-button" onClick={() => setOpen({ sheet: 'find' })}>Search all</button>
            </div>
            {today.quickAdd.length === 0 ? (
              <p className="muted">The foods you use most will appear here.</p>
            ) : (
              <div className="pills">
                {today.quickAdd.map((item) => (
                  <button key={`${item.kind}:${item.id}`} onClick={() => setOpen({ sheet: 'add', item })}>
                    <span className="pill-name">{shortName(item.name)}</span>
                    <span className="muted">{formatAmount(totalsFor(item, item.serving).kcal, 'kcal')}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2>{dayKey === todayKey ? 'Today’s meals' : 'Meals'}</h2>
            <ul className="marked-list">
              {MEALS.map(({ id, label }) => {
                const entries = today.entries.filter((entry) => entry.meal === id)
                const planned = today.planned.filter((item) => item.meal === id)
                const names = entries.map((entry, index) => (index === 0 ? entry.name : entry.name.toLocaleLowerCase()))
                return (
                  <li key={id} style={{ '--c': `var(--${id})` } as React.CSSProperties}>
                    <button onClick={() => setOpen({ sheet: 'meal', meal: id })}>
                      <span>
                        <span className="marked-title">{label}</span>
                        <span className="muted">
                          {names.join(', ') || (planned.length === 0 && 'Nothing logged yet')}
                          {planned.length > 0 && `${names.length ? ' · ' : ''}Planned: ${planned.map((item) => item.loggable.name).join(', ')}`}
                        </span>
                      </span>
                      <span className="row-value">
                        {entries.length ? formatAmount(addTotals(entries.map((entry) => entry.totals)).kcal, 'kcal') : '–'}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <SportCard day={today} dayKey={dayKey} todayKey={todayKey} />

          {open?.sheet === 'find' && (
            <FindFoodSheet items={today.items} onClose={close} onPick={(item) => setOpen({ sheet: 'add', item, meal: open.meal })} />
          )}
          {open?.sheet === 'add' && (
            <AmountSheet
              item={open.item} startMeal={open.meal} submitLabel="Add"
              day={{ eaten: today.eaten, budget: today.budget, saltLimit: today.saltLimit }}
              onSubmit={(amount, meal) => logItem(open.item, amount, meal, dayKey)} onClose={close}
            />
          )}
          {open?.sheet === 'meal' && (
            <MealSheet
              title={MEALS.find((meal) => meal.id === open.meal)!.label}
              entries={today.entries.filter((entry) => entry.meal === open.meal)}
              planned={today.planned.filter((item) => item.meal === open.meal)}
              onAdd={() => setOpen({ sheet: 'find', meal: open.meal })} onClose={close}
            />
          )}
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
