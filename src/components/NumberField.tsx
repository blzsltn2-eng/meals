import { useId, useState } from 'react'
import { formatNumber } from '../lib/format'
import { tr } from '../lib/language'
import { parseDecimal } from '../lib/numbers'
import { SAVE_FAILED } from './messages'

interface Props {
  label: string
  hint: string
  unit: string
  value: number
  min: number
  max: number
  wholeNumber?: boolean
  onSave: (value: number) => Promise<void>
}

/** A number that saves when you leave the field or press Enter. */
export function NumberField({ label, hint, unit, value, min, max, wholeNumber, onSave }: Props) {
  const id = useId()
  // While typing we keep the raw text; null means "show the saved value".
  const [draft, setDraft] = useState<string | null>(null)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  async function commit() {
    if (draft === null) return
    const parsed = parseDecimal(draft)
    if (parsed === null || parsed < min || parsed > max || (wholeNumber && !Number.isInteger(parsed))) {
      setMessage({ text: tr(
        `Enter ${wholeNumber ? 'a whole number' : 'a number'} from ${min} to ${max}.`,
        `Adj meg egy ${wholeNumber ? 'egész ' : ''}számot ${formatNumber(min)} és ${max} között.`,
      ), isError: true })
      return
    }
    try {
      if (parsed !== value) {
        await onSave(parsed)
        setMessage({ text: tr('Saved', 'Mentve'), isError: false })
      } else {
        setMessage(null)
      }
      setDraft(null)
    } catch {
      setMessage({ text: SAVE_FAILED, isError: true })
    }
  }

  return (
    <div className="card field">
      <label htmlFor={id}>
        <span className="row-title">{label}</span>
        <span className="small muted">{hint}</span>
      </label>
      <span className="field-input">
        <input
          id={id}
          // type="text" accepts a decimal comma everywhere; inputMode still opens the number pad.
          type="text"
          inputMode={wholeNumber ? 'numeric' : 'decimal'}
          autoComplete="off"
          value={draft ?? formatNumber(value)}
          aria-invalid={message?.isError ?? false}
          aria-describedby={`${id}-message`}
          onChange={(event) => {
            setDraft(event.target.value)
            setMessage(null)
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
          }}
        />
        {unit}
      </span>
      <p id={`${id}-message`} role="status" className={message?.isError ? 'field-error' : 'field-saved'}>
        {message?.text}
      </p>
    </div>
  )
}
