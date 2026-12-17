import type { CategorySummary } from '../api'

/** 상위 묶음. 코드는 서버의 category.group_code와 같고, 순서는 화면에 보이는 순서 */
export const GROUPS = [
  { code: 'ACT', name: '활동' },
  { code: 'PLC', name: '장소' },
  { code: 'FOD', name: '음식' },
] as const

export interface CategoryGroup {
  code: string
  name: string
  categories: CategorySummary[]
}

/** 카테고리를 상위 묶음별로 나눔. 카테고리가 없는 묶음은 뺌. 모르는 코드는 '기타'로 뒤에 붙임 */
export function groupCategories(categories: CategorySummary[]): CategoryGroup[] {
  const known = GROUPS.map((group) => ({
    code: group.code as string,
    name: group.name as string,
    categories: categories.filter((category) => category.group === group.code),
  }))
  const knownCodes = new Set<string>(GROUPS.map((group) => group.code))
  const others = new Map<string, CategorySummary[]>()
  for (const category of categories) {
    if (knownCodes.has(category.group)) continue
    others.set(category.group, [...(others.get(category.group) ?? []), category])
  }
  const extra = [...others].map(([code, list]) => ({ code, name: '기타', categories: list }))
  return [...known, ...extra].filter((group) => group.categories.length > 0)
}
