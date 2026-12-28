import { useState } from 'react'
import type { Activity, PlannedSport, Workout } from '../db/db'
import { planSport, removePlannedSport } from '../db/plan'
import { deleteActivity, deleteWorkout, saveActivity, saveWorkout } from '../db/sport'
import { toDayKey } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { tr } from '../lib/language'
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
    if (!name.trim()) found.name = tr('Enter a name.', 'Adj meg egy nevet.')
    if (kcal.trim() ? !value || value > 2000 : !estimate) found.kcal = tr('Enter 1 to 2000 kcal.', '1 és 2000 kcal közötti szám.')
    setErrors(found)
    if (Object.keys(found).length > 0) return false
    await saveActivity({ name: name.trim(), detail: detail.trim(), kcalPerHour: kcal.trim() ? value : null }, activity?.id)
    return true
  }

  return (
    <FormSheet
      title={activity ? tr('Edit activity', 'Sport szerkesztése') : tr('New activity', 'Új sport')} draft={[name, detail, kcal]} onSave={save} onClose={onClose}
      remove={activity && { name: activity.name, label: tr('Delete activity', 'Sport törlése'), action: () => deleteActivity(activity.id) }}
    >
      <TextField label={tr('Activity', 'Sport')} value={name} onChange={setName} error={errors.name} />
      <TextField label={tr('Details', 'Részletek')} placeholder={tr('Optional', 'Nem kötelező')} value={detail} onChange={setDetail} />
      <TextField
        label={tr('Active calories per hour', 'Aktív kalória óránként')} unit="kcal" numeric value={kcal} onChange={setKcal} error={errors.kcal}
        placeholder={estimate ? `${estimate} ${tr('(estimate from your weight)', '(becslés a súlyodból)')}` : ''}
      />
      <p className="small muted">{tr('Only used for planning. After a workout, your watch’s number counts.', 'Csak a tervezéshez kell. Edzés után az órád száma számít.')}</p>
    </FormSheet>
  )
}

function ActivitySelect({ activities, value, onChange }: { activities: Activity[]; value: string; onChange: (id: string) => void }) {
  return (
    <label className="text-field">
      <span className="field-label">{tr('Activity', 'Sport')}</span>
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
    if (!typed || typed > 5000) found.kcal = tr('Enter 1 to 5000 kcal.', '1 és 5000 kcal közötti szám.')
    if (minutes.trim() && (!time || time > 1440)) found.minutes = tr('Enter 1 to 1440, or leave empty.', '1 és 1440 közötti szám, vagy hagyd üresen.')
    if (!date || date > today) found.date = tr('Choose today or earlier.', 'Válaszd a mai vagy egy korábbi napot.')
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
      title={workout ? tr('Edit workout', 'Edzés szerkesztése') : tr('Log workout', 'Edzés naplózása')} draft={[activityId, date, minutes, kcal]} onSave={save} onClose={onClose}
      remove={workout && { name: tr(`this ${workout.name.toLocaleLowerCase()} workout`, `${workout.name.toLocaleLowerCase()} (edzés)`), label: tr('Delete workout', 'Edzés törlése'), action: () => deleteWorkout(workout.id) }}
    >
      <ActivitySelect activities={list} value={activityId} onChange={setActivityId} />
      <TextField label={tr('Active calories from your watch', 'Aktív kalória az órádról')} unit="kcal" numeric value={kcal} onChange={setKcal} error={errors.kcal} />
      <div className="form-grid">
        <TextField label={tr('Date', 'Dátum')} date={{ max: today }} value={date} onChange={setDate} error={errors.date} />
        <TextField label={tr('Time', 'Idő')} unit={tr('min', 'perc')} numeric placeholder={tr('Optional', 'Nem kötelező')} value={minutes} onChange={setMinutes} error={errors.minutes} />
      </div>
      <p className="muted">
        {typed
          ? tr(`${share}% counts: +${sportCredit(typed, share)} kcal for food.`, `${share}% számít: +${sportCredit(typed, share)} kcal ételre.`)
          : tr(`${share}% of it is added to your food budget.`, `Ennek ${share}%-a adódik az ételkeretedhez.`)}{' '}
        {tr(
          'Use “active”, not “total” calories: the total includes energy your daily target already covers.',
          'Az „aktív” kalóriát írd be, ne az „összeset”: az összesben olyan energia is van, amit a napi célod már tartalmaz.',
        )}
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
    if (!time || time > 1440) setError(tr('Enter 1 to 1440 minutes.', '1 és 1440 perc közötti szám.'))
    if (!time || time > 1440 || !name) return false
    await planSport({ date, activityId, name, minutes: time }, planned?.id)
    return true
  }

  return (
    <FormSheet
      title={planned ? tr('Planned sport', 'Tervezett sport') : tr('Plan sport', 'Sport tervezése')} draft={[activityId, minutes]} onSave={save} onClose={onClose}
      remove={planned && { name: tr(`planned ${planned.name.toLocaleLowerCase()}`, `${planned.name.toLocaleLowerCase()} (tervezett)`), label: tr('Remove from plan', 'Kivétel a tervből'), action: () => removePlannedSport(planned.id) }}
    >
      <ActivitySelect activities={activities} value={activityId} onChange={setActivityId} />
      <TextField label={tr('Time', 'Idő')} unit={tr('min', 'perc')} numeric value={minutes} onChange={setMinutes} error={error} />
    </FormSheet>
  )
}
