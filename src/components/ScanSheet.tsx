import { useEffect, useRef, useState } from 'react'
import type { Food } from '../db/db'
import { cleanBarcode, lookUpBarcode } from '../lib/barcode'
import { EMPTY_FOOD, type FoodDraft } from '../lib/forms'
import { tr } from '../lib/language'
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
    else setError(tr('That number isn’t right. Check for a missing or wrong digit.', 'Ez a szám nem jó. Nézd meg, nem hiányzik vagy hibás-e egy számjegy.'))
  }

  return (
    <Sheet title={tr('Scan barcode', 'Vonalkód beolvasása')} done onClose={onClose}>
      {barcode === null ? (
        <>
          <Camera onRead={find} />
          <form className="form" noValidate onSubmit={submit}>
            <TextField label={tr('Or type the number under the barcode', 'Vagy írd be a vonalkód alatti számot')} numeric value={typed} error={error} onChange={(value) => { setTyped(value); setError(undefined) }} />
            <button className="btn soft accent">{tr('Look it up', 'Keresés')}</button>
          </form>
          <p className="small muted">{tr('New products are looked up in Open Food Facts, a free public database. Only the barcode is sent, nothing about you or your meals.', 'Az új termékeket az Open Food Facts ingyenes, nyilvános adatbázisban keressük meg. Csak a vonalkódot küldjük el, rólad vagy az étkezéseidről semmit.')}</p>
        </>
      ) : failed ? (
        <>
          <p role="alert">{tr('Couldn’t reach Open Food Facts. Check your internet connection.', 'Az Open Food Facts nem érhető el. Ellenőrizd az internetkapcsolatot.')}</p>
          <button className="btn primary" onClick={() => find(barcode)}>{tr('Try again', 'Újra')}</button>
          <button className="btn soft accent" onClick={() => onNew(EMPTY_FOOD, { barcode, found: false })}>{tr('Fill it in myself', 'Kitöltöm én')}</button>
          <button className="btn neutral" onClick={() => setBarcode(null)}>{tr('Scan another', 'Másik beolvasása')}</button>
        </>
      ) : <p role="status">{tr(`Looking up ${barcode}…`, `Keresés: ${barcode}…`)}</p>}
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
        name === 'NotAllowedError' ? tr('The camera is blocked. Allow it for this app in your phone’s settings, or type the number below.', 'A kamera le van tiltva. Engedélyezd a telefon beállításaiban, vagy írd be alább a számot.')
        : name === 'NotFoundError' || !navigator.mediaDevices ? tr('No camera found. Type the number below.', 'Nincs kamera. Írd be alább a számot.')
        : tr('The scanner didn’t start. The first scan needs internet. You can also type the number below.', 'A beolvasó nem indult el. Az első beolvasáshoz internet kell. A számot be is írhatod alább.'),
      )
    }

    start().catch(fail)
    return stop
  }, [])

  if (problem) return <p className="small over" role="alert">{problem}</p>
  return (
    <div className="camera">
      <video ref={video} playsInline muted aria-label={tr('Camera picture', 'Kamerakép')} />
      <p>{tr('Hold the barcode inside the frame', 'Tartsd a vonalkódot a kereten belül')}</p>
    </div>
  )
}
