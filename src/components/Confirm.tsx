import { useEffect, useState } from 'react'
import { Sheet } from './Sheet'
import { tr } from '../lib/language'

interface Question {
  title: string
  detail?: string
  yes: string
  no: string
  /** True when "yes" loses nothing, so the button isn't red. */
  safe?: boolean
  answer: (yes: boolean) => void
}

let show: ((question: Question) => void) | null = null

/**
 * Asks a yes-or-no question and waits for the answer. We don't use the browser's
 * window.confirm(): some places, such as in-app browsers, never show it and
 * silently answer "no".
 */
export function askConfirm(question: Omit<Question, 'answer'>): Promise<boolean> {
  return new Promise((resolve) => {
    if (show) show({ ...question, answer: resolve })
    else resolve(false)
  })
}

export const confirmDiscard = () =>
  askConfirm({ title: tr('Close without saving?', 'Bezárod mentés nélkül?'), detail: tr("What you typed won't be kept.", 'Amit beírtál, elveszik.'), yes: tr('Discard', 'Elvetés'), no: tr('Keep editing', 'Folytatom') })

export const confirmDelete = (name: string) =>
  askConfirm({ title: tr(`Delete ${name}?`, `Törlöd ezt: ${name}?`), detail: tr("This can't be undone.", 'Ezt nem lehet visszavonni.'), yes: tr('Delete', 'Törlés'), no: tr('Keep it', 'Megtartom') })

/** Placed once, in App. */
export function ConfirmHost() {
  const [question, setQuestion] = useState<Question | null>(null)

  useEffect(() => {
    show = setQuestion
    return () => {
      show = null
    }
  }, [])

  if (!question) return null
  const reply = (yes: boolean) => {
    setQuestion(null)
    question.answer(yes)
  }
  return (
    <Sheet title={question.title} detail={question.detail} onClose={() => reply(false)}>
      <div className="actions even">
        <button className="btn neutral" onClick={() => reply(false)}>{question.no}</button>
        <button className={question.safe ? 'btn primary' : 'btn danger-fill'} onClick={() => reply(true)}>{question.yes}</button>
      </div>
    </Sheet>
  )
}
