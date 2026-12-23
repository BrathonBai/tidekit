import {
  BASE_SCORES,
  CATEGORY_ORDER,
  DEFAULT_SELECTION,
  FINISHES,
  FINISH_MAP,
  NAME_ADJECTIVES,
  NAME_NOUNS,
  PARTS_BY_CATEGORY,
  PART_MAP,
  type CategoryId,
  type FinishDef,
  type PartOption,
  type ScoreKey,
  type Scores,
} from '../data/catalog'

export type Selection = Record<CategoryId, string>

export interface BuildState {
  name: string
  selection: Selection
}

export interface SavedBuild {
  id: string
  name: string
  selection: Selection
  savedAt: number
  poster?: string
}

export interface ComputedBuild {
  finish: FinishDef
  parts: PartOption[]
  price: number
  weight: number
  length: number
  capacity: number
  stats: Scores
  rawStats: Scores
  conflict: string | null
}

export const SCORE_KEYS: ScoreKey[] = ['accuracy', 'stability', 'mobility', 'endurance']

export function formatPrice(value: number): string {
  return `¥${Math.round(value).toLocaleString('zh-CN')}`
}

export function encodeCode(selection: Selection): string {
  const digits = CATEGORY_ORDER.map((category) => {
    const id = selection[category] ?? DEFAULT_SELECTION[category]
    const options = category === 'finish' ? FINISHES : PARTS_BY_CATEGORY[category]
    const index = options.findIndex((option) => option.id === id)
    return String(Math.max(0, index))
  }).join('')
  const sum = digits.split('').reduce((acc, digit, index) => acc + Number(digit) * (index + 3), 0)
  return `TK-${digits}-${sum.toString(36).toUpperCase().padStart(2, '0')}`
}

export function decodeCode(input: string): Selection | null {
  const match = input.trim().toUpperCase().match(/^TK[-\s]?(\d{11})[-\s]?([0-9A-Z]{2})$/)
  if (!match) return null
  const digits = match[1]
  const sum = digits.split('').reduce((acc, digit, index) => acc + Number(digit) * (index + 3), 0)
  const check = sum.toString(36).toUpperCase().padStart(2, '0')
  if (check !== match[2]) return null
  const next = { ...DEFAULT_SELECTION }
  for (let i = 0; i < CATEGORY_ORDER.length; i += 1) {
    const category = CATEGORY_ORDER[i]
    const options = category === 'finish' ? FINISHES : PARTS_BY_CATEGORY[category]
    const index = Number(digits[i])
    if (!Number.isInteger(index) || index < 0 || index >= options.length) return null
    next[category] = options[index].id
  }
  return next
}

export function normalizeSelection(input: unknown): Selection | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  const next = { ...DEFAULT_SELECTION }
  for (const category of CATEGORY_ORDER) {
    const id = raw[category]
    if (typeof id !== 'string') return null
    const options = category === 'finish' ? FINISHES : PARTS_BY_CATEGORY[category]
    if (!options.some((option) => option.id === id)) return null
    next[category] = id
  }
  return next
}

export function defaultState(): BuildState {
  return { name: '潮汐巡航', selection: { ...DEFAULT_SELECTION } }
}

/** Two-part structural rule: the barrel has to clear the handguard by at least 0.5″. */
export function getConflict(selection: Selection): string | null {
  const guard = PART_MAP[selection.handguard]
  const barrel = PART_MAP[selection.barrel]
  if (!guard || !barrel) return null
  const guardLength = guard.metrics?.length ?? 0
  const barrelLength = barrel.metrics?.length ?? 0
  if (barrelLength - guardLength < 0.5) {
    return `护木长 ${guardLength}″，管组仅 ${barrelLength}″，至少需要 0.5″ 的外露余量`
  }
  return null
}

export function isOptionCompatible(
  category: CategoryId,
  optionId: string,
  selection: Selection,
): { ok: boolean; reason?: string } {
  if (category !== 'handguard' && category !== 'barrel') return { ok: true }
  const next = { ...selection, [category]: optionId }
  const conflict = getConflict(next)
  if (conflict) return { ok: false, reason: conflict }
  return { ok: true }
}

export function computeBuild(selection: Selection): ComputedBuild {
  const parts = CATEGORY_ORDER
    .filter((category) => category !== 'finish')
    .map((category) => PART_MAP[selection[category]] ?? PART_MAP[DEFAULT_SELECTION[category]])
  const finish = FINISH_MAP[selection.finish] ?? FINISH_MAP[DEFAULT_SELECTION.finish]
  let price = finish.price
  let weight = 0
  const rawStats: Scores = { ...BASE_SCORES }
  for (const part of parts) {
    if (part.category === 'finish') continue
    price += part.price
    weight += part.weight
    for (const key of SCORE_KEYS) rawStats[key] += part.stats[key] ?? 0
  }
  const stats = Object.fromEntries(
    SCORE_KEYS.map((key) => [key, Math.max(18, Math.min(98, Math.round(rawStats[key])))]),
  ) as Scores
  const guard = PART_MAP[selection.handguard]
  const barrel = PART_MAP[selection.barrel]
  const stock = PART_MAP[selection.stock]
  const magazine = PART_MAP[selection.magazine]
  const barrelEnd = 540 - (barrel?.metrics?.length ?? 14.5) * 24
  const stockEnd = stock?.metrics?.stockEnd ?? 1220
  const length = Math.round((stockEnd - (barrelEnd - 78)) * 0.8)
  return {
    finish,
    parts,
    price,
    weight,
    length,
    capacity: magazine?.metrics?.capacity ?? 120,
    stats,
    rawStats,
    conflict: getConflict(selection),
  }
}

export function randomSelection(
  previous?: Selection,
  random: () => number = Math.random,
): Selection {
  const pick = <T,>(items: T[]): T => items[Math.floor(random() * items.length)]
  const next: Selection = { ...DEFAULT_SELECTION }

  next.receiver = pick(PARTS_BY_CATEGORY.receiver).id
  next.barrel = pick(PARTS_BY_CATEGORY.barrel).id
  const barrel = PART_MAP[next.barrel]
  const guardCandidates = PARTS_BY_CATEGORY.handguard.filter(
    (guard) => (barrel.metrics?.length ?? 0) - (guard.metrics?.length ?? 0) >= 0.5,
  )
  next.handguard = pick(guardCandidates).id

  const independent: CategoryId[] = ['stock', 'grip', 'magazine', 'optic', 'muzzle', 'foregrip', 'light', 'finish']
  for (const category of independent) {
    const optionIds = category === 'finish'
      ? FINISHES.map((finish) => finish.id)
      : PARTS_BY_CATEGORY[category].map((option) => option.id)
    let choice = pick(optionIds)
    if (previous && optionIds.length > 1) {
      let guardLoop = 0
      while (choice === previous[category] && guardLoop < 8) {
        choice = pick(optionIds)
        guardLoop += 1
      }
    }
    next[category] = choice
  }

  if (previous) {
    // A reroll should feel like a new idea, not one swapped part.
    const compare = (['optic', 'stock', 'handguard', 'finish'] as CategoryId[]).every(
      (category) => next[category] === previous[category],
    )
    if (compare) next.magazine = pick(PARTS_BY_CATEGORY.magazine).id
  }
  return next
}

export function randomBuildName(previousName?: string, random: () => number = Math.random): string {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const adjective = NAME_ADJECTIVES[Math.floor(random() * NAME_ADJECTIVES.length)]
    const noun = NAME_NOUNS[Math.floor(random() * NAME_NOUNS.length)]
    const name = `${adjective}${noun}`
    if (name !== previousName) return name
  }
  return '潮汐新物种'
}

export function colorForScore(score: number): string {
  if (score >= 86) return 'var(--score-high)'
  if (score >= 70) return 'var(--score-mid)'
  return 'var(--score-low)'
}
