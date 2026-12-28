import { useState } from 'react'
import type { PlannedSport, Workout } from '../db/db'
import type { DayData } from '../db/today'
import { showDate } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { tr } from '../lib/language'
import { formatMinutes } from '../lib/sport'
import { WorkoutSheet } from './SportSheets'

/** The day's sport: done workouts, and planned ones waiting for the watch's number. */
export function SportCard({ day, dayKey, todayKey }: { day: DayData; dayKey: string; todayKey: string }) {
  const [open, setOpen] = useState<{ workout?: Workout; planned?: PlannedSport } | null>(null)
  const isFuture = dayKey > todayKey
  const next = day.nextSport

  return (
    <section className="card">
      <div className="split">
        <h2>Sport</h2>
        {!isFuture && day.activities.length > 0 && <button className="text-button" onClick={() => setOpen({})}>{tr('Log workout', 'Edzés naplózása')}</button>}
      </div>
      {day.workouts.map((workout) => (
        <button key={workout.id} className="line" onClick={() => setOpen({ workout })}>
          <span>{workout.name}</span>
          <span className="accent">+{formatKcal(sportCredit(workout.activeKcal, workout.percent))} kcal</span>
        </button>
      ))}
      {day.plannedSport.map((planned) => (
        <button key={planned.id} className="line" disabled={isFuture} onClick={() => setOpen({ planned })}>
          <span>{planned.name}</span>
          <span className="muted">{formatMinutes(planned.minutes)} {tr('planned', 'tervezve')}</span>
        </button>
      ))}
      {day.workouts.length + day.plannedSport.length === 0 && (
        <p className="muted">
          {next
            ? tr(
              `Next: ${next.name.toLocaleLowerCase()} on ${showDate(next.date, { weekday: 'long' })}, ${formatMinutes(next.minutes)}`,
              `Következő: ${showDate(next.date, { weekday: 'long' })}, ${next.name.toLocaleLowerCase()}, ${formatMinutes(next.minutes)}`,
            )
            : tr('Nothing planned', 'Nincs tervezve semmi')}
        </p>
      )}
      {open && (
        <WorkoutSheet activities={day.activities} percent={day.sportPercent} date={dayKey} {...open} onClose={() => setOpen(null)} />
      )}
    </section>
  )
}
