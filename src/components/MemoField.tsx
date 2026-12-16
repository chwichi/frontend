import { useCallback, useEffect, useRef, useState } from 'react'
import { clampMemo, MEMO_MAX_LENGTH, normalizeMemo } from '../lib/memo'

interface Props {
  label: string
  /** 숨김(입력한 글자는 유지) */
  hidden?: boolean
  /** 저장이 오래 걸리는 중: 칸 오른쪽 끝에 로딩 표시 */
  saving?: boolean
  /** 서버에 저장된 메모 */
  saved: string | null
  /** 입력칸의 글자가 바뀔 때마다 알림(저장 실패 뒤 다시 시도의 기준값) */
  onDraft?: (text: string) => void
  /** 저장 요청. 저장되면 true */
  onCommit: (text: string, keepalive: boolean) => Promise<boolean>
}

/**
 * 항목 안에서 바로 쓰는 한 줄 메모 (팝업 없음).
 * 입력칸을 벗어날 때, 화면이 가려질 때, 화면을 떠날 때 저장함. 바뀐 게 없으면 요청하지 않음.
 * 글자 수 제한은 한글 조합이 끝난 뒤에 적용해서 쓰는 도중 글자가 잘리지 않게 함
 */
function MemoField({ label, saved, hidden = false, saving = false, onDraft, onCommit }: Props) {
  const [text, setText] = useState(saved ?? '')
  const composing = useRef(false)
  // 서버에 저장된 것으로 아는 값, 그리고 아직 응답을 기다리는 가장 최근 요청의 값.
  // 이 둘과 같은 글자는 다시 보내지 않음
  const confirmed = useRef(saved ?? '')
  const pending = useRef<string | null>(null)
  const outstanding = useRef(0)
  const latest = useRef({ text, onCommit, onDraft })
  useEffect(() => {
    latest.current = { text, onCommit, onDraft }
    onDraft?.(text)
  })
  // 서버에 저장된 값이 바뀌면(다시 시도 성공 포함) 기준값도 맞춤
  useEffect(() => {
    confirmed.current = saved ?? ''
  }, [saved])

  const flush = useCallback((keepalive: boolean) => {
    // 조합 중이라 20자를 넘은 글자도 여기서 자름(서버가 거절하지 않게)
    const value = normalizeMemo(latest.current.text)
    if (value === (pending.current ?? confirmed.current)) return
    pending.current = value
    outstanding.current += 1
    void latest.current.onCommit(value, keepalive).then((ok) => {
      outstanding.current -= 1
      if (ok) confirmed.current = value
      // 실패하면 confirmed는 그대로라서 다음에 입력칸을 벗어날 때 다시 시도함
      if (outstanding.current === 0) pending.current = null
    })
  }, [])

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === 'hidden') flush(true)
    }
    const onPageHide = () => flush(true)
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('pagehide', onPageHide)
    return () => {
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('pagehide', onPageHide)
      // 다른 화면으로 이동해 입력칸이 사라질 때
      flush(true)
    }
  }, [flush])

  return (
    <span className="memo-pill" hidden={hidden}>
      <svg className="memo-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" />
        <path d="M13.5 6.5l4 4" />
      </svg>
    <input
      className="memo-input"
      type="text"
      value={text}
      placeholder={`짧은 메모 (${MEMO_MAX_LENGTH}자까지)`}
      aria-label={label}
      enterKeyHint="done"
      autoComplete="off"
      onChange={(event) => {
        const value = event.target.value
        setText(composing.current ? value : clampMemo(value))
      }}
      onCompositionStart={() => {
        composing.current = true
      }}
      onCompositionEnd={(event) => {
        composing.current = false
        setText(clampMemo(event.currentTarget.value))
      }}
      onFocus={(event) => {
        // 키보드가 올라온 뒤에도 입력칸이 가려지지 않게 화면 가운데로 맞춤
        const input = event.currentTarget
        window.setTimeout(() => {
          if (input.isConnected) input.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
        }, 300)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.currentTarget.blur()
      }}
      onBlur={() => {
        flush(false)
        setText((current) => current.trim())
      }}
    />
      {saving && <span className="spinner memo-spinner" aria-hidden="true" />}
    </span>
  )
}

export default MemoField
