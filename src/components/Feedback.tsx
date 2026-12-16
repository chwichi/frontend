import { useEffect, useState } from 'react'
import './Feedback.css'

/** 목록 자리 스켈레톤. 0.3초 이내에 끝나면 깜빡이지 않도록 그 뒤에 보여줌 (화면 명세 SCR-16) */
export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div role="status" aria-label="불러오는 중" aria-busy="true" className="skeleton-list">
      {visible &&
        Array.from({ length: rows }, (_, index) => <div key={index} className="skeleton-row" />)}
    </div>
  )
}

/** 조회 실패 안내. 빈 결과와 구분해서 다시 시도를 제공 */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="card load-error" role="alert">
      <p>{message}</p>
      <button type="button" className="button secondary" onClick={onRetry}>
        다시 시도
      </button>
    </div>
  )
}

/** 데이터가 없을 때의 안내 */
export function EmptyNotice({ children }: { children: string }) {
  return <p className="card empty-notice">{children}</p>
}
