import { useCallback, useEffect, useState } from 'react'

export type LoadState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; data: T }

/**
 * 화면에 필요한 데이터를 불러오고 로딩·실패·성공을 구분해 돌려줌.
 * load는 useCallback으로 고정해서 넘길 것(바뀌면 다시 불러옴). 다시 시도는 retry
 */
export function useLoad<T>(load: () => Promise<T>) {
  const [state, setState] = useState<LoadState<T>>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    load().then(
      (data) => {
        if (!cancelled) setState({ status: 'ready', data })
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', error })
      },
    )
    return () => {
      cancelled = true
    }
  }, [load, attempt])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((count) => count + 1)
  }, [])

  // 뒤로가기·앱 복귀로 이전 화면이 캐시에서 되살아나면(bfcache) 서버 값으로 다시 불러옴
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) retry()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [retry])

  return { state, retry }
}
