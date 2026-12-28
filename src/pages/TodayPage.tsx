import { useState } from 'react'
import { BackupSheet } from '../components/BackupSheet'
import { CalorieRing } from '../components/CalorieRing'
import { DayNav } from '../components/DayNav'
import { Flame } from '../components/Flame'
import { MealFlow } from '../components/MealFlow'
import { SportCard } from '../components/SportCard'
import type { Meal } from '../db/db'
import { useDay, type DayData } from '../db/today'
import { dayName, longDate } from '../lib/dates'
import { macroTargets } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { capital, tr } from '../lib/language'
import { addTotals, formatAmount, formatSaltOfLimit } from '../lib/nutrition'
import { MEALS } from '../meals'
import { useTodayKey } from '../useTodayKey'

const MACROS = [
  { key: 'protein', label: tr('Protein', 'Fehérje') },
  { key: 'carbs', label: tr('Carbs', 'Szénhidrát') },
  { key: 'fat', label: tr('Fat', 'Zsír') },
] as const

type Open =
  | { sheet: 'backup' }
  | { sheet: 'meal'; meal: Meal }
  | null

export function TodayPage() {
  const todayKey = useTodayKey()
  // null means "follow today", so the page moves on by itself at midnight.
  const [chosenDay, setChosenDay] = useState<string | null>(null)
  const dayKey = chosenDay ?? todayKey
  const today = useDay(dayKey, todayKey)
  const [open, setOpen] = useState<Open>(null)
  const close = () => setOpen(null)
  const showDay = (day: string) => setChosenDay(day === todayKey ? null : day)

  return (
    <>
      <header className="day-header">
        <p className="muted">{longDate(dayKey, todayKey)}</p>
        <button className="text-button" onClick={() => setOpen({ sheet: 'backup' })}>{tr('Backup', 'Biztonsági mentés')}</button>
        <div className="day-title">
          <h1 aria-live="polite">{dayName(dayKey, todayKey)}</h1>
          {/* Only beside "Today": it's about now, and longer names like "Wednesday" need the room. */}
          {dayKey === todayKey && today && today.streak.count > 0 && (
            <span
              className={today.streak.hasToday ? 'streak' : 'streak waiting'} role="img"
              aria-label={tr(
                `${today.streak.count} days logged in a row${today.streak.hasToday ? '' : '. Log something today to keep it going'}`,
                `${today.streak.count} napja naplózol megszakítás nélkül${today.streak.hasToday ? '' : '. Naplózz ma is valamit, hogy folytatódjon'}`,
              )}
            >
              <Flame>{today.streak.count}</Flame>
            </span>
          )}
        </div>
        <DayNav day={dayKey} today={todayKey} onChange={showDay} />
      </header>

      {today && (
        <>
          <Summary today={today} dayKey={dayKey} onPickDay={showDay} />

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
                    {names.join(', ') || (planned.length === 0 && tr('Nothing logged yet', 'Még nincs naplózva semmi'))}
                    {planned.length > 0 && `${names.length ? ' · ' : ''}${tr('Planned:', 'Tervezve:')} ${planned.map((item) => item.loggable.name).join(', ')}`}
                  </span>
                </span>
                {entries.length > 0 && <span className="row-value">{formatAmount(addTotals(entries.map((entry) => entry.totals)).kcal, 'kcal')}</span>}
                <span className="plus" aria-hidden="true">+</span>
              </button>
            )
          })}

          <SportCard day={today} dayKey={dayKey} todayKey={todayKey} />

          {open?.sheet === 'meal' && (
            <MealFlow
              meal={open.meal} date={dayKey} today={todayKey} adds="log"
              entries={today.entries} planned={today.planned} quickAdd={today.quickAdd} items={today.items} foods={today.foods}
              day={{ eaten: today.eaten, budget: today.budget, saltLimit: today.saltLimit }} onClose={close}
            />
          )}
        </>
      )}
      {open?.sheet === 'backup' && <BackupSheet onClose={close} />}
    </>
  )
}

function Summary({ today, dayKey, onPickDay }: { today: DayData; dayKey: string; onPickDay: (day: string) => void }) {
  const { eaten, target, budget } = today
  const goals = macroTargets(target)
  const tallest = Math.max(...today.week.flatMap((day) => [day.budget, day.kcal]))

  return (
    <>
      <section className="card hero" aria-label={tr('Calories and nutrients', 'Kalória és tápanyagok')}>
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
            {capital(formatSaltOfLimit(eaten.salt, today.saltLimit))}
          </p>
          <p className="muted">{formatAmount(eaten.kcal, '').trim()} {tr('of', '/')} {formatKcal(budget)} kcal{tr(' eaten', '')}</p>
        </div>
      </section>

      <section className="card">
        <div className="split">
          <h2>{today.isThisWeek ? tr('This week', 'Ez a hét') : tr('Week', 'Hét')}</h2>
          <p className="muted big">{formatKcal(Math.abs(today.weekLeft))} kcal {today.weekLeft < 0 ? tr('over', 'túllépés') : tr('left', 'maradt')}</p>
        </div>
        <ol className="week">
          {today.week.map((day) => (
            <li key={day.label} className={day.status}>
              <button aria-current={day.date === dayKey ? 'date' : undefined} onClick={() => onPickDay(day.date)}>
                <i style={{ height: `${Math.max(6, (day.kcal / tallest) * 43)}px` }} />
                {day.label}
                <span className="sr-only">{day.status === 'future' ? '' : day.status === 'not-logged' ? `: ${tr('nothing logged', 'nincs naplózva')}` : `: ${formatKcal(day.kcal)} kcal`}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
