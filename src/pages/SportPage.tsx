import { useState } from 'react'
import { NumberField } from '../components/NumberField'
import { GoalSheet, ProfileSheet, TargetSheet, WeightSheet } from '../components/ProfileSheets'
import { Row } from '../components/Row'
import { ActivitySheet, WorkoutSheet } from '../components/SportSheets'
import { WeightChart } from '../components/WeightChart'
import { useBody, type Body } from '../db/body'
import { saveSettings } from '../db/settings'
import { useActivities, useRecentWorkouts } from '../db/sport'
import { addDays, dayName, longDate, toDayKey } from '../lib/dates'
import { sportCredit } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { estimatePerHour, FALLBACK_KG, formatMinutes } from '../lib/sport'
import { useRoute } from '../useRoute'

export function SportPage() {
  const onProgress = useRoute().sub === 'progress'
  const body = useBody()
  return (
    <>
      <h1>{onProgress ? 'Progress' : 'Sport'}</h1>
      <nav className="choices" aria-label="Sport sections">
        <a className="btn pill" href="#/sport" aria-current={onProgress ? undefined : 'page'}>Activities</a>
        <a className="btn pill" href="#/sport/progress" aria-current={onProgress ? 'page' : undefined}>Progress</a>
      </nav>
      {body && (onProgress ? <Progress body={body} /> : <Activities body={body} />)}
    </>
  )
}

function Activities({ body }: { body: Body }) {
  const activities = useActivities()
  const workouts = useRecentWorkouts(5)
  const [open, setOpen] = useState<{ kind: 'activity' | 'workout'; id?: string } | null>(null)
  if (!activities || !workouts) return null

  const today = toDayKey(new Date())
  const { weightKg, settings } = body
  const close = () => setOpen(null)

  return (
    <>
      <p className="label">
        Estimates for planning, at {weightKg ?? FALLBACK_KG} kg{weightKg === null && ' (add your weight under Progress)'}
      </p>
      {activities.map((activity) => {
        const kcal = estimatePerHour(activity, weightKg)
        return (
          <Row
            key={activity.id} title={activity.name} detail={['1 hr', activity.detail].filter(Boolean).join(', ')}
            value={kcal === null ? '–' : `≈ ${formatKcal(kcal)} kcal`} onClick={() => setOpen({ kind: 'activity', id: activity.id })}
          />
        )
      })}
      <button className="btn soft accent" onClick={() => setOpen({ kind: 'activity' })}>+ Add activity</button>

      <p className="label">After a workout</p>
      {workouts.map((workout) => (
        <Row
          key={workout.id} title={workout.name} accent
          detail={[
            ['Today', 'Yesterday'].includes(dayName(workout.date, today)) ? dayName(workout.date, today) : longDate(workout.date, today),
            workout.minutes && formatMinutes(workout.minutes),
            `${formatKcal(workout.activeKcal)} kcal on your watch`,
          ].filter(Boolean).join(' · ')}
          value={`+${formatKcal(sportCredit(workout.activeKcal, workout.percent))} kcal`}
          onClick={() => setOpen({ kind: 'workout', id: workout.id })}
        />
      ))}
      <button className="btn soft accent" disabled={activities.length === 0} onClick={() => setOpen({ kind: 'workout' })}>Log workout</button>
      <NumberField
        label="Counts towards food" hint="Share of your watch’s calories" unit="%" min={0} max={100} wholeNumber
        value={settings.sportPercent} onSave={(sportPercent) => saveSettings({ sportPercent })}
      />
      <p className="small muted">Watches often overestimate, so half is a careful start. A change applies to workouts you log from now on.</p>

      {open?.kind === 'activity' && (
        <ActivitySheet activity={activities.find((item) => item.id === open.id)} weightKg={weightKg} onClose={close} />
      )}
      {open?.kind === 'workout' && (
        <WorkoutSheet
          activities={activities} percent={settings.sportPercent} date={today}
          workout={workouts.find((item) => item.id === open.id)} onClose={close}
        />
      )}
    </>
  )
}

function Progress({ body }: { body: Body }) {
  const [open, setOpen] = useState<'profile' | 'goal' | 'target' | 'weight' | null>(null)
  const { settings, weights, weightKg, target } = body
  const close = () => setOpen(null)
  const { sex, birthYear, heightCm, goal, goalWeightKg } = settings

  // The last 12 weeks, or everything if you started more recently or paused.
  const recent = weights.filter((weight) => weight.date >= addDays(toDayKey(new Date()), -84))
  const shown = recent.length >= 2 ? recent : weights

  const goalDetail = target.goalReached
    ? 'Reached! Your target now keeps this weight'
    : goal === 'maintain' ? 'Keep my weight' : `${settings.weeklyRateKg} kg per week`
  const targetDetail = {
    calculated: target.raisedToMinimum ? 'Raised to the safe minimum, so progress will be slower' : 'Before adding sport',
    own: 'Your own number, before adding sport',
    'no-profile': 'Typed in by hand. Fill in your profile to calculate it',
  }[target.source]

  return (
    <>
      <p className="label">Your profile</p>
      <Row
        title="Age · Sex" detail="Used for the estimate" onClick={() => setOpen('profile')}
        value={sex && birthYear ? `${new Date().getFullYear() - birthYear} · ${sex === 'male' ? 'Male' : 'Female'}` : 'Add'}
      />
      <Row
        title="Height · Weight" detail="Update weight weekly" onClick={() => setOpen('profile')}
        value={heightCm || weightKg ? [heightCm && `${heightCm} cm`, weightKg && `${weightKg} kg`].filter(Boolean).join(' · ') : 'Add'}
      />
      <Row title="Goal" detail={goalDetail} value={goalWeightKg ? `${goalWeightKg} kg` : 'Change'} onClick={() => setOpen('goal')} />
      <Row
        title="Daily burn without sport" detail="Estimate"
        value={target.maintenanceKcal ? `≈ ${formatKcal(target.maintenanceKcal)} kcal` : '–'}
      />
      <Row
        title="Daily food target" detail={targetDetail} accent onClick={() => setOpen('target')}
        value={`${target.source === 'calculated' ? '≈ ' : ''}${formatKcal(target.kcal)} kcal`}
      />
      <NumberField
        label="Salt limit" hint="Per day" unit="g" min={0.5} max={20}
        value={settings.saltLimitG} onSave={(saltLimitG) => saveSettings({ saltLimitG })}
      />

      <p className="label">{shown === recent ? 'Weight, last 12 weeks' : 'Weight'}</p>
      {shown.length >= 2 ? <WeightChart weights={shown} /> : <p className="card muted">Your chart starts with your second weight.</p>}
      <button className="btn soft accent" onClick={() => setOpen('weight')}>Log weight</button>
      <p className="small muted">Estimates for healthy adults (Mifflin-St Jeor formula), not medical advice.</p>

      {open === 'profile' && <ProfileSheet body={body} onClose={close} />}
      {open === 'goal' && <GoalSheet body={body} onClose={close} />}
      {open === 'target' && <TargetSheet body={body} onClose={close} />}
      {open === 'weight' && <WeightSheet body={body} onClose={close} />}
    </>
  )
}
