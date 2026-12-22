import 'fake-indexeddb/auto'
import { beforeEach, expect, test } from 'vitest'
import { db } from './db'
import { DEFAULT_SETTINGS } from '../lib/defaults'
import { getSettings, saveSettings } from './settings'

beforeEach(() => db.settings.clear())

test('starts with the defaults', async () => {
  expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
})

test('two saves at the same moment both survive', async () => {
  await Promise.all([saveSettings({ dailyKcal: 2200 }), saveSettings({ saltLimitG: 4.5 })])
  expect(await getSettings()).toEqual({ ...DEFAULT_SETTINGS, dailyKcal: 2200, saltLimitG: 4.5 })
})
