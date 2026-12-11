import { Outlet, ScrollRestoration, useMatches } from 'react-router'
import TabBar from './TabBar'
import './layout.css'

export interface RouteHandle {
  hideTabs?: boolean
}

/** 모든 화면의 공통 틀. 로그인·없는 주소 화면에는 하단 탭을 보여주지 않음 */
function RootLayout() {
  const matches = useMatches()
  const hideTabs = matches.some((match) => (match.handle as RouteHandle | undefined)?.hideTabs)

  return (
    <>
      <main className={hideTabs ? 'page-area' : 'page-area with-tabs'}>
        <Outlet />
      </main>
      {!hideTabs && <TabBar />}
      <ScrollRestoration />
    </>
  )
}

export default RootLayout
