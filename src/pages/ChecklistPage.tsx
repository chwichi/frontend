import { useState } from 'react'
import { Link } from 'react-router'
import { getCategories } from '../api'
import { EmptyNotice, ListSkeleton, LoadError } from '../components/Feedback'
import GuideCard from '../components/GuideCard'
import PageHeader from '../components/PageHeader'
import { percent, summarize } from '../lib/progress'
import { useLoad } from '../lib/useLoad'
import './ChecklistPage.css'

/** 카테고리 그림. 글자 없이 그림만 있고, 파일이 없는 카테고리는 아무것도 그리지 않음 */
function CategoryIcon({ code }: { code: string }) {
  const [missing, setMissing] = useState(false)
  if (missing) return null
  return (
    <img
      className="category-icon"
      src={`/category-icons/${code}.svg`}
      alt=""
      width={44}
      height={44}
      onError={() => setMissing(true)}
    />
  )
}

/** 체크리스트 탭의 첫 화면: 카테고리 목록과 완료율 (화면 명세 SCR-06) */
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
            {state.data.map((category) => (
              <li key={category.id}>
                <Link className="card category-card" to={`/checklist/${category.id}`}>
                  <CategoryIcon code={category.code} />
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
        )}
      </div>
    </>
  )
}

export default ChecklistPage
