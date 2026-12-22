import { useState } from 'react'
import { removeWeight, saveWeight, type Body } from '../db/body'
import { saveSettings } from '../db/settings'
import { toDayKey, longDate } from '../lib/dates'
import { isRateTooFast, type Goal, type Sex } from '../lib/energy'
import { formatKcal } from '../lib/format'
import { parseDecimal } from '../lib/numbers'
import { bmi, minimumKcal } from '../lib/target'
import { ChoiceField } from './ChoiceField'
import { FormSheet } from './FormSheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

type Errors = Record<string, string>
const inRange = (text: string, min: number, max: number) => {
  const value = parseDecimal(text)
  return value !== null && value >= min && value <= max ? value : null
}
const str = (value: number | null) => (value === null ? '' : String(value))

export function ProfileSheet({ body, onClose }: { body: Body; onClose: () => void }) {
  const { settings, weightKg } = body
  const [sex, setSex] = useState<Sex | null>(settings.sex)
  const [birthYear, setBirthYear] = useState(str(settings.birthYear))
  const [height, setHeight] = useState(str(settings.heightCm))
  const [weight, setWeight] = useState(str(weightKg))
  const [activityFactor, setActivityFactor] = useState(settings.activityFactor)
  const [errors, setErrors] = useState<Errors>({})

  async function save() {
    const thisYear = new Date().getFullYear()
    const year = inRange(birthYear, thisYear - 100, thisYear - 18)
    const heightCm = inRange(height, 120, 230)
    const kg = inRange(weight, 30, 300)
    const found: Errors = {}
    if (!sex) found.sex = 'Choose one; the formula needs it.'
    if (!year || !Number.isInteger(year)) found.birthYear = 'Enter a year. The formula is for adults of 18 and over.'
    if (!heightCm) found.height = 'Enter 120 to 230 cm.'
    if (!kg) found.weight = 'Enter 30 to 300 kg.'
    setErrors(found)
    if (!sex || !year || !heightCm || !kg || Object.keys(found).length > 0) return false
    await saveSettings({ sex, birthYear: year, heightCm, activityFactor })
    if (kg !== weightKg) await saveWeight({ date: toDayKey(new Date()), kg })
    return true
  }

  return (
    <FormSheet title="Your profile" detail="Used to estimate your daily calories" draft={[sex, birthYear, height, weight, activityFactor]} onSave={save} onClose={onClose}>
      <ChoiceField
        label="Sex used in the formula" value={sex} onChange={setSex} error={errors.sex}
        options={[{ value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]}
      />
      <TextField label="Year of birth" numeric value={birthYear} onChange={setBirthYear} error={errors.birthYear} />
      <div className="form-grid">
        <TextField label="Height" unit="cm" numeric value={height} onChange={setHeight} error={errors.height} />
        <TextField label="Weight" unit="kg" numeric value={weight} onChange={setWeight} error={errors.weight} />
      </div>
      <ChoiceField
        label="Everyday movement, without workouts" value={activityFactor} onChange={setActivityFactor}
        options={[{ value: 1.2, label: 'Mostly sitting' }, { value: 1.35, label: 'Mixed' }, { value: 1.5, label: 'On my feet' }]}
      />
      <p className="small muted">Workouts are added separately, so don’t count them here.</p>
    </FormSheet>
  )
}

export function GoalSheet({ body, onClose }: { body: Body; onClose: () => void }) {
  const { settings, weightKg } = body
  const [goal, setGoal] = useState<Goal>(settings.goal)
  const [goalWeight, setGoalWeight] = useState(str(settings.goalWeightKg))
  const [rate, setRate] = useState(String(settings.weeklyRateKg))
  const [errors, setErrors] = useState<Errors>({})

  const typedRate = parseDecimal(rate)
  const fast = weightKg !== null && typedRate !== null && isRateTooFast({ goal, weeklyRateKg: typedRate, weightKg })

  async function save() {
    if (goal === 'maintain') {
      await saveSettings({ goal, goalWeightKg: null })
      return true
    }
    const kg = inRange(goalWeight, 30, 300)
    const weeklyRateKg = inRange(rate, 0.1, 1)
    const found: Errors = {}
    if (!kg) found.goalWeight = 'Enter 30 to 300 kg.'
    else if (weightKg && goal === 'lose' && kg >= weightKg) found.goalWeight = `Enter less than ${weightKg} kg.`
    else if (weightKg && goal === 'gain' && kg <= weightKg) found.goalWeight = `Enter more than ${weightKg} kg.`
    else if (goal === 'lose' && settings.heightCm && bmi(kg, settings.heightCm) < 18.5) {
      found.goalWeight = 'That is underweight for your height. Please choose a higher weight, or ask a doctor.'
    }
    if (!weeklyRateKg) found.rate = 'Enter 0.1 to 1 kg.'
    setErrors(found)
    if (!kg || !weeklyRateKg || Object.keys(found).length > 0) return false
    await saveSettings({ goal, goalWeightKg: kg, weeklyRateKg })
    return true
  }

  return (
    <FormSheet title="Your goal" draft={[goal, goalWeight, rate]} onSave={save} onClose={onClose}>
      <ChoiceField
        label="I want to" value={goal} onChange={setGoal}
        options={[{ value: 'lose', label: 'Lose weight' }, { value: 'maintain', label: 'Keep it' }, { value: 'gain', label: 'Gain weight' }]}
      />
      {goal !== 'maintain' && (
        <div className="form-grid">
          <TextField label="Goal weight" unit="kg" numeric value={goalWeight} onChange={setGoalWeight} error={errors.goalWeight} />
          <TextField label="Per week" unit="kg" numeric value={rate} onChange={setRate} error={errors.rate} />
        </div>
      )}
      {fast && goal !== 'maintain' && <p className="small over">That’s fast for your weight. A slower rate is easier to keep up and protects muscle.</p>}
    </FormSheet>
  )
}

export function TargetSheet({ body, onClose }: { body: Body; onClose: () => void }) {
  const { settings, target } = body
  const canCalculate = target.source !== 'no-profile'
  const [own, setOwn] = useState(settings.ownTarget || !canCalculate)
  const [kcal, setKcal] = useState(String(settings.dailyKcal))
  const [error, setError] = useState<string>()
  const minimum = minimumKcal(settings)

  async function save() {
    if (!own) {
      await saveSettings({ ownTarget: false })
      return true
    }
    const value = inRange(kcal, minimum, 6000)
    if (value === null) {
      setError(`Enter ${formatKcal(minimum)} to 6,000 kcal.`)
      return false
    }
    // Without a profile, "own" isn't a choice yet, so a later profile can take over.
    await saveSettings({ dailyKcal: Math.round(value), ownTarget: canCalculate })
    return true
  }

  return (
    <FormSheet title="Daily food target" detail="Before adding sport" draft={[own, kcal]} onSave={save} onClose={onClose}>
      {canCalculate ? (
        <ChoiceField
          label="Use" value={own ? 'own' : 'calculated'} onChange={(value) => setOwn(value === 'own')}
          options={[{ value: 'calculated', label: 'Calculated' }, { value: 'own', label: 'My own number' }]}
        />
      ) : <p className="muted">Fill in your profile and the app calculates this for you.</p>}
      {own && <TextField label="Calories per day" unit="kcal" numeric value={kcal} onChange={setKcal} error={error} />}
    </FormSheet>
  )
}

export function WeightSheet({ body, onClose }: { body: Body; onClose: () => void }) {
  const today = toDayKey(new Date())
  const [date, setDate] = useState(today)
  const [kg, setKg] = useState('')
  const [errors, setErrors] = useState<Errors>({})

  async function save() {
    const value = inRange(kg, 30, 300)
    const found: Errors = {}
    if (!value) found.kg = 'Enter 30 to 300 kg.'
    if (!date || date > today) found.date = 'Choose today or earlier.'
    setErrors(found)
    if (!value || found.date) return false
    await saveWeight({ date, kg: value })
    return true
  }

  return (
    <FormSheet title="Log weight" detail="Once a week, in the morning, works well" draft={[date, kg]} onSave={save} onClose={onClose}>
      <div className="form-grid">
        <TextField label="Weight" unit="kg" numeric value={kg} onChange={setKg} error={errors.kg} />
        <TextField label="Date" date={{ max: today }} value={date} onChange={setDate} error={errors.date} />
      </div>
      {body.weights.length > 0 && (
        <ul className="entries">
          {body.weights.slice(-5).reverse().map((weight) => (
            <li key={weight.date}>
              <span>{longDate(weight.date, today)}</span>
              <span>{weight.kg} kg</span>
              <button
                type="button" className="remove" aria-label={`Remove ${weight.kg} kg on ${longDate(weight.date, today)}`}
                onClick={() => removeWeight(weight.date).catch(() => showToast("Couldn't remove it. Try again."))}
              >×</button>
            </li>
          ))}
        </ul>
      )}
    </FormSheet>
  )
}
