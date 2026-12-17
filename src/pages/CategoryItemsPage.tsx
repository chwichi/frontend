import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ApiError,
  type CategorySummary,
  getCategories,
  getItems,
  type ItemWithRating,
  type RatingValue,
} from '../api'
import { EmptyNotice, ListSkeleton, LoadError } from '../components/Feedback'
import ItemRow from '../components/ItemRow'
import PageHeader from '../components/PageHeader'
import { FILTERS, type ItemFilter, matchesFilter } from '../lib/rating'
import { useItemEdits } from '../lib/useItemEdits'
import { useLoad } from '../lib/useLoad'
import './CategoryItemsPage.css'

/** 카테고리 하나의 항목 목록 (화면 명세 SCR-07). 평가 선택·메모는 W03-4-1 */
function CategoryItemsPage() {
  const { categoryId } = useParams()
  // 카테고리가 바뀌면 상태(필터·불러온 값)를 처음부터 다시 시작
  return <CategoryItems key={categoryId} categoryId={categoryId ?? ''} />
}

function NotFoundCategory() {
  return (
    <>
      <PageHeader title="체크리스트" backTo="/checklist" />
      <div className="card load-error-block">
        <p>찾을 수 없는 카테고리예요</p>
        <Link className="button secondary" to="/checklist">
          체크리스트로
        </Link>
      </div>
    </>
  )
}

function CategoryItems({ categoryId }: { categoryId: string }) {
  const id = /^\d+$/.test(categoryId) ? Number(categoryId) : null

  const load = useCallback(async () => {
    if (id === null) throw new ApiError(404, 'CATEGORY_NOT_FOUND', '')
    const [categories, items] = await Promise.all([getCategories(), getItems(id)])
    const category = categories.find((candidate) => candidate.id === id)
    if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', '')
    return { category, items }
  }, [id])
  const { state, retry } = useLoad(load)

  if (state.status === 'error') {
    if (state.error instanceof ApiError && state.error.status === 404) {
      return <NotFoundCategory />
    }
    return (
      <>
        <PageHeader title="체크리스트" backTo="/checklist" />
        <LoadError message="항목을 불러오지 못했어요." onRetry={retry} />
      </>
    )
  }

  if (state.status === 'loading') {
    return (
      <>
        <PageHeader title="체크리스트" backTo="/checklist" />
        <ListSkeleton />
      </>
    )
  }

  return <LoadedItems category={state.data.category} items={state.data.items} />
}

/** 불러온 항목 목록. 평가 선택·메모 입력과 저장을 여기서 이어 줌 */
function LoadedItems({ category, items: loadedItems }: { category: CategorySummary; items: ItemWithRating[] }) {
  const [filter, setFilter] = useState<ItemFilter>('ALL')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [pickerId, setPickerId] = useState<string | null>(null)
  // 필터를 보는 중에 평가를 바꾼 항목은 필터를 바꿀 때까지 그대로 둠(눌렀을 때 줄이 사라져 화면이 튀지 않게)
  const [pinnedIds, setPinnedIds] = useState<string[]>([])
  // 고르거나 Esc로 닫은 뒤 포커스를 돌려줄 항목. 바깥을 눌러 닫을 때는 누른 곳으로 포커스가 가므로 돌려주지 않음
  const focusBadgeOf = useRef<string | null>(null)
  const { items, failures, slow, changeRating, changeMemo, setDraft, retry } = useItemEdits(loadedItems)

  // 선택지가 열려 있을 때 그 바깥을 누르거나 Esc를 누르면 값을 바꾸지 않고 닫음
  useEffect(() => {
    if (pickerId === null) return
    const onPointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-rating-picker]')) {
        setPickerId(null)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        focusBadgeOf.current = pickerId
        setPickerId(null)
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [pickerId])

  // 선택지가 닫힌 뒤 선택지 버튼이 사라지므로, 포커스를 그 항목의 평가 칸으로 돌려줌
  useEffect(() => {
    const itemId = focusBadgeOf.current
    if (pickerId !== null || itemId === null) return
    focusBadgeOf.current = null
    const badges = document.querySelectorAll<HTMLElement>('[data-rating-badge]')
    Array.from(badges)
      .find((badge) => badge.dataset.ratingBadge === itemId)
      ?.focus()
  }, [pickerId])

  const ratedCount = items.filter((item) => item.rating !== null).length
  const visible = items.filter(
    (item) => matchesFilter(item.rating, filter) || pinnedIds.includes(item.itemId),
  )

  const pick = (itemId: string, rating: RatingValue | null) => {
    focusBadgeOf.current = itemId
    setPickerId(null)
    setPinnedIds((ids) => (ids.includes(itemId) ? ids : [...ids, itemId]))
    void changeRating(itemId, rating)
  }

  return (
    <>
      <PageHeader
        title={category.name}
        description={`전체 ${category.totalCount}개 중 ${ratedCount}개 평가`}
        backTo={`/checklist/group/${category.group}`}
      />

      <div className="filter-chips" role="group" aria-label="평가 필터">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={option.value === filter ? 'chip selected' : 'chip'}
            aria-pressed={option.value === filter}
            onClick={() => {
              setFilter(option.value)
              setPinnedIds([])
            }}
          >
            {option.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <EmptyNotice>이 카테고리에는 아직 항목이 없어요</EmptyNotice>
      ) : visible.length === 0 ? (
        <EmptyNotice>해당하는 항목이 없어요</EmptyNotice>
      ) : (
        <ul className="item-list">
          {visible.map((item) => (
            <ItemRow
              key={item.itemId}
              item={item}
              expanded={expandedId === item.itemId}
              pickerOpen={pickerId === item.itemId}
              failure={failures[item.itemId]}
              savingRating={Boolean(slow[item.itemId]?.rating)}
              savingMemo={Boolean(slow[item.itemId]?.memo)}
              onToggleExpand={() => setExpandedId(expandedId === item.itemId ? null : item.itemId)}
              onOpenPicker={() => setPickerId(item.itemId)}
              onPick={(rating) => pick(item.itemId, rating)}
              onMemoDraft={(text) => setDraft(item.itemId, text)}
              onCommitMemo={(text, keepalive) => changeMemo(item.itemId, text, keepalive)}
              onRetry={() => retry(item.itemId)}
            />
          ))}
        </ul>
      )}
    </>
  )
}

export default CategoryItemsPage
