export type SortBy = 'name' | 'newest' | 'category'

interface Listed {
  name: string
  category: string
  createdAt: number
}

/** Filters, sorts and groups. Only sorting by category gives groups a heading. */
export function arrangeRecipes<T extends Listed>(recipes: T[], search: string, sortBy: SortBy): { heading: string; items: T[] }[] {
  const wanted = search.trim().toLocaleLowerCase()
  const found = recipes
    .filter((recipe) => recipe.name.toLocaleLowerCase().includes(wanted))
    .sort((a, b) => (sortBy === 'newest' ? b.createdAt - a.createdAt : a.name.localeCompare(b.name)))
  if (sortBy !== 'category') return found.length ? [{ heading: '', items: found }] : []

  const groups = new Map<string, T[]>()
  for (const recipe of found) {
    const heading = recipe.category.trim() || 'No category'
    groups.set(heading, [...(groups.get(heading) ?? []), recipe])
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([heading, items]) => ({ heading, items }))
}

/** The categories in use, for suggestions. */
export function categoriesOf(items: { category: string }[]): string[] {
  return [...new Set(items.map((item) => item.category).filter(Boolean))].sort((a, b) => a.localeCompare(b))
}
