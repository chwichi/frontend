import type { ReactNode } from 'react'
import { NavLink } from 'react-router'

const TABS: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/', label: '홈', icon: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /> },
  {
    to: '/checklist',
    label: '체크리스트',
    icon: <path d="m4 7 2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7" />,
  },
  { to: '/report', label: '레포트', icon: <path d="M6 20v-6M12 20V4M18 20V10" /> },
  {
    to: '/me',
    label: '마이',
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M5 20a7 7 0 0 1 14 0" />
      </>
    ),
  },
]

function TabBar() {
  return (
    <nav className="tab-bar" aria-label="주요 메뉴">
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className="tab">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {tab.icon}
          </svg>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}

export default TabBar
