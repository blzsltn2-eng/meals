import { useId } from 'react'

interface Props<T> {
  label: string
  options: { value: T; label: string }[]
  /** Several values means several can be on. */
  value: T | T[] | null
  onChange: (value: T) => void
  error?: string
}

export function ChoiceField<T extends string | number>({ label, options, value, onChange, error }: Props<T>) {
  const id = useId()
  const isOn = (option: T) => (Array.isArray(value) ? value.includes(option) : value === option)
  return (
    <div className="text-field" role="group" aria-labelledby={id}>
      <span id={id} className="field-label">{label}</span>
      <div className="meal-choice">
        {options.map((option) => (
          <button
            key={option.value} type="button" className="btn soft" aria-pressed={isOn(option.value)}
            aria-invalid={error ? true : undefined} onClick={() => onChange(option.value)}
          >{option.label}</button>
        ))}
      </div>
      {error && <p className="field-error">{error}</p>}
    </div>
  )
}
