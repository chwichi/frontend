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
  onToggleExpand: () => void
  onOpenPicker: () => void
  /** 상·중·하를 고르면 그 값, 이미 고른 값을 다시 누르면 null(해제) */
  onPick: (rating: RatingValue | null) => void
  onCommitMemo: (text: string, keepalive: boolean) => Promise<boolean>
  onRetry: () => void
}

/** 항목 한 줄: 이름, 평가 칸(누르면 상·중·하), 인라인 메모, 저장 실패 안내 */
function ItemRow({
  item,
  expanded,
  pickerOpen,
  failure,
  onToggleExpand,
  onOpenPicker,
  onPick,
  onCommitMemo,
  onRetry,
}: Props) {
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

        {pickerOpen ? (
          <div className="rating-picker" role="group" aria-label={`${item.name} 평가 선택`} data-rating-picker>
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
        ) : item.rating ? (
          <button
            type="button"
            className={`rating-badge rating-${item.rating}`}
            aria-label={`평가 ${RATING_LABEL[item.rating]}, 바꾸기`}
            onClick={onOpenPicker}
          >
            {RATING_LABEL[item.rating]}
          </button>
        ) : (
          <button
            type="button"
            className="rating-none"
            aria-label="아직 평가하지 않았어요, 평가하기"
            onClick={onOpenPicker}
          >
            ›
          </button>
        )}
      </div>

      <MemoField label={`${item.name} 메모`} saved={item.memo} onCommit={onCommitMemo} />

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
