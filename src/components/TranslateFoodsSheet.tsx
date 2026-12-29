import { useEffect, useState } from 'react'
import type { Food } from '../db/db'
import { renameFoods, untranslatedFoods } from '../db/translate'
import { namesToTranslate, readNames, type NewName } from '../lib/foodNames'
import { tr } from '../lib/language'
import { confirmDiscard } from './Confirm'
import { SAVE_FAILED } from './messages'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

/** An AI chat translates the names of all foods that didn't come with the app. */
export function TranslateFoodsSheet({ foods, onClose }: { foods: Food[]; onClose: () => void }) {
  /** Undefined for a moment while loading. */
  const [list, setList] = useState<Food[]>()
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [names, setNames] = useState<NewName[]>()
  const [accepted, setAccepted] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let open = true
    untranslatedFoods(foods).then((found) => { if (open) setList(found) }, () => { if (open) setList(foods) })
    return () => { open = false }
  }, [foods])

  async function close() {
    if (!text.trim() || (await confirmDiscard())) onClose()
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(namesToTranslate(list ?? []))
      showToast(tr('Copied. Paste it into your AI chat.', 'Kimásolva. Illeszd be az AI-csevegésbe.'))
    } catch {
      showToast(tr("Couldn't copy. Try again.", 'Nem sikerült kimásolni. Próbáld újra.'))
    }
  }

  function check(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = readNames(text, list ?? [], foods)
    if (found.length === 0) {
      setError(tr('No new names found. The text needs lines like “Kurkuma = Turmeric”.', 'Nem találtam új nevet. Ilyen sorok kellenek: „Turmeric = Kurkuma”.'))
      return
    }
    setError(undefined)
    setNames(found)
    setAccepted(found.filter((name) => !name.taken).map((name) => name.id))
  }

  async function save() {
    if (saving || !names) return
    setSaving(true)
    try {
      const count = await renameFoods(names.filter((name) => accepted.includes(name.id)))
      showToast(tr(`Renamed ${count} ${count === 1 ? 'food' : 'foods'}.`, `${count} étel átnevezve.`))
      onClose()
    } catch {
      setSaving(false)
      showToast(SAVE_FAILED)
    }
  }

  if (names) {
    return (
      <Sheet title={tr('New names', 'Új nevek')} detail={tr(`${accepted.length} of ${names.length} chosen`, `${names.length} névből ${accepted.length} kiválasztva`)} onClose={close}>
        <p className="muted">{tr(
          'Untick a name to keep the old one. Your recipes, plan and log get the new names; amounts and calories stay the same.',
          'Vedd ki a pipát, ha a régi nevet tartanád meg. A receptjeidben, a tervben és a naplóban is az új név lesz; a mennyiségek és a kalóriák nem változnak.',
        )}</p>
        <div className="new-names">
          {names.map(({ id, before, after, taken }) => (
            <label key={id} className="flavour">
              <input
                type="checkbox" checked={accepted.includes(id)}
                onChange={() => setAccepted((now) => (now.includes(id) ? now.filter((other) => other !== id) : [...now, id]))}
              />
              <span>
                <strong>{after}</strong>
                <span className="muted">{before}</span>
                {taken && <span className="small over">{tr('You already have a food with this name.', 'Már van ilyen nevű ételed.')}</span>}
              </span>
            </label>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={() => setNames(undefined)}>{tr('Back', 'Vissza')}</button>
          <button type="button" className="btn primary" disabled={saving || accepted.length === 0} onClick={save}>{tr('Rename', 'Átnevezés')}</button>
        </div>
      </Sheet>
    )
  }

  const title = tr('Translate food names', 'Ételnevek fordítása')
  if (!list) return <Sheet title={title} onClose={close}><p /></Sheet>
  if (list.length === 0) {
    return (
      <Sheet title={title} onClose={close}>
        <p>{tr('All your foods came with the app, and those are already in English.', 'Minden ételed az alkalmazással érkezett, és azok már magyarul vannak.')}</p>
        <button type="button" className="btn neutral" onClick={close}>{tr('Close', 'Bezárás')}</button>
      </Sheet>
    )
  }

  return (
    <Sheet title={title} detail={tr('Works with any AI chat', 'Bármelyik AI-csevegéssel működik')} onClose={close}>
      <form className="form" noValidate onSubmit={check}>
        <div className="text-field">
          <p className="field-label">{tr('1. Copy the names into the chat', '1. Másold be a neveket a csevegésbe')}</p>
          <button type="button" className="btn soft accent" onClick={copy}>{tr(`Copy ${list.length} ${list.length === 1 ? 'name' : 'names'}`, `${list.length} név másolása`)}</button>
          <p className="small muted">{tr(
            'Only foods that you, an AI or a barcode added. Names that are already in English stay as they are.',
            'Csak azok az ételek, amelyeket te, egy AI vagy egy vonalkód adott hozzá. A már magyar nevek maradnak.',
          )}</p>
        </div>
        <div className="text-field">
          <label htmlFor="new-names">{tr('2. Paste the AI’s whole reply here', '2. Illeszd be ide az AI teljes válaszát')}</label>
          <span className="input-box">
            <textarea
              id="new-names" rows={7} value={text} placeholder={tr('Kurkuma = Turmeric', 'Turmeric = Kurkuma')} aria-invalid={Boolean(error)}
              aria-describedby={error ? 'new-names-error' : undefined} onChange={(event) => setText(event.target.value)}
            />
          </span>
          {error && <p id="new-names-error" className="field-error" role="alert">{error}</p>}
        </div>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>{tr('Cancel', 'Mégse')}</button>
          <button className="btn primary" disabled={!text.trim()}>{tr('Check names', 'Nevek ellenőrzése')}</button>
        </div>
      </form>
    </Sheet>
  )
}
