/**
 * The numbers from the mockups in /design, so the finished look can be checked
 * before every feature exists. Open the app with ?sample in the address.
 * Never saved to the database, and left out of the published app.
 */
export const SAMPLE_ON = import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).has('sample')

export interface PlannedDay {
  breakfast?: string
  lunch?: string
  dinner?: string
  sport?: string
}

export const samplePlan: Record<string, PlannedDay> = {
  '2026-12-22': { lunch: 'Chicken chili' },
  '2026-12-23': { lunch: 'Chicken rice' },
  '2026-12-24': { dinner: 'Salmon', sport: 'Walking, 1 hr' },
  '2026-12-26': { breakfast: 'Overnight oats', lunch: 'Chicken chili', sport: 'Swimming, 1 hr' },
  '2026-12-27': { lunch: 'Lentil soup' },
  '2026-12-29': { sport: 'Cycling, 1 hr' },
}

export const sampleWeek = {
  subtitle: '28 Dec – 3 Jan · every day under 5 g salt',
  days: [
    { day: 'Mon', items: ['Oats', 'Chili', 'Chicken rice'], kcal: 2050, salt: 4.1 },
    { day: 'Tue', items: ['Oats', 'Chili', 'Lentil soup'], kcal: 1980, salt: 4.4 },
    { day: 'Wed', items: ['Eggs', 'Chicken rice', 'Chili'], kcal: 2100, salt: 4.6 },
    { day: 'Thu', items: ['Oats', 'Chicken rice', 'Salmon'], kcal: 2080, salt: 3.9 },
    { day: 'Fri', items: ['Yogurt', 'Lentil soup', 'Salmon'], kcal: 1950, salt: 4.0 },
    { day: 'Sat', items: ['Eggs', 'Chili', 'Pasta', 'swim'], kcal: 2400, salt: 4.7 },
    { day: 'Sun', items: ['Oats', 'Pasta', 'Lentil soup'], kcal: 2040, salt: 4.3 },
  ],
}

export const sampleActivities = [
  { name: 'Swimming', detail: '1 hr', kcal: 500 },
  { name: 'Walking', detail: '1 hr, brisk', kcal: 360 },
  { name: 'Cycling', detail: '1 hr, moderate', kcal: 580 },
]

export const sampleWeights = [87, 86.45, 86.2, 85.5, 85]
