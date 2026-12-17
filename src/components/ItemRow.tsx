import { useEffect, useRef } from 'react'
import type { RatingValue } from '../api'
import type { EditableItem, SaveFailure } from '../lib/useItemEdits'
import { RATING_LABEL } from '../lib/rating'
import MemoField from './MemoField'
import './ItemRow.css'

const CHOICES: RatingValue[] = ['HIGH', 'MID', 'LOW']

interface Props {
  item: EditableItem
  expanded: boolean
  pickerOpen: boolean
  failure?: SaveFailure
  /** 저장이 오래 걸리는 중(1초 넘게). 해당 칸 안에 로딩 표시를 보여줌 */
  savingRating?: boolean
  savingMemo?: boolean
  onToggleExpand: () => void
  onOpenPicker: () => void
  /** 상·중·하를 고르면 그 값, 이미 고른 값을 다시 누르면 null(해제) */
  onPick: (rating: RatingValue | null) => void
  onMemoDraft: (text: string) => void
  onCommitMemo: (text: string, keepalive: boolean) => Promise<boolean>
  onRetry: () => void
}

/** 항목 한 줄: 이름, 평가 칸(누르면 상·중·하), 인라인 메모, 저장 실패 안내 */
function ItemRow({
  item,
  expanded,
  pickerOpen,
  failure,
  savingRating = false,
  savingMemo = false,
  onToggleExpand,
  onOpenPicker,
  onPick,
  onMemoDraft,
  onCommitMemo,
  onRetry,
}: Props) {
  const pickerRef = useRef<HTMLDivElement>(null)

  // 선택지가 열리면 키보드·스크린리더 사용자가 바로 고를 수 있게 선택된 값(없으면 첫 값)으로 포커스를 옮김
  useEffect(() => {
    if (!pickerOpen) return
    const picker = pickerRef.current
    const target =
      picker?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ?? picker?.querySelector('button')
    target?.focus()
  }, [pickerOpen])

  return (
    <li className="card item-row">
      <div className="item-main">
        <button
          type="button"
          className={expanded ? 'item-name expanded' : 'item-name'}
          aria-expanded={expanded}
          onClick={onToggleExpand}
        >
          {item.name}
        </button>

        {item.rating ? (
          <button
            type="button"
            className={`rating-badge rating-${item.rating}`}
            aria-label={`평가 ${RATING_LABEL[item.rating]}, 바꾸기`}
            data-rating-badge={item.itemId}
            onClick={onOpenPicker}
          >
            {savingRating ? <span className="spinner" aria-hidden="true" /> : RATING_LABEL[item.rating]}
          </button>
        ) : (
          <button
            type="button"
            className="rating-badge rating-none"
            aria-label="아직 평가하지 않았어요, 평가하기"
            data-rating-badge={item.itemId}
            onClick={onOpenPicker}
          >
            {savingRating ? <span className="spinner" aria-hidden="true" /> : '›'}
          </button>
        )}

        {pickerOpen && (
          <div ref={pickerRef} className="rating-picker" role="group" aria-label={`${item.name} 평가 선택`} data-rating-picker>
            {CHOICES.map((choice) => {
              const selected = item.rating === choice
              return (
                <button
                  key={choice}
                  type="button"
                  className={selected ? `rating-choice rating-${choice} selected` : 'rating-choice'}
                  aria-pressed={selected}
                  onClick={() => onPick(selected ? null : choice)}
                >
                  {RATING_LABEL[choice]}
                </button>
              )
            })}
          </div>
        )}

        {/* 선택지가 열리면 그 자리를 내주고 숨김. 입력 중이던 글자는 지우지 않고 그대로 둠 */}
        <MemoField
          label={`${item.name} 메모`}
          saved={item.memo}
          hidden={pickerOpen}
          saving={savingMemo}
          onDraft={onMemoDraft}
          onCommit={onCommitMemo}
        />
      </div>

      {/* 화면에는 스피너만 보이고, 스크린리더에는 저장 중임을 알림 */}
      {(savingRating || savingMemo) && !failure && (
        <span className="visually-hidden" role="status">
          저장 중
        </span>
      )}

      {failure && (
        <p className="save-error" role="alert">
          저장하지 못했어요.
          <button type="button" className="link-button" onClick={onRetry}>
            다시 시도
          </button>
        </p>
      )}
    </li>
  )
}

export default ItemRow
