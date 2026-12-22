import { NumberField } from '../components/NumberField'
import { Row } from '../components/Row'
import { comingSoon } from '../components/Toast'
import { WeightChart } from '../components/WeightChart'
import { saveSettings, useSettings } from '../db/settings'
import { formatKcal } from '../lib/format'
import { SAMPLE_ON, sampleActivities, sampleWeights } from '../sample'
import { useRoute } from '../useRoute'

export function SportPage() {
  const onProgress = useRoute().sub === 'progress'
  return (
    <>
      <h1>{onProgress ? 'Progress' : 'Sport'}</h1>
      <nav className="choices" aria-label="Sport sections">
        <a className="btn pill" href="#/sport" aria-current={onProgress ? undefined : 'page'}>Activities</a>
        <a className="btn pill" href="#/sport/progress" aria-current={onProgress ? 'page' : undefined}>Progress</a>
      </nav>
      {onProgress ? <Progress /> : <Activities />}
    </>
  )
}

function Activities() {
  return (
    <>
      <p className="label">Estimates for planning{SAMPLE_ON && ', at 85 kg'}</p>
      {SAMPLE_ON
        ? sampleActivities.map((activity) => (
            <Row key={activity.name} title={activity.name} detail={activity.detail} value={`≈ ${activity.kcal} kcal`} />
          ))
        : <p className="card muted">No activities yet.</p>}
      <button className="btn soft accent" onClick={() => comingSoon('Adding activities', 5)}>+ Add activity</button>

      <p className="label">After a workout</p>
      {SAMPLE_ON && <Row title="Saturday swim" detail="Type the number from your watch" value="430 kcal" accent />}
      <button className="btn soft accent" onClick={() => comingSoon('Logging workouts', 5)}>Log workout</button>
    </>
  )
}

function Progress() {
  const settings = useSettings()
  if (SAMPLE_ON) {
    return (
      <>
        <p className="label">Example profile</p>
        <Row title="Age · Sex" detail="Used for the estimate" value="35 · Male" />
        <Row title="Height · Weight" detail="Update weight weekly" value="180 cm · 85 kg" />
        <Row title="Goal" detail="0.5 kg per week" value="80 kg" />
        <Row title="Daily burn without sport" detail="Estimate" value={`≈ ${formatKcal(2170)} kcal`} />
        <Row title="Daily food target" detail="Before adding sport" value={`≈ ${formatKcal(1620)} kcal`} accent />
        <p className="label">Weight, last 5 weeks</p>
        <WeightChart weights={sampleWeights} />
      </>
    )
  }
  return (
    <>
      <p className="label">Your profile</p>
      <Row title="Age · Sex" detail="Used for the estimate" value="Not set" />
      <Row title="Height · Weight" detail="Update weight weekly" value="Not set" />
      <Row title="Goal" detail="Target weight and weekly rate" value="Not set" />
      <p className="label">Daily limits</p>
      {settings && (
        <>
          <NumberField
            label="Daily food target" hint="Before adding sport" unit="kcal" min={1200} max={6000} wholeNumber
            value={settings.dailyKcal} onSave={(dailyKcal) => saveSettings({ dailyKcal })}
          />
          <NumberField
            label="Salt limit" hint="Per day" unit="g" min={0.5} max={20}
            value={settings.saltLimitG} onSave={(saltLimitG) => saveSettings({ saltLimitG })}
          />
        </>
      )}
      <p className="label">Weight</p>
      <p className="card muted">Your chart starts once you log your weight.</p>
    </>
  )
}
