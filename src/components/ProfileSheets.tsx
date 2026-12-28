import { useState } from 'react'
import { removeWeight, saveWeight, type Body } from '../db/body'
import { saveSettings } from '../db/settings'
import { toDayKey, longDate } from '../lib/dates'
import { isRateTooFast, type Goal, type Sex } from '../lib/energy'
import { formatKcal, formatNumber } from '../lib/format'
import { tr } from '../lib/language'
import { parseDecimal } from '../lib/numbers'
import { bmi, minimumKcal } from '../lib/target'
import { ChoiceField } from './ChoiceField'
import { FormSheet } from './FormSheet'
import { TextField } from './TextField'
import { showToast } from './Toast'
import { REMOVE_FAILED } from './messages'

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
    if (!sex) found.sex = tr('Choose one; the formula needs it.', 'Válassz egyet, a képlethez kell.')
    if (!year || !Number.isInteger(year)) found.birthYear = tr('Enter a year. The formula is for adults of 18 and over.', 'Adj meg egy évszámot. A képlet 18 éven felülieknek szól.')
    if (!heightCm) found.height = tr('Enter 120 to 230 cm.', '120 és 230 cm közötti szám.')
    if (!kg) found.weight = tr('Enter 30 to 300 kg.', '30 és 300 kg közötti szám.')
    setErrors(found)
    if (!sex || !year || !heightCm || !kg || Object.keys(found).length > 0) return false
    await saveSettings({ sex, birthYear: year, heightCm, activityFactor })
    if (kg !== weightKg) await saveWeight({ date: toDayKey(new Date()), kg })
    return true
  }

  return (
    <FormSheet title={tr('Your profile', 'Profilod')} detail={tr('Used to estimate your daily calories', 'A napi kalória becsléséhez')} draft={[sex, birthYear, height, weight, activityFactor]} onSave={save} onClose={onClose}>
      <ChoiceField
        label={tr('Sex used in the formula', 'Nem (a képlethez)')} value={sex} onChange={setSex} error={errors.sex}
        options={[{ value: 'female', label: tr('Female', 'Nő') }, { value: 'male', label: tr('Male', 'Férfi') }]}
      />
      <TextField label={tr('Year of birth', 'Születési év')} numeric value={birthYear} onChange={setBirthYear} error={errors.birthYear} />
      <div className="form-grid">
        <TextField label={tr('Height', 'Magasság')} unit="cm" numeric value={height} onChange={setHeight} error={errors.height} />
        <TextField label={tr('Weight', 'Testsúly')} unit="kg" numeric value={weight} onChange={setWeight} error={errors.weight} />
      </div>
      <ChoiceField
        label={tr('Everyday movement, without workouts', 'Mindennapi mozgás, edzés nélkül')} value={activityFactor} onChange={setActivityFactor}
        options={[{ value: 1.2, label: tr('Mostly sitting', 'Többnyire ülök') }, { value: 1.35, label: tr('Mixed', 'Vegyes') }, { value: 1.5, label: tr('On my feet', 'Sokat állok, járok') }]}
      />
      <p className="small muted">{tr('Workouts are added separately, so don’t count them here.', 'Az edzések külön számítanak, ide ne vedd bele őket.')}</p>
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
    if (!kg) found.goalWeight = tr('Enter 30 to 300 kg.', '30 és 300 kg közötti szám.')
    else if (weightKg && goal === 'lose' && kg >= weightKg) found.goalWeight = tr(`Enter less than ${weightKg} kg.`, `Kevesebb legyen, mint ${formatNumber(weightKg)} kg.`)
    else if (weightKg && goal === 'gain' && kg <= weightKg) found.goalWeight = tr(`Enter more than ${weightKg} kg.`, `Több legyen, mint ${formatNumber(weightKg)} kg.`)
    else if (goal === 'lose' && settings.heightCm && bmi(kg, settings.heightCm) < 18.5) {
      found.goalWeight = tr('That is underweight for your height. Please choose a higher weight, or ask a doctor.', 'Ez a magasságodhoz képest sovány. Válassz magasabb súlyt, vagy kérdezz meg egy orvost.')
    }
    if (!weeklyRateKg) found.rate = tr('Enter 0.1 to 1 kg.', '0,1 és 1 kg közötti szám.')
    setErrors(found)
    if (!kg || !weeklyRateKg || Object.keys(found).length > 0) return false
    await saveSettings({ goal, goalWeightKg: kg, weeklyRateKg })
    return true
  }

  return (
    <FormSheet title={tr('Your goal', 'Célod')} draft={[goal, goalWeight, rate]} onSave={save} onClose={onClose}>
      <ChoiceField
        label={tr('I want to', 'Szeretnék')} value={goal} onChange={setGoal}
        options={[{ value: 'lose', label: tr('Lose weight', 'Fogyni') }, { value: 'maintain', label: tr('Keep it', 'Tartani a súlyom') }, { value: 'gain', label: tr('Gain weight', 'Hízni') }]}
      />
      {goal !== 'maintain' && (
        <div className="form-grid">
          <TextField label={tr('Goal weight', 'Célsúly')} unit="kg" numeric value={goalWeight} onChange={setGoalWeight} error={errors.goalWeight} />
          <TextField label={tr('Per week', 'Hetente')} unit="kg" numeric value={rate} onChange={setRate} error={errors.rate} />
        </div>
      )}
      {fast && goal !== 'maintain' && <p className="small over">{tr('That’s fast for your weight. A slower rate is easier to keep up and protects muscle.', 'Ez a súlyodhoz képest gyors. A lassabb tempót könnyebb tartani, és az izmokat is kíméli.')}</p>}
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
      setError(tr(`Enter ${formatKcal(minimum)} to ${formatKcal(6000)} kcal.`, `${formatKcal(minimum)} és ${formatKcal(6000)} kcal közötti szám.`))
      return false
    }
    // Without a profile, "own" isn't a choice yet, so a later profile can take over.
    await saveSettings({ dailyKcal: Math.round(value), ownTarget: canCalculate })
    return true
  }

  return (
    <FormSheet title={tr('Daily food target', 'Napi ételcél')} detail={tr('Before adding sport', 'Sport nélkül')} draft={[own, kcal]} onSave={save} onClose={onClose}>
      {canCalculate ? (
        <ChoiceField
          label={tr('Use', 'Melyiket használod')} value={own ? 'own' : 'calculated'} onChange={(value) => setOwn(value === 'own')}
          options={[{ value: 'calculated', label: tr('Calculated', 'Számított') }, { value: 'own', label: tr('My own number', 'Saját szám') }]}
        />
      ) : <p className="muted">{tr('Fill in your profile and the app calculates this for you.', 'Töltsd ki a profilod, és az alkalmazás kiszámolja.')}</p>}
      {own && <TextField label={tr('Calories per day', 'Napi kalória')} unit="kcal" numeric value={kcal} onChange={setKcal} error={error} />}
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
    if (!value) found.kg = tr('Enter 30 to 300 kg.', '30 és 300 kg közötti szám.')
    if (!date || date > today) found.date = tr('Choose today or earlier.', 'Válaszd a mai vagy egy korábbi napot.')
    setErrors(found)
    if (!value || found.date) return false
    await saveWeight({ date, kg: value })
    return true
  }

  return (
    <FormSheet title={tr('Log weight', 'Testsúly naplózása')} detail={tr('Once a week, in the morning, works well', 'Hetente egyszer, reggel a legjobb')} draft={[date, kg]} onSave={save} onClose={onClose}>
      <div className="form-grid">
        <TextField label={tr('Weight', 'Testsúly')} unit="kg" numeric value={kg} onChange={setKg} error={errors.kg} />
        <TextField label={tr('Date', 'Dátum')} date={{ max: today }} value={date} onChange={setDate} error={errors.date} />
      </div>
      {body.weights.length > 0 && (
        <ul className="entries">
          {body.weights.slice(-5).reverse().map((weight) => (
            <li key={weight.date}>
              <span>{longDate(weight.date, today)}</span>
              <span>{formatNumber(weight.kg)} kg</span>
              <button
                type="button" className="remove" aria-label={tr(`Remove ${weight.kg} kg on ${longDate(weight.date, today)}`, `${longDate(weight.date, today)}, ${formatNumber(weight.kg)} kg eltávolítása`)}
                onClick={() => removeWeight(weight.date).catch(() => showToast(REMOVE_FAILED))}
              >×</button>
            </li>
          ))}
        </ul>
      )}
    </FormSheet>
  )
}
