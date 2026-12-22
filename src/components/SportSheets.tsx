import { useState } from 'react'
import type { Activity, PlannedSport, Workout } from '../db/db'
import { planSport, removePlannedSport } from '../db/plan'
import { deleteActivity, deleteWorkout, saveActivity, saveWorkout } from '../db/sport'
import { toDayKey } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { parseDecimal } from '../lib/numbers'
import { estimatePerHour } from '../lib/sport'
import { FormSheet } from './FormSheet'
import { TextField } from './TextField'

type Errors = Record<string, string>

export function ActivitySheet({ activity, weightKg, onClose }: { activity?: Activity; weightKg: number | null; onClose: () => void }) {
  const [name, setName] = useState(activity?.name ?? '')
  const [detail, setDetail] = useState(activity?.detail ?? '')
  const [kcal, setKcal] = useState(activity?.kcalPerHour ? String(activity.kcalPerHour) : '')
  const [errors, setErrors] = useState<Errors>({})
  const estimate = activity && estimatePerHour({ met: activity.met, kcalPerHour: null }, weightKg)

  async function save() {
    const value = parseDecimal(kcal)
    const found: Errors = {}
    if (!name.trim()) found.name = 'Enter a name.'
    if (kcal.trim() ? !value || value > 2000 : !estimate) found.kcal = 'Enter 1 to 2000 kcal.'
    setErrors(found)
    if (Object.keys(found).length > 0) return false
    await saveActivity({ name: name.trim(), detail: detail.trim(), kcalPerHour: kcal.trim() ? value : null }, activity?.id)
    return true
  }

  return (
    <FormSheet
      title={activity ? 'Edit activity' : 'New activity'} draft={[name, detail, kcal]} onSave={save} onClose={onClose}
      remove={activity && { name: activity.name, label: 'Delete activity', action: () => deleteActivity(activity.id) }}
    >
      <TextField label="Activity" value={name} onChange={setName} error={errors.name} />
      <TextField label="Details" placeholder="Optional" value={detail} onChange={setDetail} />
      <TextField
        label="Active calories per hour" unit="kcal" numeric value={kcal} onChange={setKcal} error={errors.kcal}
        placeholder={estimate ? `${estimate} (estimate from your weight)` : ''}
      />
      <p className="small muted">Only used for planning. After a workout, your watch’s number counts.</p>
    </FormSheet>
  )
}

function ActivitySelect({ activities, value, onChange }: { activities: Activity[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="text-field">
      <span className="field-label">Activity</span>
      <span className="input-box">
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {activities.map((activity) => <option key={activity.id} value={activity.id}>{activity.name}</option>)}
        </select>
      </span>
    </label>
  )
}

interface WorkoutProps {
  activities: Activity[]
  percent: number
  date: string
  workout?: Workout
  planned?: PlannedSport
  onClose: () => void
}

export function WorkoutSheet({ activities, percent, date: startDate, workout, planned, onClose }: WorkoutProps) {
  const today = toDayKey(new Date())
  const from = workout ?? planned
  // Keep a deleted activity selectable for the workouts that used it.
  const list = from && !activities.some((activity) => activity.id === from.activityId)
    ? [{ id: from.activityId, name: from.name, detail: '', met: null, kcalPerHour: null, createdAt: 0 }, ...activities]
    : activities
  const [activityId, setActivityId] = useState(from?.activityId ?? list[0]?.id ?? '')
  const [date, setDate] = useState(from?.date ?? (startDate > today ? today : startDate))
  const [minutes, setMinutes] = useState(from?.minutes ? String(from.minutes) : '')
  const [kcal, setKcal] = useState(workout ? String(workout.activeKcal) : '')
  const [errors, setErrors] = useState<Errors>({})

  const typed = parseDecimal(kcal)
  const share = workout?.percent ?? percent

  async function save() {
    const time = parseDecimal(minutes)
    const activity = list.find((item) => item.id === activityId)
    const found: Errors = {}
    if (!typed || typed > 5000) found.kcal = 'Enter 1 to 5000 kcal.'
    if (minutes.trim() && (!time || time > 1440)) found.minutes = 'Enter 1 to 1440, or leave empty.'
    if (!date || date > today) found.date = 'Choose today or earlier.'
    setErrors(found)
    if (!typed || !activity || Object.keys(found).length > 0) return false
    await saveWorkout(
      { date, activityId, name: activity.name, minutes: minutes.trim() ? time : null, activeKcal: Math.round(typed) },
      { id: workout?.id, plannedId: planned?.id },
    )
    return true
  }

  return (
    <FormSheet
      title={workout ? 'Edit workout' : 'Log workout'} draft={[activityId, date, minutes, kcal]} onSave={save} onClose={onClose}
      remove={workout && { name: `this ${workout.name.toLocaleLowerCase()} workout`, label: 'Delete workout', action: () => deleteWorkout(workout.id) }}
    >
      <ActivitySelect activities={list} value={activityId} onChange={setActivityId} />
      <TextField label="Active calories from your watch" unit="kcal" numeric value={kcal} onChange={setKcal} error={errors.kcal} />
      <div className="form-grid">
        <TextField label="Date" date={{ max: today }} value={date} onChange={setDate} error={errors.date} />
        <TextField label="Time" unit="min" numeric placeholder="Optional" value={minutes} onChange={setMinutes} error={errors.minutes} />
      </div>
      <p className="muted">
        {typed ? `${share}% counts: +${sportCredit(typed, share)} kcal for food.` : `${share}% of it is added to your food budget.`}{' '}
        Use “active”, not “total” calories: the total includes energy your daily target already covers.
      </p>
    </FormSheet>
  )
}

export function PlanSportSheet({ activities, date, planned, onClose }: { activities: Activity[]; date: string; planned?: PlannedSport; onClose: () => void }) {
  const [activityId, setActivityId] = useState(planned?.activityId ?? activities[0]?.id ?? '')
  const [minutes, setMinutes] = useState(String(planned?.minutes ?? 60))
  const [error, setError] = useState<string>()

  async function save() {
    const time = parseDecimal(minutes)
    const name = activities.find((item) => item.id === activityId)?.name ?? planned?.name
    if (!time || time > 1440) setError('Enter 1 to 1440 minutes.')
    if (!time || time > 1440 || !name) return false
    await planSport({ date, activityId, name, minutes: time }, planned?.id)
    return true
  }

  return (
    <FormSheet
      title={planned ? 'Planned sport' : 'Plan sport'} draft={[activityId, minutes]} onSave={save} onClose={onClose}
      remove={planned && { name: `planned ${planned.name.toLocaleLowerCase()}`, label: 'Remove from plan', action: () => removePlannedSport(planned.id) }}
    >
      <ActivitySelect activities={activities} value={activityId} onChange={setActivityId} />
      <TextField label="Time" unit="min" numeric value={minutes} onChange={setMinutes} error={error} />
    </FormSheet>
  )
}
