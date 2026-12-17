import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { REQUEST_TIMEOUT_MS, type CategorySummary, type ItemWithRating } from './api'
import { SLOW_SAVE_MS } from './lib/useItemEdits'
import { routes } from './routes'

const CATEGORY: CategorySummary = { id: 1, code: 'C-ACT-01', group: 'ACT', name: '창작·감상 활동', totalCount: 3, ratedCount: 1 }

const ITEMS: ItemWithRating[] = [
  { itemId: 'ACT-001', name: '소설 읽기', rating: 'HIGH', memo: null },
  { itemId: 'ACT-002', name: '그림 그리기', rating: null, memo: null },
  { itemId: 'ACT-003', name: '방탈출', rating: null, memo: null },
]

interface Put {
  url: string
  body: { rating?: string | null; memo?: string | null }
  respond: (status?: number) => void
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** 저장(PUT) 요청을 응답하지 않고 쥐고 있다가, 테스트가 원하는 순서·시점에 응답함 */
function mockHeldServer() {
  const puts: Put[] = []
  let itemsLoads = 0
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if ((init?.method ?? 'GET') === 'GET') {
        if (url === '/api/categories') return Promise.resolve(json([CATEGORY]))
        itemsLoads += 1
        return Promise.resolve(json(ITEMS))
      }
      const body = JSON.parse(String(init?.body))
      return new Promise<Response>((resolve, reject) => {
        // 시간 제한(AbortController)으로 취소되면 실제 fetch처럼 실패함
        init?.signal?.addEventListener('abort', () =>
          reject(new DOMException('The operation was aborted.', 'AbortError')),
        )
        puts.push({
          url,
          body,
          respond: (status = 200) =>
            resolve(
              status === 200
                ? json({ itemId: url.split('/')[3], ...body })
                : json({ code: 'X', message: 'x' }, status),
            ),
        })
      })
    }),
  )
  return { puts, itemsLoads: () => itemsLoads }
}

async function openItems() {
  const router = createMemoryRouter(routes, { initialEntries: ['/checklist/1'] })
  render(<RouterProvider router={router} />)
  await screen.findByText('소설 읽기')
}

const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement
const memoInput = (name: string) =>
  within(row(name)).getByRole('textbox', { name: `${name} 메모` }) as HTMLInputElement

function pick(name: string, label: '상' | '중' | '하') {
  const open = within(row(name)).queryByRole('button', { name: /평가하기|바꾸기/ })
  if (open) fireEvent.click(open)
  fireEvent.click(within(row(name)).getByRole('button', { name: label }))
}

const badge = (name: string, label: string) =>
  within(row(name)).getByRole('button', { name: `평가 ${label}, 바꾸기` })

async function settle(action: () => void) {
  await act(async () => {
    action()
  })
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('자동 저장: 연속 수정과 응답 순서', () => {
  it('앞 요청이 끝나기 전에는 다음 요청을 보내지 않고, 화면에는 최신 값이 바로 보인다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    pick('그림 그리기', '중')
    expect(badge('그림 그리기', '중')).toBeTruthy()
    expect(puts).toHaveLength(1)
    expect(puts[0].body).toEqual({ rating: 'HIGH' })

    await settle(() => puts[0].respond())
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].body).toEqual({ rating: 'MID' })
    // 첫 응답이 와도 최신 값(중)을 덮어쓰지 않음
    expect(badge('그림 그리기', '중')).toBeTruthy()

    await settle(() => puts[1].respond())
    expect(badge('그림 그리기', '중')).toBeTruthy()
  })

  it('기다리는 동안 여러 번 바꾸면 중간 값은 건너뛰고 마지막 값만 보낸다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    pick('그림 그리기', '중')
    pick('그림 그리기', '하')
    await settle(() => puts[0].respond())
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].body).toEqual({ rating: 'LOW' })
    await settle(() => puts[1].respond())
    expect(puts).toHaveLength(2)
    expect(badge('그림 그리기', '하')).toBeTruthy()
  })

  it('해제도 같은 줄로 보내서 서버에 누른 순서대로 도착한다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('소설 읽기', '중')
    pick('소설 읽기', '중') // 같은 값을 다시 눌러 해제
    expect(puts).toHaveLength(1)
    await settle(() => puts[0].respond())
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts.map((put) => put.body.rating)).toEqual(['MID', null])
  })

  it('항목이 다르면 서로 기다리지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    pick('방탈출', '하')
    expect(puts).toHaveLength(2)
  })

  it('평가와 메모는 서로 기다리지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    fireEvent.change(memoInput('그림 그리기'), { target: { value: '메모' } })
    fireEvent.blur(memoInput('그림 그리기'))
    expect(puts.map((put) => put.url)).toEqual([
      '/api/ratings/ACT-002',
      '/api/ratings/ACT-002/memo',
    ])
  })

  it('메모도 연속으로 저장하면 앞 요청이 끝난 뒤 최신 글자만 보낸다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '가' } })
    fireEvent.blur(input)
    fireEvent.change(input, { target: { value: '가나' } })
    fireEvent.blur(input)
    fireEvent.change(input, { target: { value: '가나다' } })
    fireEvent.blur(input)
    expect(puts).toHaveLength(1)

    await settle(() => puts[0].respond())
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].body).toEqual({ memo: '가나다' })
    await settle(() => puts[1].respond())
    expect(input.value).toBe('가나다')
  })
})

describe('자동 저장: 실패', () => {
  it('마지막 요청이 실패하면 서버가 받아 준 값으로 되돌린다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    pick('그림 그리기', '중')
    await settle(() => puts[0].respond())
    await waitFor(() => expect(puts).toHaveLength(2))
    await settle(() => puts[1].respond(500))

    // 상은 저장됐고 중은 실패 → 화면은 서버에 있는 상으로
    expect(await within(row('그림 그리기')).findByRole('alert')).toBeTruthy()
    expect(badge('그림 그리기', '상')).toBeTruthy()
    expect(screen.getByText('전체 3개 중 2개 평가')).toBeTruthy()
  })

  it('앞 요청이 실패해도 더 새 값이 기다리고 있으면 그 값을 이어서 저장하고 실패로 보이지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '상')
    pick('그림 그리기', '중')
    await settle(() => puts[0].respond(500))
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].body).toEqual({ rating: 'MID' })
    await settle(() => puts[1].respond())

    expect(within(row('그림 그리기')).queryByRole('alert')).toBeNull()
    expect(badge('그림 그리기', '중')).toBeTruthy()
  })

  it('실패한 뒤 다시 시도하면 같은 값을 다시 보낸다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    pick('그림 그리기', '하')
    await settle(() => puts[0].respond(500))
    const alert = await within(row('그림 그리기')).findByRole('alert')

    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    await waitFor(() => expect(puts).toHaveLength(2))
    expect(puts[1].body).toEqual({ rating: 'LOW' })
    await settle(() => puts[1].respond())
    expect(badge('그림 그리기', '하')).toBeTruthy()
    expect(within(row('그림 그리기')).queryByRole('alert')).toBeNull()
  })
})

describe('자동 저장: 저장 중 표시', () => {
  // 화면에는 스피너만 보이고 글자는 없음. 스크린리더용 숨은 문구(role=status)로 상태를 확인함
  const spinners = (name: string) => row(name).querySelectorAll('.spinner').length

  it('평가 저장이 1초가 넘게 걸릴 때만 평가 칸 안에 스피너를 보여주고 끝나면 값으로 돌아온다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    pick('그림 그리기', '상')
    await settle(() => vi.advanceTimersByTime(SLOW_SAVE_MS - 1))
    expect(spinners('그림 그리기')).toBe(0)
    expect(screen.queryByRole('status')).toBeNull()

    await settle(() => vi.advanceTimersByTime(1))
    expect(spinners('그림 그리기')).toBe(1)
    expect(within(row('그림 그리기')).getByRole('button', { name: '평가 상, 바꾸기' }).querySelector('.spinner')).toBeTruthy()
    expect(within(row('그림 그리기')).getByRole('status').textContent).toBe('저장 중')
    // 화면에 보이는 "저장 중…" 글자는 없음
    expect(within(row('그림 그리기')).queryByText('저장 중…')).toBeNull()

    await settle(() => puts[0].respond())
    expect(spinners('그림 그리기')).toBe(0)
    expect(screen.queryByRole('status')).toBeNull()
    expect(within(row('그림 그리기')).getByRole('button', { name: '평가 상, 바꾸기' }).textContent).toBe('상')
  })

  it('메모 저장이 오래 걸리면 메모 칸 안에 스피너를 보여주고 평가 칸은 그대로다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '메모' } })
    fireEvent.blur(input)
    await settle(() => vi.advanceTimersByTime(SLOW_SAVE_MS))

    expect(input.closest('.memo-pill')?.querySelector('.spinner')).toBeTruthy()
    expect(within(row('방탈출')).getByRole('button', { name: /평가하기/ }).querySelector('.spinner')).toBeNull()
    expect(input.value).toBe('메모')

    await settle(() => puts[0].respond())
    expect(spinners('방탈출')).toBe(0)
  })

  it('1초 안에 끝나면 아무것도 보여주지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    pick('그림 그리기', '상')
    await settle(() => vi.advanceTimersByTime(500))
    await settle(() => puts[0].respond())
    await settle(() => vi.advanceTimersByTime(SLOW_SAVE_MS * 2))
    expect(spinners('그림 그리기')).toBe(0)
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('저장 중 표시는 실패하면 사라지고 실패 안내로 바뀐다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    pick('그림 그리기', '상')
    await settle(() => vi.advanceTimersByTime(SLOW_SAVE_MS))
    expect(spinners('그림 그리기')).toBe(1)

    await settle(() => puts[0].respond(500))
    expect(spinners('그림 그리기')).toBe(0)
    expect(screen.queryByRole('status')).toBeNull()
    expect(within(row('그림 그리기')).getByRole('alert')).toBeTruthy()
  })
})

describe('현재값 복원', () => {
  it('뒤로가기로 화면이 캐시에서 되살아나면 서버 값을 다시 불러온다', async () => {
    const { itemsLoads } = mockHeldServer()
    await openItems()
    expect(itemsLoads()).toBe(1)

    const event = new Event('pageshow')
    Object.defineProperty(event, 'persisted', { value: true })
    await act(async () => {
      window.dispatchEvent(event)
    })
    await screen.findByText('소설 읽기')
    expect(itemsLoads()).toBe(2)
  })

  it('일반 화면 표시(캐시 복원이 아님)에서는 다시 불러오지 않는다', async () => {
    const { itemsLoads } = mockHeldServer()
    await openItems()

    const event = new Event('pageshow')
    Object.defineProperty(event, 'persisted', { value: false })
    await act(async () => {
      window.dispatchEvent(event)
    })
    expect(itemsLoads()).toBe(1)
  })
})

describe('후속 수정: 리뷰에서 확인된 문제', () => {
  const spinners = (name: string) => row(name).querySelectorAll('.spinner').length

  it('화면이 가려질 때 조합 중이라 20자를 넘은 글자도 20자로 맞춰 보낸다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: '가'.repeat(25) } })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    try {
      document.dispatchEvent(new Event('visibilitychange'))
    } finally {
      Reflect.deleteProperty(document, 'visibilityState')
    }

    expect(puts).toHaveLength(1)
    expect(puts[0].body).toEqual({ memo: '가'.repeat(20) })
  })

  it('메모 저장에 실패한 뒤 다시 시도하면 옛 글자가 아니라 입력칸의 지금 글자를 보낸다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.blur(input)
    await settle(() => puts[0].respond(500))
    const alert = await within(row('방탈출')).findByRole('alert')

    fireEvent.change(input, { target: { value: 'xyz' } })
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(puts).toHaveLength(2)
    expect(puts[1].body).toEqual({ memo: 'xyz' })
  })

  it('실패한 뒤 입력칸을 서버 값과 같게 되돌렸다면 다시 시도는 아무것도 보내지 않고 안내만 지운다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.blur(input)
    await settle(() => puts[0].respond(500))
    const alert = await within(row('방탈출')).findByRole('alert')

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    await act(async () => {})
    expect(puts).toHaveLength(1)
    expect(within(row('방탈출')).queryByRole('alert')).toBeNull()
  })

  it('다시 시도가 성공한 뒤에는 같은 글자를 한 번 더 보내지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.blur(input)
    await settle(() => puts[0].respond(500))
    const alert = await within(row('방탈출')).findByRole('alert')

    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    await settle(() => puts[1].respond())
    await waitFor(() => expect(within(row('방탈출')).queryByRole('alert')).toBeNull())

    fireEvent.focus(input)
    fireEvent.blur(input)
    await act(async () => {})
    expect(puts).toHaveLength(2)
  })

  it('응답이 오지 않으면 시간 제한 뒤 실패로 처리하고, 이후 수정은 다시 보낼 수 있다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    pick('그림 그리기', '상')
    await settle(() => vi.advanceTimersByTime(SLOW_SAVE_MS))
    expect(spinners('그림 그리기')).toBe(1)

    await settle(() => vi.advanceTimersByTime(REQUEST_TIMEOUT_MS))
    expect(spinners('그림 그리기')).toBe(0)
    expect(within(row('그림 그리기')).getByRole('alert')).toBeTruthy()
    expect(
      within(row('그림 그리기')).getByRole('button', { name: '아직 평가하지 않았어요, 평가하기' }),
    ).toBeTruthy()

    pick('그림 그리기', '중')
    expect(puts).toHaveLength(2)
    expect(puts[1].body).toEqual({ rating: 'MID' })
  })

  it('짧은 저장이 이어져 합계가 1초를 넘어도 저장 중 표시를 띄우지 않는다', async () => {
    const { puts } = mockHeldServer()
    await openItems()
    vi.useFakeTimers()

    pick('그림 그리기', '상')
    pick('그림 그리기', '중')
    await settle(() => vi.advanceTimersByTime(600))
    await settle(() => puts[0].respond())
    expect(puts).toHaveLength(2)
    await settle(() => vi.advanceTimersByTime(600))
    expect(spinners('그림 그리기')).toBe(0)
    expect(screen.queryByRole('status')).toBeNull()

    await settle(() => puts[1].respond())
  })
})
