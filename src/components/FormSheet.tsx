import { useState } from 'react'
import { confirmDelete, confirmDiscard } from './Confirm'
import { focusFirstError } from './focusFirstError'
import { Sheet } from './Sheet'
import { showToast } from './Toast'
import { DELETE_FAILED, SAVE_FAILED } from './messages'
import { tr } from '../lib/language'

interface Props {
  title: string
  detail?: string
  saveLabel?: string
  /** What was typed; compared with the start to ask before throwing it away. */
  draft: unknown
  /** Returns false when a field needs attention. */
  onSave: () => Promise<boolean>
  onClose: () => void
  remove?: { name: string; label: string; action: () => Promise<unknown> }
  children: React.ReactNode
}

/** A sheet with a form: saving, errors, "close without saving?" and deleting work the same everywhere. */
export function FormSheet({ title, detail, saveLabel = tr('Save', 'Mentés'), draft, onSave, onClose, remove, children }: Props) {
  const [start] = useState(() => JSON.stringify(draft))
  const [saving, setSaving] = useState(false)

  async function close() {
    if (JSON.stringify(draft) === start || (await confirmDiscard())) onClose()
  }

  async function run(task: () => Promise<unknown>, problem: string) {
    if (saving) return
    setSaving(true)
    try {
      if ((await task()) !== false) onClose()
    } catch {
      showToast(problem)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet title={title} detail={detail} onClose={close}>
      <form
        className="form" noValidate
        onSubmit={(event) => {
          event.preventDefault()
          const form = event.currentTarget
          void run(async () => {
            const saved = await onSave()
            if (!saved) focusFirstError(form)
            return saved
          }, SAVE_FAILED)
        }}
      >
        {children}
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>{tr('Cancel', 'Mégse')}</button>
          <button className="btn primary" disabled={saving}>{saveLabel}</button>
        </div>
        {remove && (
          <button
            type="button" className="btn danger"
            onClick={async () => {
              if (await confirmDelete(remove.name)) void run(async () => { await remove.action() }, DELETE_FAILED)
            }}
          >{remove.label}</button>
        )}
      </form>
    </Sheet>
  )
}
