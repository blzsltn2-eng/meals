import { expect, test } from 'vitest'
import { direction, startsAtEdge, swipeStep } from './swipe'

test('tells swiping from scrolling', () => {
  expect(direction(4, 3)).toBe('undecided')
  expect(direction(-30, 8)).toBe('swipe')
  expect(direction(20, 20)).toBe('scroll')
  expect(direction(5, -40)).toBe('scroll')
})

test('a long drag or a quick flick changes tab, a nudge does not', () => {
  expect(swipeStep(-150, 900, 390)).toBe(1)
  expect(swipeStep(150, 900, 390)).toBe(-1)
  expect(swipeStep(-60, 100, 390)).toBe(1)
  expect(swipeStep(-60, 600, 390)).toBe(0)
  expect(swipeStep(-20, 10, 390)).toBe(0)
})

test('leaves the screen edges to the phone', () => {
  expect([5, 200, 385].map((x) => startsAtEdge(x, 390))).toEqual([true, false, true])
})
