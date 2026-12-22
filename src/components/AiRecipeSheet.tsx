import { useState } from 'react'
import type { Food } from '../db/db'
import { EMPTY_FOOD, checkHomemade, type FoodDraft, type RecipeDraft } from '../lib/forms'
import { homemadePer100g, nutrientsAsText } from '../lib/homemade'
import { arrangeRecipes } from '../lib/recipeList'
import { aiInstructions, mergeIngredients, readRecipe, sameFood, similarFoods, type RecipeText } from '../lib/recipeText'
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

/** Copy instructions to any AI chat, paste its reply, and say which foods it means. */
export function AiRecipeSheet({ foods, foodCategories, onClose, onRecipe, onHomemade }: Props) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string>()
  const [recipe, setRecipe] = useState<RecipeText>()
  /** For each ingredient the food's id, LEAVE_OUT, or null while we don't know. */
  const [chosen, setChosen] = useState<(string | null)[]>([])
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
    const known = result.value.ingredients.map((item) => sameFood(item.name, list)?.id ?? null)
    if (known.includes(null)) {
      setRecipe(result.value)
      setChosen(known)
    } else finish(result.value, known)
  }

  function choose(id: string) {
    if (!recipe) return
    const next = chosen.slice()
    next[next.indexOf(null)] = id
    setSearch('')
    setChosen(next)
    if (!next.includes(null)) finish(recipe, next)
  }

  function finish(value: RecipeText, ids: (string | null)[]) {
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
    const nutrients = checked.ok ? nutrientsAsText(homemadePer100g(checked.value, foods)) : {}
    onHomemade({ ...EMPTY_FOOD, name: value.name, homemade, ...nutrients })
  }

  if (recipe) {
    const index = chosen.indexOf(null)
    const item = recipe.ingredients[index]
    if (!item) return null // the form is about to open
    const matches = search.trim() ? (arrangeRecipes(list, search, 'name')[0]?.items.slice(0, 5) ?? []) : similarFoods(item.name, list)
    const open = chosen.filter((id) => id === null).length
    return (
      <>
        <Sheet title={`Which food is “${item.name}”?`} detail={`${recipe.name}${open > 1 ? ` · ${open} to choose` : ''}`} onClose={close}>
          <p className="muted">This name isn’t in your foods. Choose the one it means{item.grams && ` (${item.grams} g)`}.</p>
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
            <button type="button" className="btn soft accent" onClick={() => setAddingFood(true)}>+ New food “{item.name}”</button>
            <div className="actions">
              <button type="button" className="btn neutral" onClick={() => setRecipe(undefined)}>Back</button>
              <button type="button" className="btn neutral" onClick={() => choose(LEAVE_OUT)}>Leave it out</button>
            </div>
          </div>
        </Sheet>
        {addingFood && (
          <FoodEditor startName={item.name} foods={foods} categories={foodCategories} onClose={() => setAddingFood(false)} onSaved={choose} />
        )}
      </>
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
