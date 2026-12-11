import { Link } from 'react-router'
import ComingSoon from '../components/ComingSoon'
import PageHeader from '../components/PageHeader'

function MyPage() {
  return (
    <>
      <PageHeader title="마이" />
      <ComingSoon text="내 정보와 코인을 준비하고 있어요." />
      <p style={{ marginTop: 'var(--space-4)' }}>
        <Link className="button secondary" to="/me/settings">
          설정
        </Link>
      </p>
    </>
  )
}

export default MyPage
