import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from './routes'

function openAt(...history: string[]) {
  const router = createMemoryRouter(routes, { initialEntries: history })
  render(<RouterProvider router={router} />)
  return router
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name })
const tabBar = () => screen.queryByRole('navigation', { name: '주요 메뉴' })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
  // 체크리스트 화면이 부르는 서버 응답
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]', { status: 200 })),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('주소로 바로 들어가기', () => {
  it.each([
    ['/', '홈', '홈'],
    ['/checklist', '취향 체크리스트', '취향'],
    ['/report', '레포트', '레포트'],
    ['/report/history', '지난 레포트', '레포트'],
    ['/me', '마이', '마이'],
    ['/me/settings', '설정', '마이'],
  ])('%s → %s 화면, %s 탭 강조', async (path, heading, tab) => {
    openAt(path)
    await title(heading)
    const current = screen.getAllByRole('link', { current: 'page' })
    expect(current.map((link) => link.textContent)).toEqual([tab])
  })

  it.each([
    ['/login', '로그인'],
    ['/nope', '찾을 수 없는 화면이에요'],
    ['/report/nope', '찾을 수 없는 화면이에요'],
  ])('%s → %s 화면, 하단 탭 없음', async (path, heading) => {
    openAt(path)
    await title(heading)
    expect(tabBar()).toBeNull()
  })
})

describe('화면 이동', () => {
  it('탭을 누르면 이동하고 브라우저 뒤로가기로 돌아온다', async () => {
    const router = openAt('/')
    fireEvent.click(await screen.findByRole('link', { name: '레포트' }))
    await title('레포트')
    await router.navigate(-1)
    await title('홈')
  })

  it('하위 화면에 주소로 들어와도 뒤로 버튼으로 상위 화면에 간다', async () => {
    openAt('/me/settings')
    fireEvent.click(await screen.findByRole('link', { name: '뒤로' }))
    await title('마이')
  })

  it('없는 주소에서 홈으로 갈 수 있다', async () => {
    openAt('/nope')
    fireEvent.click(await screen.findByRole('link', { name: '홈으로' }))
    await title('홈')
    expect(tabBar()).not.toBeNull()
  })
})

describe('예상 못 한 오류', () => {
  it('화면을 그리다 오류가 나면 기본 오류 화면 대신 안내와 홈으로 가는 길을 보여준다', async () => {
    function Boom(): never {
      throw new Error('내부 사정 abc')
    }
    const [layout] = routes
    const router = createMemoryRouter(
      [
        {
          Component: layout.Component,
          ErrorBoundary: layout.ErrorBoundary,
          children: [...(layout.children ?? []), { path: '/boom', Component: Boom }],
        },
      ],
      { initialEntries: ['/boom'] },
    )
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(<RouterProvider router={router} />)

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText(/오류가 났어요/)).toBeTruthy()
    expect(screen.queryByText(/내부 사정/)).toBeNull()
    expect(screen.getByRole('link', { name: '홈으로' }).getAttribute('href')).toBe('/')
    expect(screen.getByRole('button', { name: '새로고침' })).toBeTruthy()
    expect(logged).toHaveBeenCalled()
    logged.mockRestore()
  })
})
