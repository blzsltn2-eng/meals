import { NumberField } from '../components/NumberField'
import { saveSettings, useSettings } from '../db/settings'

const meals = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
]

export function TodayPage() {
  const settings = useSettings()
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

  return (
    <>
      <header>
        <h1>Today</h1>
        <p className="muted">{date}</p>
      </header>

      <section className="card">
        <h2>Daily limits</h2>
        {settings && (
          <>
            <NumberField
              label="Calories" unit="kcal" min={1200} max={6000} wholeNumber
              value={settings.dailyKcal}
              onSave={(dailyKcal) => saveSettings({ dailyKcal })}
            />
            <NumberField
              label="Salt" unit="g" min={0.5} max={20}
              value={settings.saltLimitG}
              onSave={(saltLimitG) => saveSettings({ saltLimitG })}
            />
          </>
        )}
      </section>

      <section className="card">
        <h2>Meals</h2>
        <ul className="meals">
          {meals.map((meal) => (
            <li key={meal.id} style={{ '--meal': `var(--${meal.id})` } as React.CSSProperties}>
              {meal.label}
              <span className="muted">Nothing logged</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
