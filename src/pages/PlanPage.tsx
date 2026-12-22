import { useState } from 'react'
import { NextWeekSheet } from '../components/NextWeekSheet'
import { comingSoon } from '../components/Toast'
import { fromDayKey, monthGrid, toDayKey } from '../lib/dates'
import { SAMPLE_ON, samplePlan, type PlannedDay } from '../sample'

const MEALS = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
] as const

const plan: Record<string, PlannedDay> = SAMPLE_ON ? samplePlan : {}

export function PlanPage() {
  const today = toDayKey(new Date())
  const [selected, setSelected] = useState(SAMPLE_ON ? '2026-12-26' : today)
  const [month, setMonth] = useState(() => {
    const date = fromDayKey(selected)
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })
  const [planning, setPlanning] = useState(false)

  const thisYear = month.getFullYear() === new Date().getFullYear()
  const title = month.toLocaleDateString('en-GB', { month: 'long', year: thisYear ? undefined : 'numeric' })
  const moveMonth = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  const day = plan[selected]
  const selectedDate = fromDayKey(selected)
  const dayTitle = `${selectedDate.toLocaleDateString('en-GB', { weekday: 'long' })}, ${selectedDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`

  return (
    <>
      <header className="split">
        <h1 aria-live="polite">{title}</h1>
        <div className="month-nav">
          <button aria-label="Previous month" onClick={() => moveMonth(-1)}>‹</button>
          <button aria-label="Next month" onClick={() => moveMonth(1)}>›</button>
        </div>
      </header>

      <section className="card calendar" aria-label={title}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((letter, index) => (
          <span key={index} className="weekday" aria-hidden="true">{letter}</span>
        ))}
        {monthGrid(month.getFullYear(), month.getMonth()).map((key, index) => {
          if (!key) return <span key={index} />
          const planned = plan[key]
          const hasMeal = Boolean(planned?.breakfast || planned?.lunch || planned?.dinner)
          const spoken = [
            fromDayKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
            hasMeal && 'meals planned',
            planned?.sport && 'sport planned',
          ].filter(Boolean).join(', ')
          return (
            <button
              key={index}
              aria-label={spoken}
              aria-pressed={key === selected}
              aria-current={key === today ? 'date' : undefined}
              onClick={() => setSelected(key)}
            >
              <span className="day">{Number(key.slice(-2))}</span>
              <span className="dots">
                {hasMeal && <i style={{ background: 'var(--mint)' }} />}
                {planned?.sport && <i style={{ background: 'var(--sport)' }} />}
              </span>
            </button>
          )
        })}
      </section>

      <section className="card">
        <h2>{dayTitle}</h2>
        <ul className="marked-list compact">
          {MEALS.map(({ id, label }) => (
            <li key={id} style={{ '--c': `var(--${id})` } as React.CSSProperties}>
              <div>
                <p className="marked-title">{label}</p>
                {day?.[id] ? (
                  <p className="planned">{day[id]}</p>
                ) : (
                  <button className="planned" onClick={() => comingSoon('Planning meals', 6)}>+ Plan a meal</button>
                )}
              </div>
            </li>
          ))}
          {day?.sport && (
            <li className="with-icon" style={{ '--c': 'var(--sport)' } as React.CSSProperties}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="17.5" cy="7" r="2.5" />
                <path d="M3 13l5-5 6 5M2 18.5q2.5-2.5 5 0t5 0 5 0 5 0" />
              </svg>
              <div>
                <p className="marked-title">Sport</p>
                <p className="planned">{day.sport}</p>
              </div>
            </li>
          )}
        </ul>
      </section>

      <button className="btn primary" onClick={() => (SAMPLE_ON ? setPlanning(true) : comingSoon('The weekly planner', 6))}>
        Plan next week
      </button>
      <button className="btn soft accent" onClick={() => comingSoon('The shopping list', 6)}>Shopping list for this week</button>

      {planning && <NextWeekSheet onClose={() => setPlanning(false)} />}
    </>
  )
}
