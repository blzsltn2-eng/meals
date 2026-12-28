import type { Food, Recipe } from '../db/db'
import { changePortionsLeft } from '../db/kitchen'
import { formatNumber } from '../lib/format'
import { tr } from '../lib/language'
import { recipePortion } from '../lib/recipe'
import { NutrientList } from './NutrientList'
import { Sheet } from './Sheet'
import { showToast } from './Toast'
import { SAVE_FAILED } from './messages'

interface Props {
  recipe: Recipe
  foods: Map<string, Food>
  onEdit: () => void
  onClose: () => void
}

export function RecipeSheet({ recipe, foods, onEdit, onClose }: Props) {
  const change = (by: number) =>
    changePortionsLeft(recipe.id, by).catch(() => showToast(SAVE_FAILED))

  return (
    <Sheet title={recipe.name} detail={recipe.category || undefined} onClose={onClose}>
      <div>
        <p className="label">{tr('Portions left from meal prep', 'Megmaradt kész adagok')}</p>
        <div className="stepper">
          <button className="btn soft" aria-label={tr('One portion fewer', 'Eggyel kevesebb adag')} disabled={recipe.portionsLeft === 0} onClick={() => change(-1)}>−</button>
          <output>{formatNumber(recipe.portionsLeft)}</output>
          <button className="btn soft" aria-label={tr('One portion more', 'Eggyel több adag')} onClick={() => change(1)}>+</button>
        </div>
      </div>
      <button className="btn soft accent" onClick={() => change(recipe.portions)}>
        {tr('I cooked this', 'Megfőztem')} (+{recipe.portions})
      </button>

      <div>
        <p className="label">{tr('Per portion', 'Egy adagban')}</p>
        <NutrientList totals={recipePortion(recipe, foods)} />
      </div>
      <div>
        <p className="label">{tr(`Ingredients for ${recipe.portions} ${recipe.portions === 1 ? 'portion' : 'portions'}`, `Hozzávalók ${recipe.portions} adaghoz`)}</p>
        <dl className="nutrients">
          {recipe.ingredients.map(({ foodId, grams }) => (
            <div key={foodId}><dt>{foods.get(foodId)?.name ?? tr('Deleted food', 'Törölt étel')}</dt><dd>{formatNumber(grams)} g</dd></div>
          ))}
        </dl>
      </div>

      <div className="actions">
        <button className="btn neutral" onClick={onClose}>{tr('Close', 'Bezárás')}</button>
        <button className="btn primary" onClick={onEdit}>{tr('Edit recipe', 'Recept szerkesztése')}</button>
      </div>
    </Sheet>
  )
}
