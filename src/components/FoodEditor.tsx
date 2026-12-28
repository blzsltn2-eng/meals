import { useState } from 'react'
import type { Food } from '../db/db'
import { deleteFood, saveFood } from '../db/kitchen'
import { checkFood, checkHomemade, type FoodDraft, type HomemadeDraft } from '../lib/forms'
import { contains, homemadePer100g, nutrientsAsText } from '../lib/homemade'
import { tr } from '../lib/language'
import { ChoiceField } from './ChoiceField'
import { confirmDelete, confirmDiscard } from './Confirm'
import { focusFirstError } from './focusFirstError'
import { IngredientFields } from './IngredientFields'
import type { Scanned } from './ScanSheet'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'
import { DELETE_FAILED, SAVE_FAILED } from './messages'

interface Props {
  /** Leave out to make a new food. */
  food?: Food
  startName?: string
  /** A new food that is already filled in, for example by an AI. */
  startDraft?: FoodDraft
  /** Set when the new food comes from a barcode. */
  scanned?: Scanned
  foods: Map<string, Food>
  categories: string[]
  onClose: () => void
  onSaved?: (id: string) => void
}

const text = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value))

export function FoodEditor({ food, startName = '', startDraft, scanned, foods, categories, onClose, onSaved }: Props) {
  const [start] = useState<FoodDraft>(() => ({
    name: food?.name ?? startName,
    category: food?.category ?? '',
    kcal: text(food?.per100g.kcal),
    protein: text(food?.per100g.protein),
    carbs: text(food?.per100g.carbs),
    fat: text(food?.per100g.fat),
    salt: text(food?.per100g.salt),
    portionGrams: text(food?.portionGrams),
    homemade: food?.homemade
      ? { grams: text(food.homemade.grams), ingredients: food.homemade.ingredients.map((item) => ({ ...item, grams: text(item.grams) })) }
      : null,
    atHome: food?.atHome ?? false,
  }))
  const [draft, setDraft] = useState(startDraft ?? start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  /** Remembered, so switching to tr('I buy it', 'Megveszem') and back loses nothing. */
  const [lastHomemade, setLastHomemade] = useState<HomemadeDraft>({ grams: '1000', ingredients: [] })
  /** Name typed so far for a new ingredient; null while that form is closed. */
  const [newFood, setNewFood] = useState<string | null>(null)

  const field = (key: Exclude<keyof FoodDraft, 'homemade' | 'atHome'>) => ({
    value: draft[key],
    error: errors[key],
    onChange: (value: string) => setDraft((old) => ({ ...old, [key]: value })),
  })

  const { homemade } = draft
  const setHomemade = (value: HomemadeDraft | null) => setDraft((old) => ({ ...old, homemade: value }))

  function chooseSource(source: 'bought' | 'homemade') {
    if ((source === 'homemade') === (homemade !== null)) return
    if (homemade) setLastHomemade(homemade)
    setHomemade(source === 'homemade' ? lastHomemade : null)
  }

  function workOut() {
    const result = homemade && checkHomemade(homemade)
    if (!result) return
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    const values = nutrientsAsText(homemadePer100g(result.value, foods))
    setErrors({})
    setDraft((old) => ({ ...old, ...values }))
  }

  async function close() {
    const changed = JSON.stringify(draft) !== JSON.stringify(start)
    if (!changed || (await confirmDiscard())) onClose()
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const result = checkFood(draft)
    if (!result.ok) {
      setErrors(result.errors)
      focusFirstError(form)
      return
    }
    setSaving(true)
    try {
      const id = await saveFood(result.value, food?.id, scanned)
      onSaved?.(id)
      onClose()
    } catch {
      setSaving(false)
      showToast(SAVE_FAILED)
    }
  }

  async function remove() {
    if (!food || !(await confirmDelete(food.name))) return
    try {
      const usedIn = await deleteFood(food.id)
      if (usedIn.length > 0) showToast(`${tr('Remove it from these first:', 'Előbb vedd ki ezekből:')} ${usedIn.join(', ')}.`)
      else onClose()
    } catch {
      showToast(DELETE_FAILED)
    }
  }

  return (
    <>
    <Sheet title={food ? tr('Edit food', 'Étel szerkesztése') : tr('New food', 'Új étel')} onClose={close}>
      <form className="form" noValidate onSubmit={save}>
        {scanned && (
          <p className="small over">
            {scanned.found
              ? tr('From Open Food Facts. Volunteers fill it in and recipes change, so the numbers can be off. If the label says something else, the label is right. Empty means unknown.', 'Az Open Food Facts adatai. Önkéntesek töltik ki, és a termékek is változnak, ezért a számok pontatlanok lehetnek. Ha a címkén más áll, a címke a helyes. Az üres mező azt jelenti: ismeretlen.')
              : tr('No details found for this barcode. Copy the values from the label; next time you scan it, the app will know it.', 'Ehhez a vonalkódhoz nincs adat. Másold be az értékeket a címkéről; legközelebb az alkalmazás már felismeri.')}
            {' '}{tr('Barcode:', 'Vonalkód:')} {scanned.barcode}.
          </p>
        )}
        <TextField label={tr('Food', 'Étel')} {...field('name')} />
        <TextField label={tr('Category', 'Kategória')} placeholder={tr('Optional', 'Nem kötelező')} suggestions={categories} {...field('category')} />
        <ChoiceField
          label={tr('Where it comes from', 'Honnan van')} value={homemade ? 'homemade' : 'bought'} onChange={chooseSource}
          options={[{ value: 'bought', label: tr('I buy it', 'Megveszem') }, { value: 'homemade', label: tr('I make it', 'Én készítem') }]}
        />
        <label className="flavour">
          <input
            type="checkbox" checked={draft.atHome}
            onChange={(event) => { const atHome = event.target.checked; setDraft((old) => ({ ...old, atHome })) }}
          />
          {tr('Always at home, keep off the shopping list', 'Mindig van otthon, ne kerüljön a bevásárlólistára')}
        </label>
        {food?.source === 'ai' && <p className="small over">{tr('These values were estimated by an AI. Compare them with the label if you can; saving marks them as checked.', 'Ezeket az értékeket egy AI becsülte. Ha tudod, vesd össze a címkével; mentés után ellenőrzöttnek számítanak.')}</p>}
        {homemade && (
          <>
            <TextField
              label={tr('One batch makes (1 ml is about 1 g)', 'Ennyi lesz belőle (1 ml kb. 1 g)')} unit="g" numeric value={homemade.grams} error={errors.makes}
              onChange={(grams) => setHomemade({ ...homemade, grams })}
            />
            <IngredientFields
              ingredients={homemade.ingredients} foods={foods} errors={errors} withFlavourOnly
              choices={[...foods.values()].filter((other) => !food || !contains(other.id, food.id, foods))}
              onChange={(ingredients) => setHomemade({ ...homemade, ingredients })} onNewFood={setNewFood}
            />
            <p className="small muted">{tr('Your shopping list shows these ingredients instead of this food.', 'A bevásárlólistán ezek a hozzávalók szerepelnek majd az étel helyett.')}</p>
          </>
        )}
        <p className="label">{homemade ? tr('Values per 100 g, finished', 'Értékek 100 g kész ételben') : tr('Values per 100 g, from the label', 'Értékek 100 g-ban, a címkéről')}</p>
        {homemade && (
          <>
            <button type="button" className="btn soft accent" onClick={workOut}>{tr('Work out from ingredients', 'Kiszámítás a hozzávalókból')}</button>
            <p className="small muted">{tr('“Flavour only” counts as 0. A little fat and protein does stay behind, so change the numbers if you know better.', 'A „csak ízesít” 0-nak számít. Egy kevés zsír és fehérje valójában benne marad, ezért ha jobban tudod, írd át a számokat.')}</p>
          </>
        )}
        <div className="form-grid">
          <TextField label={tr('Calories', 'Kalória')} unit="kcal" numeric {...field('kcal')} />
          <TextField label={tr('Protein', 'Fehérje')} unit="g" numeric placeholder={tr('Unknown', 'Ismeretlen')} {...field('protein')} />
          <TextField label={tr('Carbs', 'Szénhidrát')} unit="g" numeric placeholder={tr('Unknown', 'Ismeretlen')} {...field('carbs')} />
          <TextField label={tr('Fat', 'Zsír')} unit="g" numeric placeholder={tr('Unknown', 'Ismeretlen')} {...field('fat')} />
          <TextField label={tr('Salt', 'Só')} unit="g" numeric placeholder={tr('Unknown', 'Ismeretlen')} {...field('salt')} />
          <TextField label={tr('Usual portion', 'Szokásos adag')} unit="g" numeric placeholder={tr('Optional', 'Nem kötelező')} {...field('portionGrams')} />
        </div>
        {!homemade && <p className="small muted">{tr('Type 0 only if the label says 0. If the label shows sodium, multiply it by 2.5 to get salt.', 'Csak akkor írj 0-t, ha a címkén is 0 áll. Ha nátrium szerepel rajta, szorozd meg 2,5-tel, az a só.')}</p>}
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>{tr('Cancel', 'Mégse')}</button>
          <button className="btn primary" disabled={saving}>{tr('Save food', 'Étel mentése')}</button>
        </div>
        {food && <button type="button" className="btn danger" onClick={remove}>{tr('Delete food', 'Étel törlése')}</button>}
      </form>
    </Sheet>

    {/* Outside the form above, because HTML forms can't be nested. */}
    {newFood !== null && (
      <FoodEditor
        startName={newFood} foods={foods} categories={categories} onClose={() => setNewFood(null)}
        onSaved={(id) => setDraft((old) => old.homemade
          ? { ...old, homemade: { ...old.homemade, ingredients: [...old.homemade.ingredients, { foodId: id, grams: '100' }] } }
          : old)}
      />
    )}
    </>
  )
}
