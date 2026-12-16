import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, getCategories, getItems } from '../api'
import { EmptyNotice, ListSkeleton, LoadError } from '../components/Feedback'
import PageHeader from '../components/PageHeader'
import { FILTERS, type ItemFilter, RATING_LABEL, matchesFilter } from '../lib/rating'
import { useLoad } from '../lib/useLoad'
import './CategoryItemsPage.css'

/** 카테고리 하나의 항목 목록 (화면 명세 SCR-07). 평가 입력과 메모는 W03-4-1에서 추가 */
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
  const [filter, setFilter] = useState<ItemFilter>('ALL')
  const [expandedId, setExpandedId] = useState<string | null>(null)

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

  const { category, items } = state.data
  const visible = items.filter((item) => matchesFilter(item.rating, filter))

  return (
    <>
      <PageHeader
        title={category.name}
        description={`전체 ${category.totalCount}개 중 ${category.ratedCount}개 평가`}
        backTo="/checklist"
      />

      <div className="filter-chips" role="group" aria-label="평가 필터">
        {FILTERS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={option.value === filter ? 'chip selected' : 'chip'}
            aria-pressed={option.value === filter}
            onClick={() => setFilter(option.value)}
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
          {visible.map((item) => {
            const expanded = expandedId === item.itemId
            return (
              <li key={item.itemId} className="card item-row">
                <button
                  type="button"
                  className={expanded ? 'item-name expanded' : 'item-name'}
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : item.itemId)}
                >
                  {item.name}
                </button>
                {item.rating ? (
                  <span className={`rating-badge rating-${item.rating}`}>
                    <span className="visually-hidden">평가 </span>
                    {RATING_LABEL[item.rating]}
                  </span>
                ) : (
                  <span className="rating-none" role="img" aria-label="아직 평가하지 않았어요">
                    ›
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}

export default CategoryItemsPage
