import { useEffect, useId, useRef } from 'react'

interface Props {
  title: string
  detail?: string
  onClose: () => void
  children: React.ReactNode
}

/**
 * A panel that slides up from the bottom. The browser's own <dialog> keeps focus
 * inside, closes on Escape and blocks the page behind it.
 */
export function Sheet({ title, detail, onClose, children }: Props) {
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
      // Only a tap on the dark backdrop has the dialog itself as its target.
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="sheet-body">
        <header>
          <h2 id={titleId}>{title}</h2>
          {detail && <p className="muted">{detail}</p>}
        </header>
        {children}
      </div>
    </dialog>
  )
}
