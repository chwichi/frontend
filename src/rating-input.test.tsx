import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CategorySummary, ItemWithRating } from './api'
import { clampMemo, MEMO_MAX_LENGTH, memoLength } from './lib/memo'
import { routes } from './routes'

const CATEGORY: CategorySummary = { id: 1, code: 'C-ACT-01', group: 'ACT', name: '창작·감상 활동', totalCount: 3, ratedCount: 1 }

const ITEMS: ItemWithRating[] = [
  { itemId: 'ACT-001', name: '소설 읽기', rating: 'HIGH', memo: '재밌었어요' },
  { itemId: 'ACT-002', name: '그림 그리기', rating: null, memo: null },
  { itemId: 'ACT-003', name: '방탈출', rating: null },
]

interface Call {
  method: string
  url: string
  body: unknown
  keepalive: boolean | undefined
}

type Responder = (call: Call) => Response | Promise<Response>

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })

/** 조회는 고정 응답, 저장(PUT)은 responder로 흉내 내고 호출 기록을 남김 */
function mockServer(responder?: Responder) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'GET') {
        if (url === '/api/categories') return json([CATEGORY])
        if (url === '/api/categories/1/items') return json(ITEMS)
        return json({}, 404)
      }
      const call: Call = {
        method,
        url,
        body: init?.body ? JSON.parse(String(init.body)) : null,
        keepalive: init?.keepalive,
      }
      calls.push(call)
      if (responder) return responder(call)
      if (url.endsWith('/memo')) {
        const memo = (call.body as { memo: string | null }).memo
        return json({ itemId: url.split('/')[3], memo })
      }
      return json({ itemId: url.split('/')[3], rating: (call.body as { rating: unknown }).rating })
    }),
  )
  return calls
}

async function openItems() {
  const router = createMemoryRouter(routes, { initialEntries: ['/checklist/1'] })
  render(<RouterProvider router={router} />)
  await screen.findByText('소설 읽기')
}

const row = (name: string) => screen.getByText(name).closest('li') as HTMLElement
const memoInput = (name: string) =>
  within(row(name)).getByRole('textbox', { name: `${name} 메모` }) as HTMLInputElement
const lastCall = (calls: Call[]) => calls[calls.length - 1]

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('메모 글자 수 계산', () => {
  it('이모지는 한 글자로 세고 20자를 넘으면 앞에서부터 자른다', () => {
    expect(MEMO_MAX_LENGTH).toBe(20)
    expect(memoLength('😀😀')).toBe(2)
    expect(clampMemo('가'.repeat(20))).toBe('가'.repeat(20))
    expect(clampMemo('가'.repeat(25))).toBe('가'.repeat(20))
    expect(clampMemo('😀'.repeat(25))).toBe('😀'.repeat(20))
  })
})

describe('평가 선택', () => {
  it('평가 칸을 누르면 상·중·하 세 개만 보이고 해제 버튼은 따로 없다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: /평가하기/ }))
    const picker = within(row('그림 그리기')).getByRole('group', { name: '그림 그리기 평가 선택' })
    expect(within(picker).getAllByRole('button').map((button) => button.textContent)).toEqual([
      '상',
      '중',
      '하',
    ])
  })

  it('고르면 바로 저장하고 선택지를 닫고 평가 수를 갱신한다', async () => {
    const calls = mockServer()
    await openItems()
    expect(screen.getByText('전체 3개 중 1개 평가')).toBeTruthy()

    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: /평가하기/ }))
    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: '중' }))

    expect(screen.getByText('전체 3개 중 2개 평가')).toBeTruthy()
    expect(within(row('그림 그리기')).queryByRole('group')).toBeNull()
    expect(within(row('그림 그리기')).getByRole('button', { name: '평가 중, 바꾸기' })).toBeTruthy()
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls)).toMatchObject({
      method: 'PUT',
      url: '/api/ratings/ACT-002',
      body: { rating: 'MID' },
    })
  })

  it('이미 평가한 값은 선택된 상태로 보이고, 다른 값을 고르면 바뀐다', async () => {
    const calls = mockServer()
    await openItems()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    expect(within(row('소설 읽기')).getByRole('button', { name: '상' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(within(row('소설 읽기')).getByRole('button', { name: '하' }).getAttribute('aria-pressed')).toBe(
      'false',
    )

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '하' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls).body).toEqual({ rating: 'LOW' })
    expect(screen.getByText('전체 3개 중 1개 평가')).toBeTruthy()
  })

  it('고른 값을 다시 누르면 평가가 해제되어 빈칸(›)으로 돌아간다', async () => {
    const calls = mockServer()
    await openItems()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '상' }))

    expect(screen.getByText('전체 3개 중 0개 평가')).toBeTruthy()
    expect(
      within(row('소설 읽기')).getByRole('button', { name: '아직 평가하지 않았어요, 평가하기' }),
    ).toBeTruthy()
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls).body).toEqual({ rating: null })
  })

  it('선택지 바깥을 누르면 값을 바꾸지 않고 닫는다', async () => {
    const calls = mockServer()
    await openItems()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    expect(screen.getAllByRole('group', { name: /평가 선택/ })).toHaveLength(1)

    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole('group', { name: /평가 선택/ })).toBeNull()
    expect(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' })).toBeTruthy()
    expect(calls).toHaveLength(0)
  })

  it('Esc를 눌러도 값을 바꾸지 않고 닫는다', async () => {
    const calls = mockServer()
    await openItems()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: /평가 선택/ })).toBeNull()
    expect(calls).toHaveLength(0)
  })

  it('다른 항목의 평가 칸을 열면 앞의 선택지는 닫히고 하나만 열려 있다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    const other = within(row('방탈출')).getByRole('button', { name: /평가하기/ })
    fireEvent.pointerDown(other)
    fireEvent.click(other)

    const groups = screen.getAllByRole('group', { name: /평가 선택/ })
    expect(groups).toHaveLength(1)
    expect(groups[0].getAttribute('aria-label')).toBe('방탈출 평가 선택')
  })

  it('평가를 누르면 메모 칸은 숨겨지고 그 자리에 선택지가 뜨며, 닫으면 쓰던 글자와 함께 돌아온다', async () => {
    mockServer()
    await openItems()

    fireEvent.change(memoInput('방탈출'), { target: { value: '쓰던 글자' } })
    fireEvent.click(within(row('방탈출')).getByRole('button', { name: /평가하기/ }))
    expect(within(row('방탈출')).queryByRole('textbox')).toBeNull()
    expect(within(row('방탈출')).getByRole('group')).toBeTruthy()

    fireEvent.pointerDown(document.body)
    expect(within(row('방탈출')).queryByRole('group')).toBeNull()
    expect(memoInput('방탈출').value).toBe('쓰던 글자')
  })

  it('저장에 성공해도 성공 안내는 따로 보여주지 않는다', async () => {
    const calls = mockServer()
    await openItems()

    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: /평가하기/ }))
    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: '상' }))
    await waitFor(() => expect(calls).toHaveLength(1))
    await act(async () => {})
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByText(/저장/)).toBeNull()
  })

  it('저장에 실패하면 원래 값으로 되돌리고 다시 시도로 같은 값을 다시 저장한다', async () => {
    let fail = true
    const calls = mockServer(() =>
      fail ? json({ code: 'X', message: 'x' }, 500) : json({ itemId: 'ACT-002', rating: 'LOW' }),
    )
    await openItems()

    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: /평가하기/ }))
    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: '하' }))

    const alert = await within(row('그림 그리기')).findByRole('alert')
    expect(alert.textContent).toContain('저장하지 못했어요')
    expect(
      within(row('그림 그리기')).getByRole('button', { name: '아직 평가하지 않았어요, 평가하기' }),
    ).toBeTruthy()
    expect(screen.getByText('전체 3개 중 1개 평가')).toBeTruthy()

    fail = false
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    expect(await within(row('그림 그리기')).findByRole('button', { name: '평가 하, 바꾸기' })).toBeTruthy()
    expect(within(row('그림 그리기')).queryByRole('alert')).toBeNull()
    expect(calls).toHaveLength(2)
    expect(lastCall(calls).body).toEqual({ rating: 'LOW' })
    expect(screen.getByText('전체 3개 중 2개 평가')).toBeTruthy()
  })

  it('미평가 필터에서 평가해도 필터를 바꿀 때까지 그 항목이 그대로 남는다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(screen.getByRole('button', { name: '미평가' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: /평가하기/ }))
    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: '중' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: '전체' }))
    fireEvent.click(screen.getByRole('button', { name: '미평가' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByText('방탈출')).toBeTruthy()
  })
})

describe('인라인 메모', () => {
  it('저장된 메모는 입력칸에 채워지고 없으면 안내 문구가 보인다', async () => {
    mockServer()
    await openItems()
    expect(memoInput('소설 읽기').value).toBe('재밌었어요')
    expect(memoInput('그림 그리기').value).toBe('')
    expect(memoInput('그림 그리기').placeholder).toBe('짧은 메모 (20자까지)')
  })

  it('입력칸을 벗어날 때 저장하고 입력하는 동안에는 저장하지 않는다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('그림 그리기')
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '다음에 또 하고 싶다' } })
    expect(calls).toHaveLength(0)

    fireEvent.blur(input)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls)).toMatchObject({
      method: 'PUT',
      url: '/api/ratings/ACT-002/memo',
      body: { memo: '다음에 또 하고 싶다' },
    })
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('바뀐 게 없으면 요청하지 않고, 앞뒤 공백만 바뀐 경우도 보내지 않는다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('소설 읽기')
    fireEvent.focus(input)
    fireEvent.blur(input)
    fireEvent.change(input, { target: { value: '  재밌었어요  ' } })
    fireEvent.blur(input)
    await act(async () => {})
    expect(calls).toHaveLength(0)
    expect(input.value).toBe('재밌었어요')
  })

  it('전부 지우면 메모를 삭제하는 요청(null)을 보낸다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('소설 읽기')
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls).body).toEqual({ memo: null })
  })

  it('Enter를 누르면 입력칸을 벗어난 것과 같이 저장한다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('방탈출')
    input.focus()
    fireEvent.change(input, { target: { value: '친구랑' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls).body).toEqual({ memo: '친구랑' })
  })

  it('붙여넣기로 20자를 넘으면 20자까지만 남긴다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '가나다라마바사아자차카타파하'.repeat(2) } })
    expect(memoLength(input.value)).toBe(20)

    fireEvent.blur(input)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(memoLength((lastCall(calls).body as { memo: string }).memo)).toBe(20)
  })

  it('이모지는 한 글자로 세어 20개까지 입력된다', async () => {
    mockServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '😀'.repeat(22) } })
    expect(Array.from(input.value)).toHaveLength(20)
    expect(input.value).toBe('😀'.repeat(20))
  })

  it('한글을 조합하는 동안에는 자르지 않고 조합이 끝나면 20자로 맞춘다', async () => {
    mockServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.compositionStart(input)
    fireEvent.change(input, { target: { value: '가'.repeat(20) + '나' } })
    expect(memoLength(input.value)).toBe(21)

    fireEvent.compositionEnd(input)
    expect(input.value).toBe('가'.repeat(20))
  })

  it('저장에 실패하면 입력한 글자를 그대로 두고, 다시 시도하면 저장한다', async () => {
    let fail = true
    const calls = mockServer(() =>
      fail ? json({ code: 'X', message: 'x' }, 500) : json({ itemId: 'ACT-003', memo: '지켜줘' }),
    )
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '지켜줘' } })
    fireEvent.blur(input)

    const alert = await within(row('방탈출')).findByRole('alert')
    expect(alert.textContent).toContain('저장하지 못했어요')
    expect(input.value).toBe('지켜줘')

    fail = false
    fireEvent.click(within(alert).getByRole('button', { name: '다시 시도' }))
    await waitFor(() => expect(within(row('방탈출')).queryByRole('alert')).toBeNull())
    expect(calls).toHaveLength(2)
    expect(lastCall(calls).body).toEqual({ memo: '지켜줘' })
  })

  it('실패한 뒤 입력칸을 다시 벗어나면 같은 값을 다시 저장해 본다', async () => {
    let fail = true
    const calls = mockServer(() =>
      fail ? json({ code: 'X', message: 'x' }, 500) : json({ itemId: 'ACT-003', memo: '다시' }),
    )
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '다시' } })
    fireEvent.blur(input)
    await within(row('방탈출')).findByRole('alert')

    fail = false
    fireEvent.blur(input)
    await waitFor(() => expect(calls).toHaveLength(2))
    await waitFor(() => expect(within(row('방탈출')).queryByRole('alert')).toBeNull())
  })

  it('화면이 가려지면(홈으로 나가기 등) 저장을 시도한다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('방탈출')
    fireEvent.change(input, { target: { value: '나가기 전에' } })
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
    try {
      document.dispatchEvent(new Event('visibilitychange'))
    } finally {
      Reflect.deleteProperty(document, 'visibilityState')
    }

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls)).toMatchObject({ body: { memo: '나가기 전에' }, keepalive: true })
  })

  it('입력 중에 다른 화면으로 이동해도 저장을 시도하고, 같은 값은 두 번 보내지 않는다', async () => {
    const calls = mockServer()
    const router = createMemoryRouter(routes, { initialEntries: ['/checklist/1'] })
    render(<RouterProvider router={router} />)
    await screen.findByText('소설 읽기')

    fireEvent.change(memoInput('방탈출'), { target: { value: '이동 전' } })
    await act(async () => {
      await router.navigate('/checklist')
    })

    await waitFor(() => expect(calls).toHaveLength(1))
    expect(lastCall(calls)).toMatchObject({ body: { memo: '이동 전' }, keepalive: true })
  })

  it('메모를 저장해도 평가는 그대로고, 평가를 바꿔도 메모는 그대로다', async () => {
    const calls = mockServer()
    await openItems()

    const input = memoInput('소설 읽기')
    fireEvent.change(input, { target: { value: '다시 읽고 싶다' } })
    fireEvent.blur(input)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' })).toBeTruthy()

    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '평가 상, 바꾸기' }))
    fireEvent.click(within(row('소설 읽기')).getByRole('button', { name: '중' }))
    await waitFor(() => expect(calls).toHaveLength(2))
    expect(memoInput('소설 읽기').value).toBe('다시 읽고 싶다')
  })
})

describe('평가 선택과 키보드 포커스', () => {
  const badge = (name: string, label: RegExp | string) =>
    within(row(name)).getByRole('button', { name: label })

  it('선택지를 열면 이미 고른 값(없으면 첫 값)으로 포커스가 간다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(badge('그림 그리기', /평가하기/))
    expect(document.activeElement).toBe(within(row('그림 그리기')).getByRole('button', { name: '상' }))

    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(badge('소설 읽기', '평가 상, 바꾸기'))
    expect(document.activeElement).toBe(
      within(row('소설 읽기')).getByRole('button', { name: '상', pressed: true }),
    )
  })

  it('값을 고르면 포커스가 그 항목의 평가 칸으로 돌아온다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(badge('그림 그리기', /평가하기/))
    fireEvent.click(within(row('그림 그리기')).getByRole('button', { name: '중' }))

    await waitFor(() =>
      expect(document.activeElement).toBe(badge('그림 그리기', '평가 중, 바꾸기')),
    )
  })

  it('Esc로 닫아도 포커스가 평가 칸으로 돌아오고, 바깥을 눌러 닫을 때는 포커스를 빼앗지 않는다', async () => {
    mockServer()
    await openItems()

    fireEvent.click(badge('그림 그리기', /평가하기/))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.activeElement).toBe(badge('그림 그리기', /평가하기/))

    fireEvent.click(badge('방탈출', /평가하기/))
    const outside = memoInput('소설 읽기')
    outside.focus()
    fireEvent.pointerDown(outside)
    expect(screen.queryByRole('group', { name: /평가 선택/ })).toBeNull()
    expect(document.activeElement).toBe(outside)
  })
})
