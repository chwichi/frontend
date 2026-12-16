import './GuideCard.css'

/** 평가 안내 카드 (화면 명세 SCR-08). 체크리스트 목록 위에 항상 보여줌 */
function GuideCard() {
  return (
    <section className="card guide-card" aria-labelledby="guide-title">
      <h2 id="guide-title" className="card-title">
        평가는 이렇게 해요
      </h2>
      <dl>
        <div>
          <dt>상</dt>
          <dd>기분이 좋아지거나 스트레스가 풀렸어요</dd>
        </div>
        <div>
          <dt>중</dt>
          <dd>특별히 좋지도, 싫지도 않았어요</dd>
        </div>
        <div>
          <dt>하</dt>
          <dd>시작하기 전부터 내키지 않았거나, 경험하는 동안 지루하고 귀찮거나 불쾌했어요</dd>
        </div>
      </dl>
      <p className="text-sub">경험하지 않은 항목의 '하'는 권장하지 않아요</p>
    </section>
  )
}

export default GuideCard
