import { useState } from 'react'
import type { Food } from '../db/db'
import { addAiFoods } from '../db/kitchen'
import { isHousehold } from '../lib/defaults'
import { EMPTY_FOOD, checkFood, checkHomemade, type FoodDraft, type FoodValues, type RecipeDraft } from '../lib/forms'
import { homemadePer100g, nutrientsAsText } from '../lib/homemade'
import type { Nutrients } from '../lib/nutrition'
import { arrangeRecipes } from '../lib/recipeList'
import {
  aiFood, aiInstructions, caloriesLookOff, canAddFood, mergeIngredients, readRecipe, sameFood, sameNameKey, similarFoods, type RecipeText,
} from '../lib/recipeText'
import { confirmDiscard } from './Confirm'
import { FoodEditor } from './FoodEditor'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

interface Props {
  foods: Map<string, Food>
  foodCategories: string[]
  onClose: () => void
  /** The normal form opens with these values, so everything can be checked before saving. */
  onRecipe: (draft: RecipeDraft) => void
  onHomemade: (draft: FoodDraft) => void
}

const LEAVE_OUT = 'leave-out'
const ADD = 'add'

/** Copy instructions to any AI chat, paste its reply, and say which foods it means. */
export function AiRecipeSheet({ foods, foodCategories, onClose, onRecipe, onHomemade }: Props) {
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

  const list = [...foods.values()]

  async function close() {
    if (!text.trim() || (await confirmDiscard())) onClose()
  }

  async function copy() {
    const names = list.map((food) => food.name).sort((a, b) => a.localeCompare(b))
    try {
      await navigator.clipboard.writeText(aiInstructions(names))
      showToast('Copied. Paste it into your AI chat.')
    } catch {
      showToast("Couldn't copy. Try again.")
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
      showToast("Couldn't save on this device. Try again.")
      return
    }
    if (added.size > 0) showToast(`Added ${added.size} new ${added.size === 1 ? 'food' : 'foods'}.`)
    const idOf = new Map([...added.keys()].map((key, index) => [key, newIds[index]!]))
    const ids = choices.map((id, index) => (id === ADD ? idOf.get(sameNameKey(value.ingredients[index]!.name))! : id))
    const allFoods = new Map<string, { per100g: Nutrients }>([...foods, ...[...added.values()].map((food, index) => [newIds[index]!, food] as const)])

    const ingredients = mergeIngredients(
      value.ingredients.map(({ grams, flavourOnly }, index) => ({ foodId: ids[index]!, grams, flavourOnly }))
        .filter((item) => item.foodId !== LEAVE_OUT),
    )
    if (value.kind === 'recipe') {
      onRecipe({
        name: value.name, category: value.category, portions: value.portions, suits: value.suits,
        ingredients: ingredients.map(({ foodId, grams }) => ({ foodId, grams })),
      })
      return
    }
    const homemade = { grams: value.makes, ingredients }
    const checked = checkHomemade(homemade)
    const nutrients = checked.ok ? nutrientsAsText(homemadePer100g(checked.value, allFoods)) : {}
    onHomemade({ ...EMPTY_FOOD, name: value.name, homemade, ...nutrients })
  }

  if (recipe && changing !== null) {
    const item = recipe.ingredients[changing]!
    const matches = search.trim() ? (arrangeRecipes(list, search, 'name')[0]?.items.slice(0, 5) ?? []) : similarFoods(item.name, list)
    return (
      <>
        <Sheet title={`Which food is “${item.name}”?`} detail={item.grams && `${item.grams} g in ${recipe.name}`} onClose={() => setChanging(null)}>
          <div className="form">
            <input
              className="search" type="search" placeholder="Search your foods" aria-label="Search your foods"
              value={search} onChange={(event) => setSearch(event.target.value)}
            />
            <div>
              {matches.map((food) => (
                <button key={food.id} type="button" className="match" onClick={() => choose(food.id)}>
                  {food.name}<span className="muted">{food.per100g.kcal ?? '?'} kcal / 100 g</span>
                </button>
              ))}
              {matches.length === 0 && <p className="muted">{search.trim() ? 'No foods match.' : 'Nothing similar in your foods.'}</p>}
            </div>
            {canAddFood(item)
              ? <button type="button" className="btn soft accent" onClick={() => choose(ADD)}>Add as a new food</button>
              : <button type="button" className="btn soft accent" onClick={() => setAddingFood(true)}>+ New food “{item.name}”</button>}
            <div className="actions">
              <button type="button" className="btn neutral" onClick={() => setChanging(null)}>Back</button>
              <button type="button" className="btn neutral" onClick={() => choose(LEAVE_OUT)}>Leave it out</button>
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
      <Sheet title="Not in your foods yet" detail={recipe.name} onClose={close}>
        <p className="muted">New foods are added with the AI’s estimates per 100 g. Tap Change to use a food you already have.</p>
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
                        New · {kcal} kcal · {protein || '?'} g protein · {carbs || '?'} g carbs · {fat || '?'} g fat · {salt || '?'} g salt
                      </span>
                      {isHousehold(item.name) && <span className="muted">Always at home, so not on your shopping list</span>}
                      {caloriesLookOff(item) && <span className="small over">These calories don’t fit the other values. Please check them.</span>}
                    </>
                  )}
                  {choice === LEAVE_OUT && <span className="muted">Left out</span>}
                  {choice === null && <span className="small over">{item.nutrients ? 'The values can’t be right.' : 'No values from the AI.'} Please choose.</span>}
                  {choice && choice !== ADD && choice !== LEAVE_OUT && <span className="muted">Uses your {foods.get(choice)?.name ?? 'new food'}</span>}
                </span>
                <button
                  type="button" className="btn soft accent" aria-label={`${choice === null ? 'Choose' : 'Change'} ${item.name}`}
                  onClick={() => { setSearch(''); setChanging(index) }}
                >{choice === null ? 'Choose' : 'Change'}</button>
              </li>
            )
          })}
        </ul>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={() => setRecipe(undefined)}>Back</button>
          <button type="button" className="btn primary" disabled={open > 0 || saving} onClick={() => finish(recipe, chosen)}>
            {chosen.includes(ADD) ? 'Add and continue' : 'Continue'}
          </button>
        </div>
      </Sheet>
    )
  }

  return (
    <Sheet title="Recipe from an AI" detail="Works with any AI chat" onClose={close}>
      <form className="form" noValidate onSubmit={check}>
        <div className="text-field">
          <p className="field-label">1. Copy this into the chat and say what you’d like to eat</p>
          <button type="button" className="btn soft accent" onClick={copy}>Copy AI instructions</button>
          <p className="small muted">Includes the names of your foods, but nothing you logged and nothing about you.</p>
        </div>
        <div className="text-field">
          <label htmlFor="ai-reply">2. Paste the AI’s whole reply here</label>
          <span className="input-box">
            <textarea
              id="ai-reply" rows={7} value={text} placeholder={'Recipe: …\nPortions: …\nIngredients:\n- …'} aria-invalid={Boolean(error)}
              aria-describedby={error ? 'ai-reply-error' : undefined} onChange={(event) => setText(event.target.value)}
            />
          </span>
          {error && <p id="ai-reply-error" className="field-error" role="alert">{error}</p>}
        </div>
        <div className="actions">
          <button type="button" className="btn neutral" onClick={close}>Cancel</button>
          <button className="btn primary" disabled={!text.trim()}>Check recipe</button>
        </div>
      </form>
    </Sheet>
  )
}
