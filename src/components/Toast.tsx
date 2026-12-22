import { useEffect, useRef, useState } from 'react'

const EVENT = 'app-toast'

export function showToast(text: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: text }))
}

export function Toast() {
  const ref = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')

  useEffect(() => {
    let timer: number | undefined
    function show(event: Event) {
      setText((event as CustomEvent<string>).detail)
      // A popover shows above an open sheet; hiding it first moves it back to the top.
      ref.current?.hidePopover()
      ref.current?.showPopover()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => ref.current?.hidePopover(), 3000)
    }
    window.addEventListener(EVENT, show)
    return () => {
      window.removeEventListener(EVENT, show)
      window.clearTimeout(timer)
    }
  }, [])

  return <div ref={ref} popover="manual" role="status" className="toast">{text}</div>
}
