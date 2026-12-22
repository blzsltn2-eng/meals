import { expect, test } from 'vitest'
import { addDays, dayName, longDate, monthGrid, startOfWeek, toDayKey } from './dates'
import { parseDecimal } from './numbers'

test('uses the local day, even just before midnight', () => {
  expect(toDayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
})

test('crosses months, years and clock changes', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
  expect(addDays('2026-10-26', -2)).toBe('2026-10-24')
})

test('weeks start on Monday', () => {
  expect(startOfWeek('2026-12-21')).toBe('2026-12-21') // Monday
  expect(startOfWeek('2026-12-27')).toBe('2026-12-21') // Sunday
})

test('reads decimal points and commas, and rejects anything else', () => {
  expect(parseDecimal(' 5,5 ')).toBe(5.5)
  expect(parseDecimal('5.5')).toBe(5.5)
  expect(parseDecimal('')).toBeNull()
  expect(parseDecimal('-3')).toBeNull()
  expect(parseDecimal('1.000,5')).toBeNull()
})

test('a month starts under the right weekday', () => {
  const december = monthGrid(2026, 11) // 1 December 2026 is a Tuesday
  expect(december.slice(0, 2)).toEqual([null, '2026-12-01'])
  expect(december.at(-1)).toBe('2026-12-31')
  expect(monthGrid(2027, 1)).toHaveLength(28) // starts on a Monday, no blanks
})

test('names days near today', () => {
  expect(dayName('2026-12-31', '2027-01-01')).toBe('Yesterday')
  expect(dayName('2027-01-02', '2027-01-01')).toBe('Tomorrow')
  expect(dayName('2026-12-28', '2027-01-01')).toBe('Monday')
  expect(longDate('2026-12-28', '2027-01-01')).toBe('Monday, 28 Dec 2026')
})
