import { expect, test } from 'vitest'
import { findStreaks } from './streak'

test('a streak is at least three days in a row', () => {
  expect(findStreaks(['2026-12-21', '2026-12-22'], '2026-12-22').count).toBe(0)
  const three = findStreaks(['2026-12-22', '2026-12-20', '2026-12-21', '2026-12-21'], '2026-12-22')
  expect(three).toMatchObject({ count: 3, hasToday: true })
  expect([...three.days]).toEqual(['2026-12-20', '2026-12-21', '2026-12-22'])
})

test('stays alive until today is over, then ends', () => {
  const days = ['2026-12-19', '2026-12-20', '2026-12-21']
  expect(findStreaks(days, '2026-12-22')).toMatchObject({ count: 3, hasToday: false })
  expect(findStreaks(days, '2026-12-23').count).toBe(0)
  expect(findStreaks(days, '2026-12-23').days.size).toBe(3) // the calendar still shows it
})

test('crosses months and the clock change, and ignores days ahead', () => {
  expect(findStreaks(['2026-10-24', '2026-10-25', '2026-10-26'], '2026-10-26').count).toBe(3)
  expect(findStreaks(['2026-12-31', '2027-01-01', '2027-01-02'], '2027-01-02').count).toBe(3)
  expect(findStreaks(['2026-12-21', '2026-12-22', '2026-12-23'], '2026-12-22').count).toBe(0)
})
