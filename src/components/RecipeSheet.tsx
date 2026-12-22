import type { Food, Recipe } from '../db/db'
import { changePortionsLeft } from '../db/kitchen'
import { recipePortion } from '../lib/recipe'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

interface Props {
  recipe: Recipe
  foods: Map<string, Food>
  onEdit: () => void
  onClose: () => void
}

export function RecipeSheet({ recipe, foods, onEdit, onClose }: Props) {
  const change = (by: number) =>
    changePortionsLeft(recipe.id, by).catch(() => showToast("Couldn't save on this device. Try again."))

  return (
    <Sheet title={recipe.name} detail={recipe.category || undefined} onClose={onClose}>
      <div>
        <p className="label">Portions left from meal prep</p>
        <div className="stepper">
          <button className="btn soft" aria-label="One portion fewer" disabled={recipe.portionsLeft === 0} onClick={() => change(-1)}>−</button>
          <output>{recipe.portionsLeft}</output>
          <button className="btn soft" aria-label="One portion more" onClick={() => change(1)}>+</button>
        </div>
      </div>
      <button className="btn soft accent" onClick={() => change(recipe.portions)}>
        I cooked this (+{recipe.portions})
      </button>

      <div>
        <p className="label">Per portion</p>
        <NutrientList totals={recipePortion(recipe, foods)} />
      </div>
      <div>
        <p className="label">Ingredients for {recipe.portions} {recipe.portions === 1 ? 'portion' : 'portions'}</p>
        <dl className="nutrients">
          {recipe.ingredients.map(({ foodId, grams }) => (
            <div key={foodId}><dt>{foods.get(foodId)?.name ?? 'Deleted food'}</dt><dd>{grams} g</dd></div>
          ))}
        </dl>
      </div>

      <div className="actions">
        <button className="btn neutral" onClick={onClose}>Close</button>
        <button className="btn primary" onClick={onEdit}>Edit recipe</button>
      </div>
    </Sheet>
  )
}
