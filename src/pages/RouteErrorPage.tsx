import { useEffect } from 'react'
import { Link, useRouteError } from 'react-router'
import PageHeader from '../components/PageHeader'

/** 화면을 그리다 예상 못 한 오류가 났을 때 보여주는 최상위 오류 화면. 기술적인 내용은 화면에 보이지 않고 콘솔에만 남김 */
function RouteErrorPage() {
  const error = useRouteError()

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <main className="page-area">
      <PageHeader title="문제가 생겼어요" />
      <div className="card load-error-block" role="alert">
        <p>화면을 보여주는 중에 오류가 났어요. 새로고침해도 같으면 홈으로 돌아가 주세요.</p>
        <button type="button" className="button secondary" onClick={() => window.location.reload()}>
          새로고침
        </button>
        <Link className="button" to="/">
          홈으로
        </Link>
      </div>
    </main>
  )
}

export default RouteErrorPage
