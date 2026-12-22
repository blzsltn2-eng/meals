import { useState } from 'react'
import type { Food, Recipe } from '../db/db'
import { deleteRecipe, saveRecipe } from '../db/kitchen'
import { checkRecipe, type RecipeDraft } from '../lib/forms'
import { parseDecimal } from '../lib/numbers'
import { recipePortion } from '../lib/recipe'
import { MEALS } from '../meals'
import { arrangeRecipes } from '../lib/recipeList'
import { confirmDelete, confirmDiscard } from './Confirm'
import { ChoiceField } from './ChoiceField'
import { focusFirstError } from './focusFirstError'
import { FoodEditor } from './FoodEditor'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'
import { TextField } from './TextField'
import { showToast } from './Toast'

interface Props {
  /** Leave out to make a new recipe. */
  recipe?: Recipe
  foods: Map<string, Food>
  recipeCategories: string[]
  foodCategories: string[]
  onClose: () => void
  onDeleted?: () => void
}

export function RecipeEditor({ recipe, foods, recipeCategories, foodCategories, onClose, onDeleted }: Props) {
  const [start] = useState<RecipeDraft>(() => ({
    name: recipe?.name ?? '',
    category: recipe?.category ?? '',
    portions: String(recipe?.portions ?? 1),
    suits: recipe?.suits ?? ['lunch', 'dinner'],
    ingredients: recipe?.ingredients.map(({ foodId, grams }) => ({ foodId, grams: String(grams) })) ?? [],
  }))
  const [draft, setDraft] = useState(start)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [search, setSearch] = useState('')
  const [addingFood, setAddingFood] = useState(false)

  const change = (changes: Partial<RecipeDraft>) => setDraft((old) => ({ ...old, ...changes }))

  const unused = [...foods.values()].filter((food) => !draft.ingredients.some((item) => item.foodId === food.id))
  const matches = search.trim() ? (arrangeRecipes(unused, search, 'name')[0]?.items.slice(0, 5) ?? []) : []

  // While typing, unfinished numbers count as 0 g so the preview keeps working.
  const preview = recipePortion(
    {
      portions: parseDecimal(draft.portions) || 1,
      ingredients: draft.ingredients.map(({ foodId, grams }) => ({ foodId, grams: parseDecimal(grams) ?? 0 })),
    },
    foods,
  )

  function addIngredient(foodId: string, grams = 100) {
    setDraft((old) => ({ ...old, ingredients: [...old.ingredients, { foodId, grams: String(grams) }] }))
    setSearch('')
  }

  async function close() {
    const changed = JSON.stringify(draft) !== JSON.stringify(start)
    if (!changed || (await confirmDiscard())) onClose()
  }

  async function save(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = event.currentTarget
    const result = checkRecipe(draft)
    if (!result.ok) {
      setErrors(result.errors)
      focusFirstError(form)
      return
    }
    setSaving(true)
    try {
      await saveRecipe(result.value, recipe?.id)
      onClose()
    } catch {
      setSaving(false)
      showToast("Couldn't save on this device. Try again.")
    }
  }

  async function remove() {
    if (!recipe || !(await confirmDelete(recipe.name))) return
    try {
      await deleteRecipe(recipe.id)
      onDeleted?.()
    } catch {
      showToast("Couldn't delete it. Try again.")
    }
  }

  return (
    <>
      <Sheet title={recipe ? 'Edit recipe' : 'New recipe'} onClose={close}>
        <form className="form" noValidate onSubmit={save}>
          <TextField label="Name" value={draft.name} error={errors.name} onChange={(name) => change({ name })} />
          <div className="form-grid wide-first">
            <TextField
              label="Category" placeholder="Optional" suggestions={recipeCategories}
              value={draft.category} onChange={(category) => change({ category })}
            />
            <TextField
              label="Portions" numeric value={draft.portions} error={errors.portions}
              onChange={(portions) => change({ portions })}
            />
          </div>

          <ChoiceField
            label="Good for" options={MEALS.map(({ id, label }) => ({ value: id, label }))} value={draft.suits} error={errors.suits}
            onChange={(meal) => change({
              suits: draft.suits.includes(meal) ? draft.suits.filter((other) => other !== meal) : [...draft.suits, meal],
            })}
          />

          <fieldset>
            <legend>Ingredients</legend>
            {draft.ingredients.map(({ foodId, grams }, index) => {
              const name = foods.get(foodId)?.name ?? 'Deleted food'
              return (
                <div key={foodId} className="ingredient">
                  <span>{name}</span>
                  <span className="input-box">
                    <input
                      type="text" inputMode="decimal" autoComplete="off" aria-label={`Grams of ${name}`}
                      value={grams} aria-invalid={Boolean(errors[foodId])}
                      onChange={(event) => change({
                        ingredients: draft.ingredients.map((item, i) => (i === index ? { ...item, grams: event.target.value } : item)),
                      })}
                    />
                    g
                  </span>
                  <button
                    type="button" className="remove" aria-label={`Remove ${name}`}
                    onClick={() => change({ ingredients: draft.ingredients.filter((_, i) => i !== index) })}
                  >×</button>
                  {errors[foodId] && <p className="field-error">{errors[foodId]}</p>}
                </div>
              )
            })}

            <input
              className="search" type="search" placeholder="Search your foods to add one" aria-label="Search foods to add"
              value={search} aria-invalid={Boolean(errors.ingredients && draft.ingredients.length === 0)}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') return
                event.preventDefault() // Enter picks the first match instead of saving the recipe.
                if (matches[0]) addIngredient(matches[0].id, matches[0].portionGrams ?? undefined)
              }}
            />
            {errors.ingredients && draft.ingredients.length === 0 && <p className="field-error">{errors.ingredients}</p>}
            {matches.map((food) => (
              <button key={food.id} type="button" className="match" onClick={() => addIngredient(food.id, food.portionGrams ?? undefined)}>
                {food.name}<span className="muted">{food.per100g.kcal ?? '?'} kcal / 100 g</span>
              </button>
            ))}
            <button type="button" className="match accent" onClick={() => setAddingFood(true)}>
              + New food{search.trim() && ` “${search.trim()}”`}
            </button>
          </fieldset>

          {draft.ingredients.length > 0 && (
            <div>
              <p className="label">Per portion</p>
              <NutrientList totals={preview} />
            </div>
          )}

          <div className="actions">
            <button type="button" className="btn neutral" onClick={close}>Cancel</button>
            <button className="btn primary" disabled={saving}>Save recipe</button>
          </div>
          {recipe && <button type="button" className="btn danger" onClick={remove}>Delete recipe</button>}
        </form>
      </Sheet>

      {/* Outside the form above, because HTML forms can't be nested. */}
      {addingFood && (
        <FoodEditor
          startName={search.trim()} categories={foodCategories}
          onClose={() => setAddingFood(false)} onSaved={(id) => addIngredient(id)}
        />
      )}
    </>
  )
}
