export type RatingValue = 'HIGH' | 'MID' | 'LOW'

export interface CategorySummary {
  id: number
  /** 카테고리 고유 코드. 아이콘 파일 이름(/category-icons/<code>.svg)으로 씀 */
  code: string
  /** 상위 묶음 코드: ACT(활동)·PLC(장소)·FOD(음식) */
  group: string
  name: string
  totalCount: number
  ratedCount: number
}

export interface ItemWithRating {
  itemId: string
  name: string
  rating: RatingValue | null
  /** 저장된 메모. 없으면 null (이전 응답과의 호환을 위해 생략될 수도 있음) */
  memo?: string | null
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

/** 응답이 이 시간(ms) 안에 오지 않으면 실패로 처리함. 연결이 멈춰도 저장 줄이 영영 막히지 않게 함 */
export const REQUEST_TIMEOUT_MS = 15000

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetch(path, {
      ...init,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...init?.headers },
    })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new ApiError(
        response.status,
        body?.code ?? 'UNKNOWN',
        body?.message ?? '요청을 처리하지 못했어요.',
      )
    }
    return (await response.json()) as T
  } finally {
    clearTimeout(timer)
  }
}

export const getCategories = () => request<CategorySummary[]>('/api/categories')

export const getItems = (categoryId: number) =>
  request<ItemWithRating[]>(`/api/categories/${categoryId}/items`)

export const saveRating = (itemId: string, rating: RatingValue | null) =>
  request<{ itemId: string; rating: RatingValue | null }>(
    `/api/ratings/${encodeURIComponent(itemId)}`,
    { method: 'PUT', body: JSON.stringify({ rating }) },
  )

/** 메모 저장. null이나 빈 글자는 메모 삭제. keepalive는 화면이 닫히는 순간의 저장 시도용 */
export const saveMemo = (itemId: string, memo: string | null, options?: { keepalive?: boolean }) =>
  request<{ itemId: string; memo: string | null }>(
    `/api/ratings/${encodeURIComponent(itemId)}/memo`,
    { method: 'PUT', body: JSON.stringify({ memo }), keepalive: options?.keepalive },
  )
