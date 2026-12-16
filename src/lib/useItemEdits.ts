import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { saveMemo, saveRating, type ItemWithRating, type RatingValue } from '../api'

/** 화면에서 쓰는 항목. 서버에서 받은 값에 이번 방문 중 바꾼 값을 덮어 씀 */
export interface EditableItem {
  itemId: string
  name: string
  rating: RatingValue | null
  memo: string | null
}

/** 저장에 실패한 마지막 요청. 다시 시도 때 같은 값을 다시 보냄 */
export type SaveFailure =
  | { kind: 'rating'; value: RatingValue | null }
  | { kind: 'memo'; value: string }

interface Edit {
  rating?: RatingValue | null
  memo?: string | null
}

/**
 * 항목 평가·메모의 저장 흐름. 저장 버튼 없이 바꾸는 즉시(평가) 또는 입력칸을 벗어날 때(메모) 요청함.
 * 평가는 먼저 화면에 반영하고 실패하면 원래 값으로 되돌림. 메모는 입력한 글자를 그대로 둠.
 * 성공 표시는 없고 실패만 failures로 알림.
 * 연속 수정 때 응답 순서 꼬임 방지와 저장 중 표시는 W03-5-1에서 이 훅 안쪽에 보강함
 */
export function useItemEdits(items: ItemWithRating[]) {
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [failures, setFailures] = useState<Record<string, SaveFailure>>({})

  const merged = useMemo<EditableItem[]>(
    () =>
      items.map((item) => {
        const edit = edits[item.itemId]
        return {
          itemId: item.itemId,
          name: item.name,
          rating: edit?.rating !== undefined ? edit.rating : item.rating,
          memo: edit?.memo !== undefined ? edit.memo : (item.memo ?? null),
        }
      }),
    [items, edits],
  )

  // 이벤트 처리 중 "지금 값"을 읽기 위한 복사본
  const mergedRef = useRef(merged)
  useEffect(() => {
    mergedRef.current = merged
  })

  const patch = useCallback((itemId: string, change: Edit) => {
    setEdits((prev) => ({ ...prev, [itemId]: { ...prev[itemId], ...change } }))
  }, [])

  const clearFailure = useCallback((itemId: string, kind: SaveFailure['kind']) => {
    setFailures((prev) => {
      if (prev[itemId]?.kind !== kind) return prev
      const next = { ...prev }
      delete next[itemId]
      return next
    })
  }, [])

  const setFailure = useCallback((itemId: string, failure: SaveFailure) => {
    setFailures((prev) => ({ ...prev, [itemId]: failure }))
  }, [])

  const changeRating = useCallback(
    async (itemId: string, next: RatingValue | null) => {
      const previous = mergedRef.current.find((item) => item.itemId === itemId)?.rating ?? null
      if (previous === next) return
      patch(itemId, { rating: next })
      clearFailure(itemId, 'rating')
      try {
        await saveRating(itemId, next)
      } catch {
        patch(itemId, { rating: previous })
        setFailure(itemId, { kind: 'rating', value: next })
      }
    },
    [patch, clearFailure, setFailure],
  )

  /** 메모 저장. 비어 있으면 지움. 저장되면 true */
  const changeMemo = useCallback(
    async (itemId: string, text: string, keepalive = false) => {
      clearFailure(itemId, 'memo')
      try {
        const saved = await saveMemo(itemId, text === '' ? null : text, { keepalive })
        patch(itemId, { memo: saved.memo ?? null })
        return true
      } catch {
        setFailure(itemId, { kind: 'memo', value: text })
        return false
      }
    },
    [patch, clearFailure, setFailure],
  )

  const retry = useCallback(
    (itemId: string) => {
      const failure = failures[itemId]
      if (!failure) return
      if (failure.kind === 'rating') void changeRating(itemId, failure.value)
      else void changeMemo(itemId, failure.value)
    },
    [failures, changeRating, changeMemo],
  )

  return { items: merged, failures, changeRating, changeMemo, retry }
}
