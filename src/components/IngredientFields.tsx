import { useState } from 'react'
import type { Food } from '../db/db'
import { decimalText, formatNutrient } from '../lib/format'
import { tr } from '../lib/language'
import { arrangeRecipes } from '../lib/recipeList'

export interface IngredientDraft {
  foodId: string
  grams: string
  flavourOnly?: boolean
}

interface Props {
  ingredients: IngredientDraft[]
  foods: Map<string, Food>
  /** Foods that may be added. */
  choices: Food[]
  /** Wrong amounts by food id, and `ingredients` when there are none. */
  errors: Record<string, string>
  /** Offer "Flavour only" for things you cook along but don't eat. */
  withFlavourOnly?: boolean
  onChange: (ingredients: IngredientDraft[]) => void
  onNewFood: (name: string) => void
}

/** The ingredient list with its search, used by recipes and homemade foods. */
export function IngredientFields({ ingredients, foods, choices, errors, withFlavourOnly, onChange, onNewFood }: Props) {
  const [search, setSearch] = useState('')
  const unused = choices.filter((food) => !ingredients.some((item) => item.foodId === food.id))
  const matches = search.trim() ? (arrangeRecipes(unused, search, 'name')[0]?.items.slice(0, 5) ?? []) : []

  const edit = (index: number, changes: Partial<IngredientDraft>) =>
    onChange(ingredients.map((item, i) => (i === index ? { ...item, ...changes } : item)))

  function add(food: Food) {
    onChange([...ingredients, { foodId: food.id, grams: String(food.portionGrams ?? 100) }])
    setSearch('')
  }

  return (
    <fieldset>
      <legend>{tr('Ingredients', 'Hozzávalók')}</legend>
      {ingredients.map(({ foodId, grams, flavourOnly }, index) => {
        const name = foods.get(foodId)?.name ?? tr('Deleted food', 'Törölt étel')
        return (
          <div key={foodId} className="ingredient">
            <span>{name}</span>
            <span className="input-box">
              <input
                type="text" inputMode="decimal" autoComplete="off" aria-label={tr(`Grams of ${name}`, `${name}, gramm`)}
                value={decimalText(grams)} aria-invalid={Boolean(errors[foodId])}
                onChange={(event) => edit(index, { grams: event.target.value })}
              />
              g
            </span>
            <button
              type="button" className="remove" aria-label={tr(`Remove ${name}`, `${name} eltávolítása`)}
              onClick={() => onChange(ingredients.filter((_, i) => i !== index))}
            >×</button>
            {errors[foodId] && <p className="field-error">{errors[foodId]}</p>}
            {withFlavourOnly && (
              <label className="flavour">
                <input
                  type="checkbox" checked={flavourOnly ?? false} aria-label={tr(`${name}: flavour only`, `${name}: csak ízesít`)}
                  onChange={(event) => edit(index, { flavourOnly: event.target.checked })}
                />
                {tr('Flavour only, not eaten', 'Csak ízesít, nem esszük meg')}
              </label>
            )}
          </div>
        )
      })}

      <input
        className="search" type="search" placeholder={tr('Search your foods to add one', 'Hozzávaló keresése')} aria-label={tr('Search foods to add', 'Hozzáadandó étel keresése')}
        value={search} aria-invalid={Boolean(errors.ingredients && ingredients.length === 0)}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault() // Enter picks the first match instead of saving the form.
          if (matches[0]) add(matches[0])
        }}
      />
      {errors.ingredients && ingredients.length === 0 && <p className="field-error">{errors.ingredients}</p>}
      {matches.map((food) => (
        <button key={food.id} type="button" className="match" onClick={() => add(food)}>
          {food.name}<span className="muted">{formatNutrient(food.per100g.kcal)} kcal / 100 g</span>
        </button>
      ))}
      <button type="button" className="match accent" onClick={() => { onNewFood(search.trim()); setSearch('') }}>
        + {tr('New food', 'Új étel')}{search.trim() && tr(` “${search.trim()}”`, `: „${search.trim()}”`)}
      </button>
    </fieldset>
  )
}
