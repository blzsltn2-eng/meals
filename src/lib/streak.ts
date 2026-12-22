import { addDays } from './dates'

/** Shorter runs don't count as a streak. */
export const MIN_STREAK = 3

export interface Streak {
  /** Days in a row up to today, or 0 if that's not a streak. */
  count: number
  /** Whether today is already part of it. Until then the streak is still alive, but not safe. */
  hasToday: boolean
  /** Every day that was part of a streak, also past ones. */
  days: Set<string>
}

/** Finds the runs of logged days. Days after today don't count yet. */
export function findStreaks(loggedDays: string[], today: string): Streak {
  const logged = [...new Set(loggedDays)].filter((day) => day <= today).sort()
  const runs: string[][] = []
  for (const day of logged) {
    const run = runs.at(-1)
    if (run && addDays(run.at(-1)!, 1) === day) run.push(day)
    else runs.push([day])
  }
  const streaks = runs.filter((run) => run.length >= MIN_STREAK)
  const lastDay = streaks.at(-1)?.at(-1)
  const alive = lastDay === today || lastDay === addDays(today, -1)
  return { count: alive ? streaks.at(-1)!.length : 0, hasToday: lastDay === today, days: new Set(streaks.flat()) }
}
