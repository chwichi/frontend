import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CategorySummary, ItemWithRating } from './api'
import { percent, summarize } from './lib/progress'
import { routes } from './routes'

const CATEGORIES: CategorySummary[] = [
  { id: 1, code: 'C-ACT-01', group: 'ACT', name: '창작·감상 활동', totalCount: 3, ratedCount: 1 },
  { id: 2, code: 'C-FOD-01', group: 'FOD', name: '음식', totalCount: 2, ratedCount: 0 },
]

const ITEMS: Record<number, ItemWithRating[]> = {
  1: [
    { itemId: 'ACT-001', name: '소설 읽기', rating: 'HIGH' },
    { itemId: 'ACT-002', name: '그림 그리기', rating: null },
    { itemId: 'ACT-003', name: '방탈출', rating: null },
  ],
  2: [
    { itemId: 'FOOD-001', name: '마라탕 먹기', rating: null },
    { itemId: 'FOOD-002', name: '직접 빵 굽기', rating: null },
  ],
}

type Handler = (url: string) => Response | Promise<Response>

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status })
}

/** 주소별로 서버 응답을 흉내 냄 */
function mockServer(overrides: Partial<Record<'categories' | 'items', Handler>> = {}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url === '/api/categories') {
      return overrides.categories ? overrides.categories(url) : json(CATEGORIES)
    }
    const match = url.match(/^\/api\/categories\/(\d+)\/items$/)
    if (match) {
      if (overrides.items) return overrides.items(url)
      const items = ITEMS[Number(match[1])]
      return items
        ? json(items)
        : json({ code: 'CATEGORY_NOT_FOUND', message: '카테고리를 찾을 수 없습니다.' }, 404)
    }
    return json({}, 404)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function openAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('완료 퍼센트 계산', () => {
  it('평가 수 / 전체 수이고 소수는 내린다', () => {
    expect(percent(0, 5)).toBe(0)
    expect(percent(1, 3)).toBe(33)
    expect(percent(2, 3)).toBe(66)
    expect(percent(299, 300)).toBe(99)
    expect(percent(3, 3)).toBe(100)
  })

  it('대상이 0개면 0%', () => {
    expect(percent(0, 0)).toBe(0)
  })

  it('전체는 카테고리 퍼센트의 평균이 아니라 전체 합으로 계산한다', () => {
    // 1/3(33%)과 0/2(0%)의 평균은 16%이지만, 전체는 1/5 = 20%
    expect(summarize(CATEGORIES)).toEqual({ rated: 1, total: 5, percent: 20 })
  })
})

describe('카테고리 목록 (SCR-06)', () => {
  it('상위 묶음(활동·장소·음식)별 평가 수와 완료 퍼센트, 전체 요약을 보여준다', async () => {
    mockServer()
    openAt('/checklist')

    await heading('취향 체크리스트')
    expect(await screen.findByText('지금까지 1개를 평가했어요 · 전체 20%')).toBeTruthy()

    const first = await screen.findByRole('link', { name: /활동/ })
    expect(within(first).getByText('1개 분야 · 전체 3개 중 1개 평가')).toBeTruthy()
    expect(within(first).getByText('33%')).toBeTruthy()
    const second = screen.getByRole('link', { name: /음식/ })
    expect(within(second).getByText('0%')).toBeTruthy()
    // 카테고리가 없는 묶음(장소)은 보이지 않음
    expect(screen.queryByRole('link', { name: /장소/ })).toBeNull()
  })

  it('묶음을 열면 그 안의 카테고리(분야) 목록과 묶음 합계를 보여준다', async () => {
    mockServer()
    openAt('/checklist/group/ACT')

    await heading('활동')
    expect(await screen.findByText('전체 3개 중 1개 평가 · 33%')).toBeTruthy()
    const category = screen.getByRole('link', { name: /창작·감상 활동/ })
    expect(within(category).getByText('전체 3개 중 1개 평가')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /음식/ })).toBeNull()
  })

  it('없는 묶음 주소는 찾을 수 없다고 알리고 체크리스트로 돌아갈 수 있다', async () => {
    mockServer()
    openAt('/checklist/group/NOPE')
    expect(await screen.findByText('찾을 수 없는 묶음이에요')).toBeTruthy()
    expect(screen.getByRole('link', { name: '체크리스트로' }).getAttribute('href')).toBe('/checklist')
  })

  it('묶음·카테고리 그림은 코드로 찾고, 읽어 줄 글자 없이 장식으로만 둔다', async () => {
    mockServer()
    openAt('/checklist')
    const group = await screen.findByRole('link', { name: /활동/ })
    expect(group.querySelector('img')?.getAttribute('src')).toBe('/category-icons/G-ACT.svg')

    cleanup()
    openAt('/checklist/group/ACT')
    const first = await screen.findByRole('link', { name: /창작·감상 활동/ })
    const icon = first.querySelector('img')
    expect(icon?.getAttribute('src')).toBe('/category-icons/C-ACT-01.svg')
    expect(icon?.getAttribute('alt')).toBe('')

    // 그림 파일이 없어도 이름·진행률은 그대로 보임
    fireEvent.error(icon as HTMLImageElement)
    expect(first.querySelector('img')).toBeNull()
    expect(within(first).getByText('33%')).toBeTruthy()
  })

  it('평가 안내 카드를 항상 보여준다', async () => {
    mockServer()
    openAt('/checklist')
    expect(await screen.findByText('기분이 좋아지거나 스트레스가 풀렸어요')).toBeTruthy()
    expect(screen.getByText("경험하지 않은 항목의 '하'는 권장하지 않아요")).toBeTruthy()
  })

  it('평가가 0개여도 별도 빈 화면 없이 0%로 보여준다', async () => {
    mockServer({
      categories: () => json([{ id: 1, code: 'C-FOD-01', group: 'FOD', name: '음식', totalCount: 2, ratedCount: 0 }]),
    })
    openAt('/checklist')
    expect(await screen.findByText('지금까지 0개를 평가했어요 · 전체 0%')).toBeTruthy()
    expect(screen.queryByText('아직 준비된 카테고리가 없어요')).toBeNull()
  })

  it('카테고리가 하나도 없으면 빈 결과 안내를 보여준다 (오류와 구분)', async () => {
    mockServer({ categories: () => json([]) })
    openAt('/checklist')
    expect(await screen.findByText('아직 준비된 카테고리가 없어요')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('조회에 실패하면 오류 안내를 보여주고 다시 시도로 불러온다', async () => {
    let calls = 0
    mockServer({
      categories: () => (++calls === 1 ? json({ message: 'x' }, 500) : json(CATEGORIES)),
    })
    openAt('/checklist')

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('카테고리를 불러오지 못했어요.')).toBeTruthy()
    expect(screen.queryByText('아직 준비된 카테고리가 없어요')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByRole('link', { name: /활동/ })).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('로딩은 0.3초가 지난 뒤에만 스켈레톤을 보여준다', async () => {
    vi.useFakeTimers()
    mockServer({ categories: () => new Promise<Response>(() => {}) })
    const { container } = render(
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/checklist'] })} />,
    )
    const rows = () => container.querySelectorAll('.skeleton-row').length

    await act(async () => {
      await vi.advanceTimersByTimeAsync(200)
    })
    expect(rows()).toBe(0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150)
    })
    expect(rows()).toBeGreaterThan(0)
    expect(screen.getByRole('status', { name: '불러오는 중' })).toBeTruthy()
  })

  it('묶음 → 카테고리를 차례로 눌러 항목 목록으로 이동하고 취향 탭이 강조된다', async () => {
    mockServer()
    const router = openAt('/checklist')
    fireEvent.click(await screen.findByRole('link', { name: /음식/ }))

    await heading('음식')
    expect(router.state.location.pathname).toBe('/checklist/group/FOD')
    fireEvent.click(await screen.findByRole('link', { name: /음식/ }))
    await screen.findByText('마라탕 먹기')
    expect(router.state.location.pathname).toBe('/checklist/2')
    const current = screen.getAllByRole('link', { current: 'page' })
    expect(current.map((link) => link.textContent)).toContain('취향')
  })
})

describe('항목 목록 (SCR-07)', () => {
  it('주소로 바로 들어와도 카테고리 이름·평가 수·항목을 보여준다', async () => {
    mockServer()
    openAt('/checklist/1')

    await heading('창작·감상 활동')
    expect(await screen.findByText('전체 3개 중 1개 평가')).toBeTruthy()
    expect(screen.getByText('소설 읽기')).toBeTruthy()
    expect(screen.getByText('그림 그리기')).toBeTruthy()
    expect(screen.getByText('방탈출')).toBeTruthy()
  })

  it('평가는 상·중·하 글자로, null은 빈칸(›)으로 보인다', async () => {
    mockServer()
    openAt('/checklist/1')
    await heading('창작·감상 활동')

    const rows = await screen.findAllByRole('listitem')
    expect(within(rows[0]).getByText('상')).toBeTruthy()
    expect(
      within(rows[1]).getByRole('button', { name: '아직 평가하지 않았어요, 평가하기' }),
    ).toBeTruthy()
    expect(within(rows[1]).queryByText('상')).toBeNull()
  })

  it('필터 칩으로 미평가·상·중·하만 골라 볼 수 있다', async () => {
    mockServer()
    openAt('/checklist/1')
    await heading('창작·감상 활동')

    fireEvent.click(await screen.findByRole('button', { name: '미평가' }))
    expect(screen.getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      expect.stringContaining('그림 그리기'),
      expect.stringContaining('방탈출'),
    ])

    fireEvent.click(screen.getByRole('button', { name: '상' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('소설 읽기')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('필터 결과가 없으면 안내 문구를 보여준다', async () => {
    mockServer()
    openAt('/checklist/1')
    await heading('창작·감상 활동')

    fireEvent.click(await screen.findByRole('button', { name: '하' }))
    expect(screen.getByText('해당하는 항목이 없어요')).toBeTruthy()
    expect(screen.queryAllByRole('listitem')).toHaveLength(0)
  })

  it('항목이 하나도 없는 카테고리는 빈 결과 안내를 보여준다', async () => {
    mockServer({ items: () => json([]) })
    openAt('/checklist/1')
    await heading('창작·감상 활동')
    expect(await screen.findByText('이 카테고리에는 아직 항목이 없어요')).toBeTruthy()
  })

  it('항목명을 누르면 전체 이름을 펼치고 다시 누르면 접는다', async () => {
    mockServer()
    openAt('/checklist/1')
    const name = await screen.findByRole('button', { name: '소설 읽기' })
    expect(name.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(name)
    expect(name.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(name)
    expect(name.getAttribute('aria-expanded')).toBe('false')
  })

  it('없는 카테고리나 잘못된 주소는 찾을 수 없다고 안내한다', async () => {
    mockServer()
    openAt('/checklist/99')
    expect(await screen.findByText('찾을 수 없는 카테고리예요')).toBeTruthy()
    cleanup()

    openAt('/checklist/abc')
    expect(await screen.findByText('찾을 수 없는 카테고리예요')).toBeTruthy()
  })

  it('조회에 실패하면 오류 안내를 보여주고 다시 시도로 불러온다', async () => {
    let calls = 0
    mockServer({
      items: () =>
        ++calls === 1 ? json({ message: 'x' }, 500) : json(ITEMS[1]),
    })
    openAt('/checklist/1')

    expect(await screen.findByText('항목을 불러오지 못했어요.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
    expect(await screen.findByText('소설 읽기')).toBeTruthy()
  })

  it('뒤로 버튼으로 묶음의 카테고리 목록에, 한 번 더 누르면 묶음 목록에 돌아간다', async () => {
    mockServer()
    openAt('/checklist/1')
    await heading('창작·감상 활동')
    await screen.findByText('소설 읽기')
    fireEvent.click(screen.getByRole('link', { name: '뒤로' }))
    await heading('활동')
    fireEvent.click(await screen.findByRole('link', { name: '뒤로' }))
    await heading('취향 체크리스트')
  })
})
