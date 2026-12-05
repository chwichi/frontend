export type RatingValue = 'HIGH' | 'MID' | 'LOW'

export interface CategorySummary {
  id: number
  name: string
  totalCount: number
  ratedCount: number
}

export interface ItemWithRating {
  itemId: string
  name: string
  rating: RatingValue | null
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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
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
  return response.json() as Promise<T>
}

export const getCategories = () => request<CategorySummary[]>('/api/categories')

export const getItems = (categoryId: number) =>
  request<ItemWithRating[]>(`/api/categories/${categoryId}/items`)

export const saveRating = (itemId: string, rating: RatingValue | null) =>
  request<{ itemId: string; rating: RatingValue | null }>(
    `/api/ratings/${encodeURIComponent(itemId)}`,
    { method: 'PUT', body: JSON.stringify({ rating }) },
  )
