/**
 * 메모 최대 글자 수. 시안 기준 20자이며 확정 전(W02-2-1a 미결 CHK-12).
 * 바꿀 때는 백엔드 RatingService.MEMO_MAX_LENGTH와 함께 바꿈. 이모지 하나는 1자로 셈
 */
export const MEMO_MAX_LENGTH = 20

/** 글자 수. 이모지처럼 두 칸을 차지하는 글자도 1자로 셈 */
export function memoLength(text: string): number {
  return Array.from(text).length
}

/** 최대 글자 수를 넘으면 앞에서부터 자름 */
export function clampMemo(text: string): string {
  const chars = Array.from(text)
  return chars.length > MEMO_MAX_LENGTH ? chars.slice(0, MEMO_MAX_LENGTH).join('') : text
}

/** 서버로 보내는 형태: 앞뒤 공백을 지우고 20자로 맞춤 */
export function normalizeMemo(text: string): string {
  return clampMemo(text.trim()).trim()
}
