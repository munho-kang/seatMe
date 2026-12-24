import { useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import RecommendStatus from '../components/RecommendStatus'
import SelectableCard from '../components/SelectableCard'
import TabBar from '../components/TabBar'
import { seatCount } from '../booking'
import { seatFeeShort } from '../fare'
import { getRouteTitle } from '../flights'
import { accountNickname, profileCaption, wantedSide } from '../seatProfile'
import { useRecommendation, type ScoreItem } from '../recommend'
import { legLabel } from '../roundTrip'
import { isSimple } from '../simple'
import { seatMapUrl, seatSpot, type SeatMap } from '../seatMap'
import { useJson } from '../useJson'
import './RecommendPage.css'

// 서버가 준 항목 이름을 카드 문구로 바꾸는 표. 문구는 임시다 (디자인 확인).
// position은 원하는 쪽(창가 · 통로)에 따라 달라 아래에서 따로 만든다
const FEATURE_LABELS: Record<Exclude<ScoreItem, 'position'>, string> = {
  sunlight: '햇빛 적음',
  view: '전망 좋음',
  quietness: '비교적 조용',
  turbulence: '흔들림 적음',
  quickExit: '빠른 하차',
}

const TRADEOFF_LABELS: Record<Exclude<ScoreItem, 'position'>, string> = {
  sunlight: '햇빛이 들 수 있어요',
  view: '전망은 보통',
  quietness: '조용함은 보통',
  turbulence: '흔들림은 보통',
  quickExit: '빠른 하차는 보통',
}

function RecommendPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const recommendation = useRecommendation(searchParams)
  // 주소의 seat이 지금 추천 좌석일 때만 선택으로 본다 (취향이 바뀌어 TOP 3가 달라졌을 수 있다).
  // 아직 고르지 않았으면 1위를 골라 둔다 (좌석맵 · 좌석 상세 화면과 같은 약속). 그래야 아래 버튼이 처음부터 보인다
  const seatParam = searchParams.get('seat')
  const selectedSeat = recommendation?.seats.some((item) => item.seat === seatParam)
    ? seatParam
    : recommendation?.seats[0]?.seat
  // 좌석끼리 다른 점(어느 쪽 · 몇 번째 줄 · 추가금)은 배치도에 있다 (좌석맵 화면과 같은 창구).
  // 잘 맞는 조건만 적으면 세 장의 글자가 똑같아진다. 배치도를 못 받으면(null) 그 두 줄만 뺀다
  const seatMapId = recommendation?.seatMapId
  const { data: seatMap } = useJson<SeatMap>(seatMapId ? seatMapUrl(seatMapId, searchParams) : null)
  const side = wantedSide(searchParams)
  // 왕복이면 어느 편의 추천인지 적는다 (가는 편 좌석을 고른 뒤 같은 화면이 오는 편으로 한 번 더 열린다)
  const leg = legLabel(searchParams)
  const people = seatCount(searchParams)

  function handleSelect(seat: string) {
    const params = new URLSearchParams(searchParams)
    params.set('seat', seat)
    setSearchParams(params, { replace: true })
  }

  return (
    <main className="screen screen--tab-bar recommend-screen">
      <header className="screen-header screen-header--caption">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="screen-title screen-title--route">{accountNickname() ? `${accountNickname()}님에게` : '나에게'} 잘 맞는 좌석</h1>
        <p className="screen-caption recommend-caption">
          {leg && `${leg} · ${getRouteTitle(searchParams)} · `}
          {profileCaption(searchParams)}
        </p>
        {/* 기상청 예보 한 줄. 점수에는 들어가지 않는 보조 설명이다. 자리와 모양은 임시다 (디자인 확인) */}
        {recommendation?.weatherNote && <p className="screen-caption recommend-weather">{recommendation.weatherNote}</p>}
      </header>

      {!recommendation && <RecommendStatus isFailed={recommendation === null} />}

      {/* 이 화면의 추천은 늘 한 사람 기준이다. 둘 이상이면 알리고 함께 찾기로 이어 준다 (간략화는 여행 설정을 건너뛰어 여기가 유일한 길이다).
          문구와 모양은 임시다 (디자인 확인) */}
      {recommendation && people > 1 && (
        <section className="recommend-together">
          <p className="recommend-together-title">한 사람 기준 추천이에요</p>
          <p className="recommend-together-desc">{people}명이 붙어 앉을 자리는 함께 찾기에서 볼 수 있어요</p>
          <Button size="sm" variant="tonal" onClick={() => navigate(`/flight/trip?${searchParams}`, { state: { together: true } })}>
            함께 앉을 자리 찾기
          </Button>
        </section>
      )}

      <div className="recommend-list">
        {recommendation?.seats.map((item) => {
          const spot = seatMap && seatSpot(seatMap, item.seat)
          return (
            <SelectableCard
              key={item.seat}
              className="recommend-card"
              isSelected={selectedSeat === item.seat}
              onSelect={() => handleSelect(item.seat)}
            >
              <span className="recommend-card-head">
                <span className="recommend-card-rank">
                  {item.rank}위 - {item.seat}
                </span>
                <span className="recommend-card-score">{item.score}점</span>
              </span>
              {/* 불러오는 동안에도 줄 자리는 잡아 둔다 (카드 높이가 바뀌지 않게) */}
              {seatMap !== null && (
                <span className="recommend-card-spot">{spot ? `${spot.side} · 앞에서 ${spot.nth}번째 줄` : '\u00a0'}</span>
              )}
              <span className="recommend-card-features">
                {item.features.map((feature) => (feature === 'position' ? side : FEATURE_LABELS[feature])).join(' · ') ||
                  '두드러지는 조건 없음'}
              </span>
              <span className="recommend-card-tradeoff">
                아쉬운 점:{' '}
                {item.tradeoff === null
                  ? '특별히 없어요'
                  : item.tradeoff === 'position'
                    ? `${side}가 아니에요`
                    : TRADEOFF_LABELS[item.tradeoff]}
              </span>
              {seatMap !== null && (
                <span className="recommend-card-fee">
                  {spot ? `좌석 지정 ${seatFeeShort(spot.seat) ?? '요금은 항공사에서 확인'}` : '\u00a0'}
                </span>
              )}
            </SelectableCard>
          )
        })}
      </div>

      {selectedSeat && (
        <footer className="screen-footer recommend-footer">
          <Button size="sm" onClick={() => navigate(`/recommend/map?${searchParams}`)}>
            좌석맵에서 확인
          </Button>
          {!isSimple(searchParams) && (
            <Button size="sm" variant="tonal" onClick={() => navigate(`/recommend/compare?${searchParams}`)}>
              TOP 3 한눈에 비교
            </Button>
          )}
        </footer>
      )}

      <TabBar />
    </main>
  )
}

export default RecommendPage
