import { useCallback, useEffect, useState } from 'react'
import {
  type CategorySummary,
  type ItemWithRating,
  type RatingValue,
  getCategories,
  getItems,
  saveRating,
} from './api'
import './App.css'

// W02-4-1 연결 검증용 화면 (웹 → Spring → DB 샘플 저장·조회). 실제 화면은 W03에서 구현
const RATING_OPTIONS: { value: RatingValue; label: string }[] = [
  { value: 'HIGH', label: '상' },
  { value: 'MID', label: '중' },
  { value: 'LOW', label: '하' },
]

function App() {
  const [categories, setCategories] = useState<CategorySummary[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [items, setItems] = useState<ItemWithRating[]>([])
  const [error, setError] = useState<string | null>(null)
  const [savingItemId, setSavingItemId] = useState<string | null>(null)

  const loadCategories = useCallback(async () => {
    try {
      const data = await getCategories()
      setCategories(data)
      setSelectedId((current) => current ?? data[0]?.id ?? null)
    } catch {
      setError('카테고리를 불러오지 못했어요.')
    }
  }, [])

  useEffect(() => {
    // 첫 화면 진입 시 카테고리 목록을 서버에서 불러옴
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadCategories()
  }, [loadCategories])

  useEffect(() => {
    if (selectedId === null) return
    let cancelled = false
    getItems(selectedId)
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch(() => {
        if (!cancelled) setError('항목을 불러오지 못했어요.')
      })
    return () => {
      cancelled = true
    }
  }, [selectedId])

  async function handleRate(item: ItemWithRating, value: RatingValue) {
    // 같은 값을 다시 누르면 평가 해제(null)
    const next = item.rating === value ? null : value
    const previous = item.rating
    setError(null)
    setSavingItemId(item.itemId)
    setItems((list) =>
      list.map((it) => (it.itemId === item.itemId ? { ...it, rating: next } : it)),
    )
    try {
      await saveRating(item.itemId, next)
      await loadCategories()
    } catch {
      // 저장 실패 시 화면 값을 원래대로 되돌리고 안내
      setItems((list) =>
        list.map((it) => (it.itemId === item.itemId ? { ...it, rating: previous } : it)),
      )
      setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setSavingItemId(null)
    }
  }

  return (
    <main className="page">
      <h1>평가 저장 연결 확인</h1>
      <p className="note">W02-4-1 샘플 화면 · 테스트 회원 1명 고정</p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <nav className="categories" aria-label="카테고리">
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className={category.id === selectedId ? 'category selected' : 'category'}
            aria-pressed={category.id === selectedId}
            onClick={() => setSelectedId(category.id)}
          >
            {category.name}
            <span className="count">
              {category.ratedCount}/{category.totalCount}
            </span>
          </button>
        ))}
      </nav>

      <ul className="items">
        {items.map((item) => (
          <li key={item.itemId} className="item">
            <span className="item-name">{item.name}</span>
            <span className="ratings" role="group" aria-label={`${item.name} 평가`}>
              {RATING_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={item.rating === option.value ? 'rating selected' : 'rating'}
                  aria-pressed={item.rating === option.value}
                  disabled={savingItemId === item.itemId}
                  onClick={() => handleRate(item, option.value)}
                >
                  {option.label}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App
