import { Link } from 'react-router'
import './PageHeader.css'

interface PageHeaderProps {
  title: string
  description?: string
  /** 뒤로 버튼이 이동할 상위 화면. 주소로 바로 들어와도 동작하도록 방문 기록 대신 주소를 씀 */
  backTo?: string
}

function PageHeader({ title, description, backTo }: PageHeaderProps) {
  return (
    <header className="page-header">
      <title>{`${title} | 취취`}</title>
      {backTo && (
        <Link className="back" to={backTo} aria-label="뒤로">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m15 5-7 7 7 7" />
          </svg>
        </Link>
      )}
      <div>
        <h1>{title}</h1>
        {description && <p className="text-sub">{description}</p>}
      </div>
    </header>
  )
}

export default PageHeader
