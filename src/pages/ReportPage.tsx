import { Link } from 'react-router'
import ComingSoon from '../components/ComingSoon'
import PageHeader from '../components/PageHeader'

function ReportPage() {
  return (
    <>
      <PageHeader title="레포트" description="지금까지 기록한 취향을 돌아봐요" />
      <ComingSoon text="레포트를 준비하고 있어요." />
      <p style={{ marginTop: 'var(--space-4)' }}>
        <Link className="button secondary" to="/report/history">
          지난 레포트 보기
        </Link>
      </p>
    </>
  )
}

export default ReportPage
