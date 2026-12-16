import type { CategorySummary } from '../api'

/**
 * 완료 퍼센트 = 평가한 수 / 전체 수. 소수는 내림이라 100%는 전부 평가했을 때만 나옴.
 * 대상이 0개면 0%
 */
export function percent(rated: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(100, Math.max(0, Math.floor((rated * 100) / total)))
}

/** 전체 퍼센트는 카테고리 퍼센트의 평균이 아니라 전체 평가 수 / 전체 항목 수 */
export function summarize(categories: CategorySummary[]) {
  const rated = categories.reduce((sum, category) => sum + category.ratedCount, 0)
  const total = categories.reduce((sum, category) => sum + category.totalCount, 0)
  return { rated, total, percent: percent(rated, total) }
}
