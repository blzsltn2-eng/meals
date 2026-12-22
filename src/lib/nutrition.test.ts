import { expect, test } from 'vitest'
import { addTotals, formatAmount, formatSaltOfLimit, saltFromSodiumMg, scaleTotals, totalsForGrams, type Nutrients } from './nutrition'

const oats: Nutrients = { kcal: 380, protein: 13, carbs: 60, fat: 7, salt: 0.02 }
const mystery: Nutrients = { kcal: 100, protein: 5, carbs: 10, fat: 2, salt: null }

test('scales values from 100 g to the eaten amount', () => {
  expect(totalsForGrams(oats, 50).kcal).toEqual({ known: 190, complete: true })
})

test('an unknown value marks the sum incomplete instead of counting as zero', () => {
  const day = addTotals([totalsForGrams(oats, 100), totalsForGrams(mystery, 100)])
  expect(day.kcal).toEqual({ known: 480, complete: true })
  expect(day.salt).toEqual({ known: 0.02, complete: false })
})

test('a recipe portion stays marked incomplete', () => {
  const portion = scaleTotals(totalsForGrams(mystery, 400), 1 / 4)
  expect(portion.kcal.known).toBe(100)
  expect(portion.salt.complete).toBe(false)
})

test('an empty day is a real zero', () => {
  expect(addTotals([]).salt).toEqual({ known: 0, complete: true })
})

test('formats complete, partial and unknown amounts', () => {
  expect(formatAmount({ known: 3.21, complete: true }, 'g', 1)).toBe('3.2 g')
  expect(formatAmount({ known: 3.21, complete: false }, 'g', 1)).toBe('at least 3.2 g')
  expect(formatAmount({ known: 0, complete: false }, 'g', 1)).toBe('unknown')
  expect(formatAmount({ known: 0.04, complete: false }, 'g', 1)).toBe('unknown')
  expect(formatAmount({ known: 0, complete: true }, 'g', 1)).toBe('0.0 g')
})

test('salt against the limit', () => {
  expect(formatSaltOfLimit({ known: 3.21, complete: true }, 5)).toBe('salt 3.2 of 5 g')
  expect(formatSaltOfLimit({ known: 3.21, complete: false }, 4.5)).toBe('salt at least 3.2 of 4.5 g')
  expect(formatSaltOfLimit({ known: 0, complete: false }, 5)).toBe('salt unknown')
})

test('converts sodium to salt and keeps unknown unknown', () => {
  expect(saltFromSodiumMg(400)).toBe(1)
  expect(saltFromSodiumMg(0)).toBe(0)
  expect(saltFromSodiumMg(null)).toBeNull()
})
