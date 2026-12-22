import { useState } from 'react'
import { CalorieRing } from '../components/CalorieRing'
import { QuickAddSheet } from '../components/QuickAddSheet'
import { useToday } from '../db/today'
import { toDayKey } from '../lib/dates'
import { formatKcal } from '../lib/format'
import { MEALS } from '../meals'
import type { QuickItem } from '../sample'

const MACROS = [
  { key: 'protein', label: 'Protein' },
  { key: 'carbs', label: 'Carbs' },
  { key: 'fat', label: 'Fat' },
] as const

export function TodayPage() {
  const now = new Date()
  const today = useToday(toDayKey(now))
  const [adding, setAdding] = useState<QuickItem | null>(null)
  const weekday = now.toLocaleDateString('en-GB', { weekday: 'long' })
  const date = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

  const tallest = today ? Math.max(today.target, ...today.week.map((day) => day.kcal)) : 1

  return (
    <>
      <header>
        <p className="muted">{weekday}, {date}</p>
        <h1>Today</h1>
      </header>

      {today && (
        <>
          <section className="card hero" aria-label="Calories and nutrients">
            <div className="hero-main">
              <CalorieRing eaten={today.eaten} target={today.target} macros={today.macros} />
              <div className="macros">
                {MACROS.map(({ key, label }) => (
                  <div key={key} style={{ '--c': `var(--${key})` } as React.CSSProperties}>
                    <p className="macro-name">{label}</p>
                    <p><strong>{Math.round(today.macros[key])}</strong> <span className="small">/ {today.macroTargets[key]} g</span></p>
                    <div className="bar"><i style={{ width: `${Math.min(100, (today.macros[key] / today.macroTargets[key]) * 100)}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="hero-foot">
              <p className={Number(today.salt.replace('at least ', '')) > today.saltLimit ? 'over' : undefined}>
                Salt {today.salt} of {today.saltLimit} g
              </p>
              <p className="muted">{formatKcal(today.eaten)} of {formatKcal(today.target)} kcal eaten</p>
            </div>
          </section>

          <section className="card">
            <div className="split">
              <h2>This week</h2>
              <p className="muted big">
                {formatKcal(Math.abs(today.weekLeft))} kcal {today.weekLeft < 0 ? 'over' : 'left'}
              </p>
            </div>
            <ol className="week">
              {today.week.map((day) => (
                <li key={day.label} className={day.status}>
                  <i style={{ height: `${Math.max(6, (day.kcal / tallest) * 43)}px` }} />
                  {day.label}
                  <span className="sr-only">{day.status === 'future' ? '' : `: ${formatKcal(day.kcal)} kcal`}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="card">
            <h2>Quick add</h2>
            {today.quickAdd.length === 0 ? (
              <p className="muted">The foods you use most will appear here.</p>
            ) : (
              <div className="pills">
                {today.quickAdd.map((item) => (
                  <button key={item.name} onClick={() => setAdding(item)}>
                    {item.name}
                    <span className="muted">{formatKcal(item.kcal)} kcal</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2>Today’s meals</h2>
            <ul className="marked-list">
              {MEALS.map(({ id, label }) => {
                const meal = today.meals[id]
                return (
                  <li key={id} style={{ '--c': `var(--${id})` } as React.CSSProperties}>
                    <div>
                      <p className="marked-title">{label}</p>
                      <p className="muted">{meal ? meal.names.join(', ') : 'Nothing logged yet'}</p>
                    </div>
                    <p className="row-value">{meal?.kcal ?? '–'}</p>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="card row">
            <h2>{today.plannedSport?.title ?? 'Sport'}</h2>
            <p className="muted big">{today.plannedSport?.detail ?? 'Nothing planned'}</p>
          </section>

          {adding && <QuickAddSheet item={adding} today={today} onClose={() => setAdding(null)} />}
        </>
      )}
    </>
  )
}
