import { useEffect, useRef, useState } from 'react'
import type { Food } from '../db/db'
import { cleanBarcode, lookUpBarcode } from '../lib/barcode'
import { EMPTY_FOOD, type FoodDraft } from '../lib/forms'
import { Sheet } from './Sheet'
import { TextField } from './TextField'

/** Where a new food's barcode came from, so the form can explain itself. */
export interface Scanned {
  barcode: string
  /** False when Open Food Facts doesn't know the product. */
  found: boolean
}

interface Props {
  foods: Map<string, Food>
  /** The product is already in your foods. */
  onKnown: (id: string) => void
  /** A product to check and save. */
  onNew: (draft: FoodDraft, scanned: Scanned) => void
  onClose: () => void
}

/** Scan or type a barcode, then find the product: first in your own foods, then in Open Food Facts. */
export function ScanSheet({ foods, onKnown, onNew, onClose }: Props) {
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string>()
  const [barcode, setBarcode] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const open = useRef(true)
  useEffect(() => {
    open.current = true
    return () => { open.current = false }
  }, [])

  async function find(code: string) {
    setBarcode(code)
    setFailed(false)
    const known = [...foods.values()].find((food) => food.barcode === code)
    if (known) return onKnown(known.id)
    try {
      const draft = await lookUpBarcode(code)
      // Closed while we were waiting: don't open anything.
      if (open.current) onNew(draft ?? EMPTY_FOOD, { barcode: code, found: draft !== null })
    } catch {
      if (open.current) setFailed(true)
    }
  }

  function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = cleanBarcode(typed)
    if (code) void find(code)
    else setError('That number isn’t right. Check for a missing or wrong digit.')
  }

  return (
    <Sheet title="Scan barcode" done onClose={onClose}>
      {barcode === null ? (
        <>
          <Camera onRead={find} />
          <form className="form" noValidate onSubmit={submit}>
            <TextField label="Or type the number under the barcode" numeric value={typed} error={error} onChange={(value) => { setTyped(value); setError(undefined) }} />
            <button className="btn soft accent">Look it up</button>
          </form>
          <p className="small muted">New products are looked up in Open Food Facts, a free public database. Only the barcode is sent, nothing about you or your meals.</p>
        </>
      ) : failed ? (
        <>
          <p role="alert">Couldn’t reach Open Food Facts. Check your internet connection.</p>
          <button className="btn primary" onClick={() => find(barcode)}>Try again</button>
          <button className="btn soft accent" onClick={() => onNew(EMPTY_FOOD, { barcode, found: false })}>Fill it in myself</button>
          <button className="btn neutral" onClick={() => setBarcode(null)}>Scan another</button>
        </>
      ) : <p role="status">Looking up {barcode}…</p>}
    </Sheet>
  )
}

function Camera({ onRead }: { onRead: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [problem, setProblem] = useState<string>()
  const report = useRef(onRead)
  useEffect(() => { report.current = onRead })

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined

    async function start() {
      const element = video.current!
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      })
      if (stopped) return stop()
      element.srcObject = stream
      const [{ readBarcode }] = await Promise.all([import('./barcodeReader'), element.play()])

      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      let last: string | null = null
      let seen = 0

      async function look() {
        if (stopped) return
        if (element.videoWidth > 0) {
          canvas.width = element.videoWidth
          canvas.height = element.videoHeight
          context.drawImage(element, 0, 0)
          const code = await readBarcode(context.getImageData(0, 0, canvas.width, canvas.height))
          if (stopped) return
          // Three equal readings, so a blurry picture or a scratch can't easily pick the wrong product.
          if (code) {
            seen = code === last ? seen + 1 : 1
            last = code
          }
          if (code && seen === 3) {
            stop()
            navigator.vibrate?.(60)
            return report.current(code)
          }
        }
        timer = setTimeout(() => void look().catch(fail), 120)
      }
      await look()
    }

    function stop() {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
    function fail(reason: unknown) {
      if (stopped) return
      stop()
      const name = reason instanceof Error ? reason.name : ''
      setProblem(
        name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this app in your phone’s settings, or type the number below.'
        : name === 'NotFoundError' || !navigator.mediaDevices ? 'No camera found. Type the number below.'
        : 'The scanner didn’t start. The first scan needs internet. You can also type the number below.',
      )
    }

    start().catch(fail)
    return stop
  }, [])

  if (problem) return <p className="small over" role="alert">{problem}</p>
  return (
    <div className="camera">
      <video ref={video} playsInline muted aria-label="Camera picture" />
      <p>Hold the barcode inside the frame</p>
    </div>
  )
}
