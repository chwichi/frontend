import { Link } from 'react-router'
import PageHeader from '../components/PageHeader'

function NotFoundPage() {
  return (
    <>
      <PageHeader title="찾을 수 없는 화면이에요" />
      <Link className="button" to="/">
        홈으로
      </Link>
    </>
  )
}

export default NotFoundPage
