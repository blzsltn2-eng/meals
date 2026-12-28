import type { Food, Recipe } from '../db/db'
import { tr } from '../lib/language'
import { recipesToCheck } from '../lib/recipeCheck'
import { Sheet } from './Sheet'
import { showToast } from './Toast'

/** Copies every recipe, so an AI chat can look for mistakes. */
export function CheckRecipesSheet({ recipes, foods, onClose }: { recipes: Recipe[]; foods: Map<string, Food>; onClose: () => void }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(recipesToCheck(recipes, foods))
      showToast(tr('Copied. Paste it into your AI chat.', 'Kimásolva. Illeszd be az AI-csevegésbe.'))
    } catch {
      showToast(tr("Couldn't copy. Try again.", 'Nem sikerült kimásolni. Próbáld újra.'))
    }
  }

  return (
    <Sheet
      title={tr('Check with an AI', 'Ellenőrzés AI-val')}
      detail={tr(`${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'}`, `${recipes.length} recept`)} onClose={onClose}
    >
      <p>{tr(
        'Copy your recipes into any AI chat. It checks whether the portions, weights and calories make sense.',
        'Másold be a receptjeidet bármelyik AI-csevegésbe. Megnézi, hogy reálisak-e az adagok, a súlyok és a kalóriák.',
      )}</p>
      <button className="btn primary" onClick={copy}>{tr('Copy all recipes', 'Összes recept másolása')}</button>
      <p className="small muted">{tr(
        'Includes your recipes and their ingredients, but nothing you logged and nothing about you. An AI can be wrong too, so compare with the label before you change a number.',
        'A receptjeidet és a hozzávalóikat tartalmazza, de a naplódat és a személyes adataidat nem. Az AI is tévedhet, ezért mielőtt átírsz egy számot, vesd össze a címkével.',
      )}</p>
      <p className="small muted">{tr(
        'Found a mistake? Ask the AI for the corrected recipe and paste it under “Recipe from an AI”. The app shows what changes, then updates your recipe.',
        'Hibát talált? Kérd el az AI-tól a javított receptet, és illeszd be a „Recept AI-tól” alatt. Az alkalmazás megmutatja, mi változik, majd frissíti a receptedet.',
      )}</p>
      <button className="btn neutral" onClick={onClose}>{tr('Close', 'Bezárás')}</button>
    </Sheet>
  )
}
