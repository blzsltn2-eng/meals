import { useState } from 'react'
import type { Food, Recipe } from '../db/db'
import { addAiFoods, correctFoods } from '../db/kitchen'
import { isHousehold } from '../lib/defaults'
import { decimalText, formatNutrient } from '../lib/format'
import { EMPTY_FOOD, checkFood, checkHomemade, type FoodDraft, type FoodValues, type RecipeDraft } from '../lib/forms'
import { homemadePer100g, nutrientsAsText } from '../lib/homemade'
import { compareNames, tr } from '../lib/language'
import type { Nutrients } from '../lib/nutrition'
import { correctedDraft, foodChanges, recipeChanges, recipeToCorrect, type Change, type FoodChange } from '../lib/recipeCheck'
import { arrangeRecipes } from '../lib/recipeList'
import {
  aiFood, aiInstructions, caloriesLookOff, canAddFood, mergeIngredients, readRecipe, sameFood, sameNameKey, similarFoods, type RecipeText,
} from '../lib/recipeText'
import { confirmDiscard } from './Confirm'
import { FoodEditor } from './FoodEditor'
import { Sheet } from './Sheet'
import { showToast } from './Toast'
import { SAVE_FAILED } from './messages'

interface Props {
  foods: Map<string, Food>
  recipes: Recipe[]
  foodCategories: string[]
  onClose: () => void
  /** The normal form opens with these values, so everything can be checked before saving. */
  onRecipe: (draft: RecipeDraft, id?: string) => void
  onHomemade: (draft: FoodDraft) => void
}

const LEAVE_OUT = 'leave-out'
const ADD = 'add'

/** A corrected version of a recipe you have, with what it changes. */
interface Correction {
  recipe: Recipe
  draft: RecipeDraft
  changes: Change[]
  foods: FoodChange[]
}

/** Copy instructions to any AI chat, paste its reply, and say which foods it means. */
export function AiRecipeSheet({ foods, recipes, foodCategories, onClose, onRecipe, onHomemade }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [recipe, setRecipe] = useState<RecipeText>()
  /** For each ingredient the food's id, ADD, LEAVE_OUT, or null while we don't know. */
  const [chosen, setChosen] = useState<(string | null)[]>([])
  /** The ingredient whose food is being chosen. */
  const [changing, setChanging] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [addingFood, setAddingFood] = useState(false)
  const [correction, setCorrection] = useState<Correction>()
  /** Foods whose values should change too. */
  const [accepted, setAccepted] = useState<string[]>([])

  const list = [...foods.values()]

  async function close() {
    if (!text.trim() || (await confirmDiscard())) onClose()
  }

  async function copy() {
    const names = list.map((food) => food.name).sort(compareNames)
    try {
      await navigator.clipboard.writeText(aiInstructions(names))
      showToast(tr('Copied. Paste it into your AI chat.', 'Kimásolva. Illeszd be az AI-csevegésbe.'))
    } catch {
      showToast(tr("Couldn't copy. Try again.", 'Nem sikerült kimásolni. Próbáld újra.'))
    }
  }

  function check(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = readRecipe(text)
    if (!result.ok) {
      setError(result.message)
      return
    }
    setError(undefined)
    const known = result.value.ingredients.map((item) => sameFood(item.name, list)?.id ?? (canAddFood(item) ? ADD : null))
    if (known.some((id) => id === null || id === ADD)) {
      setRecipe(result.value)
      setChosen(known)
    } else void finish(result.value, known)
  }

  function choose(id: string) {
    setChosen((old) => old.map((before, index) => (index === changing ? id : before)))
    setChanging(null)
  }

  async function finish(value: RecipeText, choices: (string | null)[]) {
    if (saving) return
    // The same new name on two lines is one food.
    const added = new Map<string, FoodValues>()
    value.ingredients.forEach((item, index) => {
      const checked = checkFood(aiFood(item))
      if (choices[index] === ADD && checked.ok && !added.has(sameNameKey(item.name))) added.set(sameNameKey(item.name), checked.value)
    })
    setSaving(true)
    let newIds: string[]
    try {
      newIds = await addAiFoods([...added.values()])
    } catch {
      setSaving(false)
      showToast(SAVE_FAILED)
      return
    }
    if (added.size > 0) showToast(tr(`Added ${added.size} new ${added.size === 1 ? 'food' : 'foods'}.`, `${added.size} új étel hozzáadva.`))
    const idOf = new Map([...added.keys()].map((key, index) => [key, newIds[index]!]))
    const ids = choices.map((id, index) => (id === ADD ? idOf.get(sameNameKey(value.ingredients[index]!.name))! : id))
    const allFoods = new Map<string, { name: string; per100g: Nutrients }>([...foods, ...[...added.values()].map((food, index) => [newIds[index]!, food] as const)])

    const ingredients = mergeIngredients(
      value.ingredients.map(({ grams, flavourOnly }, index) => ({ foodId: ids[index]!, grams, flavourOnly }))
        .filter((item) => item.foodId !== LEAVE_OUT),
    )
    if (value.kind === 'recipe') {
      const draft: RecipeDraft = {
        name: value.name, category: value.category, portions: value.portions, suits: value.suits,
        ingredients: ingredients.map(({ foodId, grams }) => ({ foodId, grams })),
      }
      const old = recipeToCorrect(value, recipes)
      if (!old) {
        if (value.code) showToast(tr('The app doesn’t know this ID, so this becomes a new recipe.', 'Az alkalmazás nem ismeri ezt az azonosítót, ezért új recept lesz belőle.'))
        // Without an ID the form's usual start applies.
        return onRecipe(draft.suits.length > 0 ? draft : { ...draft, suits: ['lunch', 'dinner'] })
      }
      const corrected = correctedDraft(old, draft)
      setSaving(false)
      setAccepted([])
      setCorrection({
        recipe: old, draft: corrected, foods: foodChanges(value.ingredients, list),
        changes: recipeChanges(old, corrected, (id) => allFoods.get(id)?.name ?? tr('Deleted food', 'Törölt étel')),
      })
      return
    }
    const homemade = { grams: value.makes, ingredients }
    const checked = checkHomemade(homemade)
    const nutrients = checked.ok ? nutrientsAsText(homemadePer100g(checked.value, allFoods)) : {}
    onHomemade({ ...EMPTY_FOOD, name: value.name, homemade, ...nutrients })
  }

  async function applyCorrection({ recipe: old, draft, foods: changed }: Correction) {
    if (saving) return
    setSaving(true)
    try {
      await correctFoods(changed.filter(({ food }) => accepted.includes(food.id)))
      onRecipe(draft, old.id)
    } catch {
      setSaving(false)
      showToast(SAVE_FAILED)
    }
  }

  if (correction) {
    const { changes, foods: changed } = correction
    return (
      <Sheet title={tr('Correct this recipe', 'Recept javítása')} detail={correction.recipe.name} onClose={close}>
        {changes.length > 0 ? <ChangeList changes={changes} /> : (
          <p className="muted">{tr('Nothing changes in the recipe itself.', 'Magában a receptben nem változik semmi.')}</p>
        )}
        {changed.length > 0 && (
          <section>
            <h3 className="label">{tr('Other values per 100 g', 'Eltérő értékek 100 g-ban')}</h3>
            <p className="small muted">{tr(
              'Tick a food to use the AI’s values. This changes the food in all your recipes, but not what you already logged. Compare with the label first.',
              'Pipáld ki az ételt, ha az AI értékeit használnád. Ez minden receptedben megváltoztatja az ételt, a naplódat viszont nem. Előbb vesd össze a címkével.',
            )}</p>
            {changed.map(({ food, changes: values }) => (
              <div key={food.id}>
                <label className="flavour">
                  <input
                    type="checkbox" checked={accepted.includes(food.id)}
                    onChange={() => setAccepted((now) => (now.includes(food.id) ? now.filter((id) => id !== food.id) : [...now, food.id]))}
                  />
                  {food.name}
                </label>
                <ChangeList changes={values} />
              </div>
            ))}
          </section>
        )}
        <div className="actions">
          <button type="button" className="btn neutral" onClick={() => { setCorrection(undefined); setRecipe(undefined) }}>{tr('Back', 'Vissza')}</button>
          <button
            type="button" className="btn primary" disabled={saving || (changes.length === 0 && accepted.length === 0)}
            onClick={() => applyCorrection(correction)}
          >{tr('Continue', 'Tovább')}</button>
        </div>
      </Sheet>
    )
  }

  if (recipe && changing !== null) {
    const item = recipe.ingredients[changing]!
    const matches = search.trim() ? (arrangeRecipes(list, search, 'name')[0]?.items.slice(0, 5) ?? []) : similarFoods(item.name, list)
    return (
      <>
        <Sheet title={tr(`Which food is “${item.name}”?`, `Melyik étel ez: „${item.name}”?`)} detail={item.grams && tr(`${item.grams} g in ${recipe.name}`, `${decimalText(item.grams)} g ebben: ${recipe.name}`)} onClose={() => setChanging(null)}>
          <div className="form">
            <input
              className="search" type="search" placeholder={tr('Search your foods', 'Keresés az ételeid között')} aria-label={tr('Search your foods', 'Keresés az ételeid között')}
              value={search} onChange={(event) => setSearch(event.target.value)}
            />
            <div>
              {matches.map((food) => (
                <button key={food.id} type="button" className="match" onClick={() => choose(food.id)}>
                  {food.name}<span className="muted">{formatNutrient(food.per100g.kcal)} kcal / 100 g</span>
                </button>
              ))}
              {matches.length === 0 && <p className="muted">{search.trim() ? tr('No foods match.', 'Nincs ilyen étel.') : tr('Nothing similar in your foods.', 'Nincs hasonló az ételeid között.')}</p>}
            </div>
            {canAddFood(item)
              ? <button type="button" className="btn soft accent" onClick={() => choose(ADD)}>{tr('Add as a new food', 'Hozzáadás új ételként')}</button>
              : <button type="button" className="btn soft accent" onClick={() => setAddingFood(true)}>{tr(`+ New food “${item.name}”`, `+ Új étel: „${item.name}”`)}</button>}
            <div className="actions">
              <button type="button" className="btn neutral" onClick={() => setChanging(null)}>{tr('Back', 'Vissza')}</button>
              <button type="button" className="btn neutral" onClick={() => choose(LEAVE_OUT)}>{tr('Leave it out', 'Kihagyom')}</button>
            </div>
          </div>
        </Sheet>
        {addingFood && (
          <FoodEditor startDraft={aiFood(item)} foods={foods} categories={foodCategories} onClose={() => setAddingFood(false)} onSaved={choose} />
        )}
      </>
    )
  }

  if (recipe) {
    const open = chosen.filter((id) => id === null).length
    return (
      <Sheet title={tr('Not in your foods yet', 'Még nincs az ételeid között')} detail={recipe.name} onClose={close}>
        <p className="muted">{tr('New foods are added with the AI’s estimates per 100 g. Tap Change to use a food you already have.', 'Az új ételek az AI 100 grammra becsült értékeivel kerülnek be. A Csere gombbal választhatsz egy meglévő ételt.')}</p>
        <ul className="entries">
          {recipe.ingredients.map((item, index) => {
            const choice = chosen[index] ?? null
            if (choice !== null && choice === sameFood(item.name, list)?.id) return null // already known
            const { kcal, protein, carbs, fat, salt } = item.nutrients ?? {}
            return (
              <li key={index} className="is-planned">
                <span>
                  {item.name}
                  {choice === ADD && (
                    <>
                      <span className="muted">
                        {tr('New', 'Új')} · {kcal} kcal · {decimalText(protein || '?')} g {tr('protein', 'fehérje')} · {decimalText(carbs || '?')} g {tr('carbs', 'szénhidrát')} · {decimalText(fat || '?')} g {tr('fat', 'zsír')} · {decimalText(salt || '?')} g {tr('salt', 'só')}
                      </span>
                      {isHousehold(item.name) && <span className="muted">{tr('Always at home, so not on your shopping list', 'Mindig van otthon, ezért nem kerül a bevásárlólistára')}</span>}
                      {caloriesLookOff(item) && <span className="small over">{tr('These calories don’t fit the other values. Please check them.', 'A kalória nem illik a többi értékhez. Ellenőrizd.')}</span>}
                    </>
                  )}
                  {choice === LEAVE_OUT && <span className="muted">{tr('Left out', 'Kihagyva')}</span>}
                  {choice === null && <span className="small over">{item.nutrients ? tr('The values can’t be right.', 'Az értékek nem lehetnek jók.') : tr('No values from the AI.', 'Az AI nem adott értékeket.')} {tr('Please choose.', 'Válassz ételt.')}</span>}
                  {choice && choice !== ADD && choice !== LEAVE_OUT && <span className="muted">{tr('Uses your', 'Ezt használja:')} {foods.get(choice)?.name ?? tr('new food', 'új étel')}</span>}
                </span>
                <button
                  type="button" className="btn soft accent" aria-label={`${choice === null ? tr('Choose', 'Választás') : tr('Change', 'Csere')}: ${item.name}`}
                  onClick={() => { setSearch(''); setChanging(index) }}
                >{choice === null ? tr('Choose', 'Választás') : tr('Change', 'Csere')}</button>
              </li>
            )
          })}
        </ul>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={() => setRecipe(undefined)}>{tr('Back', 'Vissza')}</button>
          <button type="button" className="btn primary" disabled={open > 0 || saving} onClick={() => finish(recipe, chosen)}>
            {chosen.includes(ADD) ? tr('Add and continue', 'Hozzáadás és tovább') : tr('Continue', 'Tovább')}
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title={tr('Recipe from an AI', 'Recept AI-tól')} detail={tr('Works with any AI chat', 'Bármelyik AI-csevegéssel működik')} onClose={close}>
      <form className="form" noValidate onSubmit={check}>
        <div className="text-field">
          <p className="field-label">{tr('1. Copy this into the chat and say what you’d like to eat', '1. Másold be ezt a csevegésbe, és írd meg, mit ennél')}</p>
          <button type="button" className="btn soft accent" onClick={copy}>{tr('Copy AI instructions', 'AI-utasítások másolása')}</button>
          <p className="small muted">{tr('Includes the names of your foods, but nothing you logged and nothing about you.', 'Az ételeid nevét tartalmazza, de a naplódat és a személyes adataidat nem.')}</p>
        </div>
        <div className="text-field">
          <label htmlFor="ai-reply">{tr('2. Paste the AI’s whole reply here', '2. Illeszd be ide az AI teljes válaszát')}</label>
          <span className="input-box">
            <textarea
              id="ai-reply" rows={7} value={text} placeholder={tr('Recipe: …\nPortions: …\nIngredients:\n- …', 'Recept: …\nAdagok: …\nHozzávalók:\n- …')} aria-invalid={Boolean(error)}
              aria-describedby={error ? 'ai-reply-error' : undefined} onChange={(event) => setText(event.target.value)}
            />
          </span>
          {error && <p id="ai-reply-error" className="field-error" role="alert">{error}</p>}
        </div>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>{tr('Cancel', 'Mégse')}</button>
          <button className="btn primary" disabled={!text.trim()}>{tr('Check recipe', 'Recept ellenőrzése')}</button>
        </div>
      </form>
    </Sheet>
  )
}

function ChangeList({ changes }: { changes: Change[] }) {
  return (
    <dl className="nutrients">
      {changes.map(({ label, before, after }, index) => (
        <div key={index}>
          <dt>{label}</dt>
          <dd><span className="muted">{before} → </span>{after}</dd>
        </div>
      ))}
    </dl>
  )
}
