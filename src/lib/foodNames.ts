import type { Food } from '../db/db'
import { compareNames, plain, tr } from './language'
import { sameNameKey } from './recipeText'

/** Asks an AI chat to translate these names into the app's language. */
export function namesToTranslate(foods: Pick<Food, 'name'>[]): string {
  const list = [...new Set(foods.map((food) => food.name))].sort(compareNames).map((name) => `${name} =`).join('\n')
  return tr(
    `These are foods from my meal planning app. Please translate the names into English.

Reply with only the list, one food per line, in this format:
Kurkuma = Turmeric

Rules:
- Copy the name before the = sign exactly, and write the English name after it.
- Use the short, plain name you would see in a shop or recipe.
- Keep details that matter, such as raw, cooked, dry or the fat percentage.
- Don't translate brand names.
- If a name is already in English, leave that line out.

${list}
`,
    `Ezek az étrendtervező alkalmazásom ételei. Kérlek, fordítsd le a nevüket magyarra.

Csak a listát írd le, soronként egy étellel, ebben a formában:
Turmeric = Kurkuma

Szabályok:
- Az = jel előtti nevet pontosan másold le, és utána írd a magyar nevet.
- Rövid, egyszerű nevet írj, amilyet egy boltban vagy receptben látnál.
- Tartsd meg a fontos részleteket, például: nyers, főtt, száraz vagy a zsírszázalék.
- A márkaneveket ne fordítsd le.
- Ha egy név már magyarul van, hagyd ki azt a sort.

${list}
`,
  )
}

export interface NewName {
  id: string
  before: string
  after: string
  /** Another food has this name already, or gets it from the same list. */
  taken: boolean
}

/** Reads "Turmeric = Kurkuma" lines. Lines that don't start with one of the names are skipped. */
export function readNames(text: string, translatable: Food[], all: Food[]): NewName[] {
  const found = new Map<string, NewName>()
  const used = new Set<string>()
  for (const raw of text.normalize('NFC').replace(/\*\*|__|`/g, '').split(/\r?\n/)) {
    const line = raw.trim()
    // A name may contain a number or a bullet itself, so first try the line as it is.
    for (const start of [line, line.replace(/^(?:[-*•–]|\d+[.)])\s+/, '')]) {
      const parts = /^(.+?)\s*(?:=|→|->)\s*(.+)$/.exec(start)
      if (!parts) continue
      const after = parts[2]!.trim()
      const matches = translatable.filter((food) => plain(food.name.normalize('NFC').trim()) === plain(parts[1]!) && !found.has(food.id))
      for (const food of matches) {
        if (after === food.name) continue
        const key = sameNameKey(after)
        const taken = used.has(key) || all.some((other) => other.id !== food.id && sameNameKey(other.name) === key)
        used.add(key)
        found.set(food.id, { id: food.id, before: food.name, after, taken })
      }
      if (matches.length > 0) break
    }
  }
  return [...found.values()]
}
