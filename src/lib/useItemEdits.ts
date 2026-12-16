import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { saveMemo, saveRating, type ItemWithRating, type RatingValue } from '../api'
import { normalizeMemo } from './memo'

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

/** 저장이 이 시간(ms)보다 오래 걸리면 "저장 중" 표시를 보여줌 */
export const SLOW_SAVE_MS = 1000

interface Edit {
  rating?: RatingValue | null
  memo?: string | null
}

/**
 * 항목 하나의 한 종류(평가 또는 메모) 저장 줄.
 * 요청은 한 번에 하나만 보내고, 그동안 들어온 값은 가장 최근 것만 대기시킴 → 서버에 도착하는 순서가
 * 항상 사용자가 바꾼 순서와 같아서 오래된 값이 최신 값을 덮지 않음
 */
interface Slot<T> {
  inflight: boolean
  pending: { value: T; keepalive: boolean } | null
  /** 서버가 마지막으로 받아 준 값. 저장에 실패하면 화면을 이 값으로 되돌림 */
  confirmed: T
  slowTimer: number | null
  /** 대기값에 밀려 직접 요청되지 못한 호출들. 줄이 비면 최종 결과를 알려 줌 */
  waiters: ((saved: boolean) => void)[]
}

function newSlot<T>(confirmed: T): Slot<T> {
  return { inflight: false, pending: null, confirmed, slowTimer: null, waiters: [] }
}

function waitUntilIdle<T>(slot: Slot<T>) {
  return new Promise<boolean>((resolve) => slot.waiters.push(resolve))
}

/**
 * 항목 평가·메모의 저장 흐름. 저장 버튼 없이 바꾸는 즉시(평가) 또는 입력칸을 벗어날 때(메모) 요청함.
 * 평가는 먼저 화면에 반영하고 실패하면 서버에 확정된 값으로 되돌림. 메모는 입력한 글자를 그대로 둠.
 * 성공 표시는 없고, 1초 넘게 걸리면 slow로 저장 중 표시를, 실패는 failures로 알림
 */
export function useItemEdits(items: ItemWithRating[]) {
  const [edits, setEdits] = useState<Record<string, Edit>>({})
  const [failures, setFailures] = useState<Record<string, SaveFailure>>({})
  const [slow, setSlow] = useState<Record<string, { rating?: true; memo?: true }>>({})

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
  const itemsRef = useRef(items)
  useEffect(() => {
    mergedRef.current = merged
    itemsRef.current = items
  })

  // 메모 입력칸에 지금 적혀 있는 글자(다시 시도는 실패한 옛 글자가 아니라 이 값을 기준으로 함)
  const drafts = useRef(new Map<string, string>())
  const setDraft = useCallback((itemId: string, text: string) => {
    drafts.current.set(itemId, text)
  }, [])

  const ratingSlots = useRef(new Map<string, Slot<RatingValue | null>>())
  const memoSlots = useRef(new Map<string, Slot<string>>())

  // 화면을 떠날 때 남은 "저장 중" 타이머 정리
  useEffect(() => {
    const ratings = ratingSlots.current
    const memos = memoSlots.current
    return () => {
      for (const slot of [...ratings.values(), ...memos.values()]) {
        if (slot.slowTimer !== null) window.clearTimeout(slot.slowTimer)
      }
    }
  }, [])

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

  const setSlowFlag = useCallback((itemId: string, kind: 'rating' | 'memo', on: boolean) => {
    setSlow((prev) => {
      const current = prev[itemId] ?? {}
      if (on === Boolean(current[kind])) return prev
      const nextItem = { ...current }
      if (on) nextItem[kind] = true
      else delete nextItem[kind]
      const next = { ...prev, [itemId]: nextItem }
      if (Object.keys(nextItem).length === 0) delete next[itemId]
      return next
    })
  }, [])

  /**
   * 줄에 값을 넣고, 진행 중인 요청이 없으면 대기값이 없어질 때까지 차례로 보냄.
   * 앞 요청이 실패해도 더 새 값이 대기 중이면 그 값을 이어서 보내고, 마지막 요청이 실패했을 때만 실패로 처리함.
   * 모든 요청이 끝나면 저장된 상태(true)인지 알려 줌
   */
  const enqueue = useCallback(
    async <T,>(
      slot: Slot<T>,
      itemId: string,
      kind: 'rating' | 'memo',
      value: T,
      keepalive: boolean,
      send: (value: T, keepalive: boolean) => Promise<T>,
      onFailed: (failedValue: T, confirmed: T) => void,
    ): Promise<boolean> => {
      slot.pending = { value, keepalive: keepalive || (slot.pending?.keepalive ?? false) }
      if (slot.inflight) return waitUntilIdle(slot)

      slot.inflight = true
      let failed: { value: T } | null = null
      while (slot.pending) {
        const { value: next, keepalive: keep } = slot.pending
        slot.pending = null
        // 요청 하나가 1초를 넘길 때만 저장 중으로 표시(짧은 저장이 이어질 때는 표시하지 않음)
        slot.slowTimer = window.setTimeout(() => setSlowFlag(itemId, kind, true), SLOW_SAVE_MS)
        try {
          slot.confirmed = await send(next, keep)
          failed = null
        } catch {
          failed = { value: next }
        } finally {
          window.clearTimeout(slot.slowTimer)
          slot.slowTimer = null
        }
      }
      slot.inflight = false
      setSlowFlag(itemId, kind, false)
      if (failed) onFailed(failed.value, slot.confirmed)
      slot.waiters.splice(0).forEach((resolve) => resolve(failed === null))
      return failed === null
    },
    [setSlowFlag],
  )

  const changeRating = useCallback(
    async (itemId: string, next: RatingValue | null) => {
      const current = mergedRef.current.find((item) => item.itemId === itemId)?.rating ?? null
      if (current === next) return
      let slot = ratingSlots.current.get(itemId)
      if (!slot) {
        const original = itemsRef.current.find((item) => item.itemId === itemId)?.rating ?? null
        slot = newSlot(original)
        ratingSlots.current.set(itemId, slot)
      }
      patch(itemId, { rating: next })
      clearFailure(itemId, 'rating')
      await enqueue(
        slot,
        itemId,
        'rating',
        next,
        false,
        async (value) => (await saveRating(itemId, value)).rating,
        (failedValue, confirmed) => {
          patch(itemId, { rating: confirmed })
          setFailure(itemId, { kind: 'rating', value: failedValue })
        },
      )
    },
    [patch, clearFailure, setFailure, enqueue],
  )

  /** 메모 저장. 비어 있으면 지움. 저장되면 true */
  const changeMemo = useCallback(
    (itemId: string, text: string, keepalive = false) => {
      let slot = memoSlots.current.get(itemId)
      if (!slot) {
        const original = itemsRef.current.find((item) => item.itemId === itemId)?.memo ?? ''
        slot = newSlot(original)
        memoSlots.current.set(itemId, slot)
      }
      clearFailure(itemId, 'memo')
      return enqueue(
        slot,
        itemId,
        'memo',
        text,
        keepalive,
        async (value, keep) => {
          const saved = await saveMemo(itemId, value === '' ? null : value, { keepalive: keep })
          const memo = saved.memo ?? ''
          patch(itemId, { memo: memo === '' ? null : memo })
          return memo
        },
        (failedValue) => setFailure(itemId, { kind: 'memo', value: failedValue }),
      )
    },
    [patch, clearFailure, setFailure, enqueue],
  )

  const retry = useCallback(
    (itemId: string) => {
      const failure = failures[itemId]
      if (!failure) return
      if (failure.kind === 'rating') {
        void changeRating(itemId, failure.value)
        return
      }
      const text = normalizeMemo(drafts.current.get(itemId) ?? failure.value)
      const saved = mergedRef.current.find((item) => item.itemId === itemId)?.memo ?? ''
      // 그 사이 입력칸을 서버 값과 같게 되돌렸다면 보낼 것이 없음
      if (text === saved) clearFailure(itemId, 'memo')
      else void changeMemo(itemId, text)
    },
    [failures, changeRating, changeMemo, clearFailure],
  )

  return { items: merged, failures, slow, changeRating, changeMemo, setDraft, retry }
}
