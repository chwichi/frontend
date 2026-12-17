import { Link, useParams } from 'react-router'
import { getCategories } from '../api'
import CategoryIcon from '../components/CategoryIcon'
import { EmptyNotice, ListSkeleton, LoadError } from '../components/Feedback'
import PageHeader from '../components/PageHeader'
import { groupCategories } from '../lib/groups'
import { percent, summarize } from '../lib/progress'
import { useLoad } from '../lib/useLoad'
import './ChecklistPage.css'

/** 상위 묶음(활동·장소·음식) 하나의 카테고리 목록 */
function ChecklistGroupPage() {
  const { group } = useParams()
  const { state, retry } = useLoad(getCategories)

  if (state.status === 'loading') {
    return (
      <>
        <PageHeader title="체크리스트" backTo="/checklist" />
        <div className="checklist-stack">
          <ListSkeleton />
        </div>
      </>
    )
  }

  if (state.status === 'error') {
    return (
      <>
        <PageHeader title="체크리스트" backTo="/checklist" />
        <div className="checklist-stack">
          <LoadError message="카테고리를 불러오지 못했어요." onRetry={retry} />
        </div>
      </>
    )
  }

  const current = groupCategories(state.data).find((candidate) => candidate.code === group)
  if (!current) {
    return (
      <>
        <PageHeader title="체크리스트" backTo="/checklist" />
        <div className="checklist-stack">
          <EmptyNotice>찾을 수 없는 묶음이에요</EmptyNotice>
          <Link className="button secondary" to="/checklist">
            체크리스트로
          </Link>
        </div>
      </>
    )
  }

  const total = summarize(current.categories)
  return (
    <>
      <PageHeader
        title={current.name}
        description={`전체 ${total.total}개 중 ${total.rated}개 평가 · ${total.percent}%`}
        backTo="/checklist"
      />
      <div className="checklist-stack">
        <ul className="category-list">
          {current.categories.map((category) => (
            <li key={category.id}>
              <Link className="card category-card" to={`/checklist/${category.id}`}>
                <CategoryIcon file={category.code} />
                <span className="category-text">
                  <span className="card-title">{category.name}</span>
                  <span className="text-sub">
                    전체 {category.totalCount}개 중 {category.ratedCount}개 평가
                  </span>
                </span>
                <span className="progress-badge">
                  {percent(category.ratedCount, category.totalCount)}%
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

export default ChecklistGroupPage
