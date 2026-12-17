import type { RouteObject } from 'react-router'
import RootLayout, { type RouteHandle } from './layouts/RootLayout'
import CategoryItemsPage from './pages/CategoryItemsPage'
import ChecklistGroupPage from './pages/ChecklistGroupPage'
import ChecklistPage from './pages/ChecklistPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MyPage from './pages/MyPage'
import NotFoundPage from './pages/NotFoundPage'
import ReportHistoryPage from './pages/ReportHistoryPage'
import ReportPage from './pages/ReportPage'
import RouteErrorPage from './pages/RouteErrorPage'
import SettingsPage from './pages/SettingsPage'

const noTabs: RouteHandle = { hideTabs: true }

export const routes: RouteObject[] = [
  {
    Component: RootLayout,
    ErrorBoundary: RouteErrorPage,
    children: [
      { path: '/', Component: HomePage },
      { path: '/checklist', Component: ChecklistPage },
      { path: '/checklist/group/:group', Component: ChecklistGroupPage },
      { path: '/checklist/:categoryId', Component: CategoryItemsPage },
      { path: '/report', Component: ReportPage },
      { path: '/report/history', Component: ReportHistoryPage },
      { path: '/me', Component: MyPage },
      { path: '/me/settings', Component: SettingsPage },
      { path: '/login', Component: LoginPage, handle: noTabs },
      { path: '*', Component: NotFoundPage, handle: noTabs },
    ],
  },
]
