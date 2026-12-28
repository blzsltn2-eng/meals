import { useState } from 'react'
import { ChoiceField } from '../components/ChoiceField'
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
import { formatKcal, formatNumber } from '../lib/format'
import { language, switchLanguage, tr } from '../lib/language'
import { estimatePerHour, FALLBACK_KG, formatMinutes } from '../lib/sport'
import { useRoute } from '../useRoute'

export function SportPage() {
  const onProgress = useRoute().sub === 'progress'
  const body = useBody()
  return (
    <>
      <h1>{onProgress ? tr('Progress', 'Haladás') : 'Sport'}</h1>
      <nav className="choices" aria-label={tr('Sport sections', 'Sport részei')}>
        <a className="btn pill" href="#/sport" aria-current={onProgress ? undefined : 'page'}>{tr('Activities', 'Sportok')}</a>
        <a className="btn pill" href="#/sport/progress" aria-current={onProgress ? 'page' : undefined}>{tr('Progress', 'Haladás')}</a>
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
        {tr('Estimates for planning, at', 'Becslések a tervezéshez, testsúly:')} {formatNumber(weightKg ?? FALLBACK_KG)} kg
        {weightKg === null && ` ${tr('(add your weight under Progress)', '(add meg a sajátod a Haladás alatt)')}`}
      </p>
      {activities.map((activity) => {
        const kcal = estimatePerHour(activity, weightKg)
        return (
          <Row
            key={activity.id} title={activity.name} detail={[formatMinutes(60), activity.detail].filter(Boolean).join(', ')}
            value={kcal === null ? '–' : `≈ ${formatKcal(kcal)} kcal`} onClick={() => setOpen({ kind: 'activity', id: activity.id })}
          />
        )
      })}
      <button className="btn soft accent" onClick={() => setOpen({ kind: 'activity' })}>{tr('+ Add activity', '+ Új sport')}</button>

      <p className="label">{tr('After a workout', 'Edzés után')}</p>
      {workouts.map((workout) => (
        <Row
          key={workout.id} title={workout.name} accent
          detail={[
            workout.date >= addDays(today, -1) ? dayName(workout.date, today) : longDate(workout.date, today),
            workout.minutes && formatMinutes(workout.minutes),
            `${formatKcal(workout.activeKcal)} kcal ${tr('on your watch', 'az órádon')}`,
          ].filter(Boolean).join(' · ')}
          value={`+${formatKcal(sportCredit(workout.activeKcal, workout.percent))} kcal`}
          onClick={() => setOpen({ kind: 'workout', id: workout.id })}
        />
      ))}
      <button className="btn soft accent" disabled={activities.length === 0} onClick={() => setOpen({ kind: 'workout' })}>{tr('Log workout', 'Edzés naplózása')}</button>
      <NumberField
        label={tr('Counts towards food', 'Ennyi számít bele az ételbe')} hint={tr('Share of your watch’s calories', 'Az órád által mért kalória része')} unit="%" min={0} max={100} wholeNumber
        value={settings.sportPercent} onSave={(sportPercent) => saveSettings({ sportPercent })}
      />
      <p className="small muted">{tr('Watches often overestimate, so half is a careful start. A change applies to workouts you log from now on.', 'Az órák gyakran túlbecsülnek, ezért a fele óvatos kezdés. A módosítás az ezután naplózott edzésekre vonatkozik.')}</p>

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
    ? tr('Reached! Your target now keeps this weight', 'Elérted! A célod most a súlyod megtartása')
    : goal === 'maintain' ? tr('Keep my weight', 'Súlytartás') : `${formatNumber(settings.weeklyRateKg)} kg ${tr('per week', 'hetente')}`
  const targetDetail = {
    calculated: target.raisedToMinimum ? tr('Raised to the safe minimum, so progress will be slower', 'A biztonságos minimumra emelve, ezért lassabb lesz a haladás') : tr('Before adding sport', 'Sport nélkül'),
    own: tr('Your own number, before adding sport', 'Saját szám, sport nélkül'),
    'no-profile': tr('Typed in by hand. Fill in your profile to calculate it', 'Kézzel megadva. A számításhoz töltsd ki a profilod'),
  }[target.source]

  return (
    <>
      <p className="label">{tr('Your profile', 'Profilod')}</p>
      <Row
        title={tr('Age · Sex', 'Kor · Nem')} detail={tr('Used for the estimate', 'A becsléshez kell')} onClick={() => setOpen('profile')}
        value={sex && birthYear ? `${new Date().getFullYear() - birthYear} · ${sex === 'male' ? tr('Male', 'Férfi') : tr('Female', 'Nő')}` : tr('Add', 'Megadás')}
      />
      <Row
        title={tr('Height · Weight', 'Magasság · Testsúly')} detail={tr('Update weight weekly', 'A súlyt hetente frissítsd')} onClick={() => setOpen('profile')}
        value={heightCm || weightKg ? [heightCm && `${heightCm} cm`, weightKg && `${formatNumber(weightKg)} kg`].filter(Boolean).join(' · ') : tr('Add', 'Megadás')}
      />
      <Row title={tr('Goal', 'Cél')} detail={goalDetail} value={goalWeightKg ? `${formatNumber(goalWeightKg)} kg` : tr('Change', 'Módosítás')} onClick={() => setOpen('goal')} />
      <Row
        title={tr('Daily burn without sport', 'Napi felhasználás sport nélkül')} detail={tr('Estimate', 'Becslés')}
        value={target.maintenanceKcal ? `≈ ${formatKcal(target.maintenanceKcal)} kcal` : '–'}
      />
      <Row
        title={tr('Daily food target', 'Napi ételcél')} detail={targetDetail} accent onClick={() => setOpen('target')}
        value={`${target.source === 'calculated' ? '≈ ' : ''}${formatKcal(target.kcal)} kcal`}
      />
      <NumberField
        label={tr('Salt limit', 'Sókorlát')} hint={tr('Per day', 'Naponta')} unit="g" min={0.5} max={20}
        value={settings.saltLimitG} onSave={(saltLimitG) => saveSettings({ saltLimitG })}
      />

      <p className="label">{shown === recent ? tr('Weight, last 12 weeks', 'Testsúly, utolsó 12 hét') : tr('Weight', 'Testsúly')}</p>
      {shown.length >= 2 ? <WeightChart weights={shown} /> : <p className="card muted">{tr('Your chart starts with your second weight.', 'A grafikon a második súlyméréssel indul.')}</p>}
      <button className="btn soft accent" onClick={() => setOpen('weight')}>{tr('Log weight', 'Testsúly naplózása')}</button>
      <p className="small muted">{tr('Estimates for healthy adults (Mifflin-St Jeor formula), not medical advice.', 'Becslések egészséges felnőtteknek (Mifflin–St Jeor-képlet), nem orvosi tanács.')}</p>

      {/* Both names in their own language, so you can always find the way back. */}
      <ChoiceField
        label="Nyelv / Language" value={language} onChange={(to) => { if (to !== language) switchLanguage(to) }}
        options={[{ value: 'hu', label: 'Magyar' }, { value: 'en', label: 'English' }]}
      />

      {open === 'profile' && <ProfileSheet body={body} onClose={close} />}
      {open === 'goal' && <GoalSheet body={body} onClose={close} />}
      {open === 'target' && <TargetSheet body={body} onClose={close} />}
      {open === 'weight' && <WeightSheet body={body} onClose={close} />}
    </>
  )
}
