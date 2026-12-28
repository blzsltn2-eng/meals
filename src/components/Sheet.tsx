import { useEffect, useId, useRef } from 'react'
import { tr } from '../lib/language'

interface Props {
  title: string
  detail?: string
  /** Puts a Done button beside the title, for panels you use several times in a row. */
  done?: boolean
  /** Asked to close. The parent decides; if it keeps the sheet, it stays open. */
  onClose: () => void
  children: React.ReactNode
}

/**
 * A panel that slides up from the bottom. The browser's own <dialog> keeps focus
 * inside, closes on Escape or Android's Back, and blocks the page behind it.
 */
export function Sheet({ title, detail, done, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        // Browsers may close a dialog by force after repeated Escape or Back.
        if (ref.current?.open) return
        onClose()
        setTimeout(() => {
          if (ref.current && !ref.current.open) ref.current.showModal()
        })
      }}
      // Only a tap on the dark backdrop has the dialog itself as its target.
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="sheet-body">
        <header>
          <div className="split">
            <h2 id={titleId}>{title}</h2>
            {done && <button className="text-button" onClick={onClose}>{tr('Done', 'Kész')}</button>}
          </div>
          {detail && <p className="muted">{detail}</p>}
        </header>
        {children}
      </div>
    </dialog>
  )
}
