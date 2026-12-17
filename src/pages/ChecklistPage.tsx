import { Link } from 'react-router'
import { getCategories } from '../api'
import CategoryIcon from '../components/CategoryIcon'
import { EmptyNotice, ListSkeleton, LoadError } from '../components/Feedback'
import GuideCard from '../components/GuideCard'
import PageHeader from '../components/PageHeader'
import { groupCategories } from '../lib/groups'
import { summarize } from '../lib/progress'
import { useLoad } from '../lib/useLoad'
import './ChecklistPage.css'

/** 체크리스트 탭의 첫 화면: 상위 묶음(활동·장소·음식)과 완료율 (화면 명세 SCR-06) */
function ChecklistPage() {
  const { state, retry } = useLoad(getCategories)

  const description =
    state.status === 'ready' && state.data.length > 0
      ? (() => {
          const total = summarize(state.data)
          return `지금까지 ${total.rated}개를 평가했어요 · 전체 ${total.percent}%`
        })()
      : undefined

  return (
    <>
      <PageHeader title="취향 체크리스트" description={description} />
      <div className="checklist-stack">
        <GuideCard />

        {state.status === 'loading' && <ListSkeleton />}

        {state.status === 'error' && (
          <LoadError message="카테고리를 불러오지 못했어요." onRetry={retry} />
        )}

        {state.status === 'ready' && state.data.length === 0 && (
          <EmptyNotice>아직 준비된 카테고리가 없어요</EmptyNotice>
        )}

        {state.status === 'ready' && state.data.length > 0 && (
          <ul className="category-list">
            {groupCategories(state.data).map((group) => {
              const total = summarize(group.categories)
              return (
                <li key={group.code}>
                  <Link className="card category-card" to={`/checklist/group/${group.code}`}>
                    <CategoryIcon file={`G-${group.code}`} />
                    <span className="category-text">
                      <span className="card-title">{group.name}</span>
                      <span className="text-sub">
                        {group.categories.length}개 분야 · 전체 {total.total}개 중 {total.rated}개 평가
                      </span>
                    </span>
                    <span className="progress-badge">{total.percent}%</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </>
  )
}

export default ChecklistPage
