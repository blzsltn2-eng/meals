import { useLiveQuery } from 'dexie-react-hooks'
import { currentTarget, type Target } from '../lib/target'
import { db, type Settings, type Weight } from './db'
import { getSettings } from './settings'

export interface Body {
  settings: Settings
  /** Oldest first. */
  weights: Weight[]
  weightKg: number | null
  target: Target
}

/** The one place that works out the target; every screen gets it from here. */
export async function getBody(): Promise<Body> {
  const [settings, weights] = await Promise.all([getSettings(), db.weights.orderBy('date').toArray()])
  const weightKg = weights.at(-1)?.kg ?? null
  return { settings, weights, weightKg, target: currentTarget(settings, weightKg, new Date().getFullYear()) }
}

export const useBody = () => useLiveQuery(getBody)

export const saveWeight = (weight: Weight) => db.weights.put(weight)
export const removeWeight = (date: string) => db.weights.delete(date)
