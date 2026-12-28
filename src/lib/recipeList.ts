import { compareNames, plain, tr } from './language'

export type SortBy = 'name' | 'newest' | 'category'

interface Listed {
  name: string
  category: string
  createdAt: number
}

/** Filters, sorts and groups. Only sorting by category gives groups a heading. */
export function arrangeRecipes<T extends Listed>(recipes: T[], search: string, sortBy: SortBy): { heading: string; items: T[] }[] {
  const wanted = plain(search.trim())
  const found = recipes
    .filter((recipe) => plain(recipe.name).includes(wanted))
    .sort((a, b) => (sortBy === 'newest' ? b.createdAt - a.createdAt : compareNames(a.name, b.name)))
  if (sortBy !== 'category') return found.length ? [{ heading: '', items: found }] : []

  const groups = new Map<string, T[]>()
  for (const recipe of found) {
    const heading = recipe.category.trim() || tr('No category', 'Kategória nélkül')
    groups.set(heading, [...(groups.get(heading) ?? []), recipe])
  }
  return [...groups].sort(([a], [b]) => compareNames(a, b)).map(([heading, items]) => ({ heading, items }))
}

/** The categories in use, for suggestions. */
export function categoriesOf(items: { category: string }[]): string[] {
  return [...new Set(items.map((item) => item.category).filter(Boolean))].sort((a, b) => compareNames(a, b))
}
