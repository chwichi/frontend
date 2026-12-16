import type { RatingValue } from '../api'

export const RATING_LABEL: Record<RatingValue, string> = {
  HIGH: '상',
  MID: '중',
  LOW: '하',
}

/** 필터 칩. 'ALL' 전체, 'NONE' 미평가 */
export type ItemFilter = 'ALL' | 'NONE' | RatingValue

export const FILTERS: { value: ItemFilter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'NONE', label: '미평가' },
  { value: 'HIGH', label: RATING_LABEL.HIGH },
  { value: 'MID', label: RATING_LABEL.MID },
  { value: 'LOW', label: RATING_LABEL.LOW },
]

export function matchesFilter(rating: RatingValue | null, filter: ItemFilter): boolean {
  if (filter === 'ALL') return true
  if (filter === 'NONE') return rating === null
  return rating === filter
}
