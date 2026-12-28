export type Language = 'hu' | 'en'

const KEY = 'language'

/**
 * Kept in localStorage instead of the database, because it can be read at once, before
 * the first screen appears. Hungarian unless you chose English. The tests run without
 * a page and check the English texts.
 */
function savedLanguage(): Language {
  if (typeof document === 'undefined') return 'en'
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'hu'
  } catch {
    return 'hu'
  }
}

/** Fixed until the app reloads, so a text can also be made once, outside a component. */
export const language = savedLanguage()
/** For dates and numbers. */
export const locale = language === 'hu' ? 'hu-HU' : 'en-GB'

/** Both languages side by side, so neither can be forgotten: tr('Save', 'Mentés'). */
export const tr = <T>(en: T, hu: T): T => (language === 'hu' ? hu : en)

export function switchLanguage(to: Language) {
  localStorage.setItem(KEY, to)
  window.location.reload()
}

/** Alphabetical order; Hungarian puts á, ö and cs in their own places. */
export const compareNames = new Intl.Collator(locale).compare

/** "Édes burgonya" -> "edes burgonya", so accents and capitals don't matter in a search. */
export const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** "december" -> "December". Hungarian writes days and months in small letters. */
export const capital = (text: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1)
