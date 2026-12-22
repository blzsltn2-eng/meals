import type { Meal } from '../db/db'

/**
 * Builds a week of meals. There are far too many combinations to try them all, so
 * we give every week a "cost" (lower is better), start with a random week and keep
 * making small changes. Good changes stay; bad ones are sometimes accepted early on,
 * which stops us getting stuck on the first decent answer (simulated annealing).
 */
export interface Candidate {
  id: string
  /** Per portion. */
  kcal: number
  /** Per portion, in grams; the known part if some of it is unknown. */
  salt: number
  suits: Meal[]
  /** Portions one round of cooking makes. */
  portions: number
  /** Cooked portions still available for this week. */
  left: number
}

export interface Slot {
  meal: Meal
  recipeId: string
  amount: number
}

export interface PlanDay {
  /** Calorie target, plus the credit expected from planned sport. */
  target: number
  /** Meals planned by hand. They are never replaced, but their calories and salt count. */
  kept: { meal: Meal; recipeId: string | null; amount: number; kcal: number; salt: number }[]
}

const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks']

/** Roughly how much of a day each meal is, to leave room for meals you don't plan. */
const SHARES: Record<Meal, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snacks: 0.1 }

/** The part of the day's calories and salt that the plan may use. Meals that are left out and not planned by hand keep their share. */
export const shareOfDay = (day: PlanDay, meals: Meal[]): number =>
  MEALS.reduce((rest, meal) => (meals.includes(meal) || day.kept.some((kept) => kept.meal === meal) ? rest : rest - SHARES[meal]), 1)

interface Input {
  candidates: Candidate[]
  days: PlanDay[]
  saltLimit: number
  /** Meals to plan; all of them if left out. */
  meals?: Meal[]
  /** The same seed gives the same week, which makes this testable. */
  seed: number
  /** Days that must stay exactly like this (locked). */
  fixed?: (Slot[] | undefined)[]
  /** Swap: a day that should come out different. */
  avoid?: { day: number; slots: Slot[] }
}

const STEPS = 5000
const ROUNDS = 3

function randomFrom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function planWeek({ candidates, days, saltLimit, meals = MEALS, seed, fixed = [], avoid }: Input): Slot[][] {
  const random = randomFrom(seed)
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]!
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]))
  const forMeal = Object.fromEntries(
    MEALS.map((meal) => [meal, candidates.filter((candidate) => candidate.suits.includes(meal))]),
  ) as Record<Meal, Candidate[]>

  const shares = days.map((day) => shareOfDay(day, meals))

  // The places we may fill: not on locked days, and not where something is planned already.
  const open = days.flatMap((day, index) =>
    fixed[index] ? [] : meals
      .filter((meal) => forMeal[meal].length > 0 && !day.kept.some((kept) => kept.meal === meal))
      .map((meal) => ({ day: index, meal })))

  const choose = (meal: Meal): Slot => ({
    meal,
    recipeId: pick(forMeal[meal]).id,
    amount: meal === 'snacks' ? pick([0, 1, 1, 2]) : pick([1, 1, 1, 1.5, 2]),
  })

  function cost(slots: Slot[]): number {
    let total = 0
    const used = new Map<string, { portions: number; days: Set<number>; firstDay: number }>()
    const use = (id: string, amount: number, day: number) => {
      const entry = used.get(id) ?? { portions: 0, days: new Set<number>(), firstDay: day }
      if (entry.days.has(day)) total += 10 // the same dish twice on one day
      entry.portions += amount
      entry.days.add(day)
      entry.firstDay = Math.min(entry.firstDay, day)
      used.set(id, entry)
    }

    const perDay = days.map((_, index) => [...(fixed[index] ?? [])])
    open.forEach((place, index) => {
      const slot = slots[index]!
      if (slot.amount > 0) perDay[place.day]!.push(slot)
    })

    perDay.forEach((list, index) => {
      const day = days[index]!
      let kcal = 0
      let salt = 0
      for (const kept of day.kept) {
        kcal += kept.kcal
        salt += kept.salt
        if (kept.recipeId) use(kept.recipeId, kept.amount, index)
      }
      for (const slot of list) {
        const recipe = byId.get(slot.recipeId)
        if (!recipe) continue
        kcal += recipe.kcal * slot.amount
        salt += recipe.salt * slot.amount
        total += Math.abs(slot.amount - 1) * 0.5 // whole portions are easier
        use(slot.recipeId, slot.amount, index)
      }
      const share = shares[index]!
      const target = day.target * share
      const off = target > 0 ? (kcal - target) / target : 0
      total += 200 * off * off + Math.max(0, off - 0.05) * 60 // being over is worse than under
      if (salt > saltLimit * share) total += 30 + 40 * (salt / (saltLimit * share) - 1)
    })

    for (const candidate of candidates) {
      const entry = used.get(candidate.id)
      const portions = entry?.portions ?? 0
      if (entry && entry.days.size > 3) total += 2 * (entry.days.size - 3) ** 2 // variety
      total += Math.max(0, candidate.left - portions) * 3 // cooked food that would go to waste
      if (entry && candidate.left > 0) total += entry.firstDay * 0.5 // eat leftovers early in the week
      const toCook = Math.max(0, portions - candidate.left)
      const batches = Math.ceil(toCook / candidate.portions - 1e-9)
      total += batches + (batches * candidate.portions - toCook) * 0.8 // cooking and new leftovers
    }

    if (avoid) {
      open.forEach((place, index) => {
        const before = avoid.slots.find((slot) => slot.meal === place.meal)
        if (place.day === avoid.day && before && slots[index]!.amount > 0 && before.recipeId === slots[index]!.recipeId) total += 15
      })
    }
    return total
  }

  let best: Slot[] = []
  let bestCost = Infinity
  for (let round = 0; round < ROUNDS && open.length > 0; round++) {
    let current = open.map((place) => choose(place.meal))
    let currentCost = cost(current)
    if (currentCost < bestCost) [best, bestCost] = [current, currentCost]
    for (let step = 0; step < STEPS; step++) {
      const heat = 12 * (0.005 ** (step / STEPS))
      const index = Math.floor(random() * open.length)
      const next = current.slice()
      next[index] = choose(open[index]!.meal)
      const nextCost = cost(next)
      if (nextCost <= currentCost || random() < Math.exp((currentCost - nextCost) / heat)) {
        current = next
        currentCost = nextCost
        if (nextCost < bestCost) [best, bestCost] = [next, nextCost]
      }
    }
  }

  return days.map((_, day) => fixed[day] ?? best.filter((slot, index) => open[index]!.day === day && slot.amount > 0))
}
