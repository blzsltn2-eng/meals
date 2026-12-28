import { useId } from 'react'
import { decimalText } from '../lib/format'

interface Props {
  /** Avoid plain "Name": phones then offer your contact details, even with autocomplete off. */
  label: string
  value: string
  onChange: (value: string) => void
  error?: string
  unit?: string
  placeholder?: string
  /** Opens the number pad on phones. */
  numeric?: boolean
  /** Shows the phone's date picker; the value is 'YYYY-MM-DD'. */
  date?: { max?: string }
  /** Earlier values to choose from; anything else can still be typed. */
  suggestions?: string[]
}

export function TextField({ label, value, onChange, error, unit, placeholder, numeric, date, suggestions }: Props) {
  const id = useId()
  return (
    <div className="text-field">
      <label htmlFor={id}>{label}</label>
      <span className="input-box">
        <input
          id={id}
          type={date ? 'date' : 'text'}
          max={date?.max}
          inputMode={numeric ? 'decimal' : 'text'}
          autoComplete="off"
          list={suggestions && `${id}-list`}
          placeholder={placeholder}
          value={numeric ? decimalText(value) : value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        {unit}
      </span>
      {suggestions && <datalist id={`${id}-list`}>{suggestions.map((text) => <option key={text} value={text} />)}</datalist>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  )
}
