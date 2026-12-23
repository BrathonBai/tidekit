import type { CategoryId } from '../data/catalog'
import type { Selection } from './build'

const EMPTY_IDS = new Set(['fg-none', 'lt-none'])

export function partThumb(optionId: string): string | null {
  if (EMPTY_IDS.has(optionId)) return null
  return `/thumbs/parts/${optionId}.png`
}

export function finishThumb(finishId: string): string {
  return `/thumbs/finishes/${finishId}.png`
}

export function schemeThumb(curatedId: string): string {
  return `/thumbs/schemes/${curatedId}.png`
}

export function categoryThumb(category: CategoryId, selection: Selection): string | null {
  if (category === 'finish') return finishThumb(selection.finish)
  return partThumb(selection[category])
}
