import { Link, useNavigate, useSearchParams } from 'react-router'
import BackButton from '../components/BackButton'
import Button from '../components/Button'
import RecommendStatus from '../components/RecommendStatus'
import TabBar from '../components/TabBar'
import { seatFeeShort } from '../fare'
import { useRecommendation, type RecommendedSeat, type ScoreItem } from '../recommend'
import { seatMapUrl, seatSpot, type SeatMap } from '../seatMap'
import { useJson } from '../useJson'
import './ComparePage.css'

// 비교표에 보여 줄 항목 (Figma 2014:946의 줄 순서)
const SCORE_ROWS: { label: string; item: ScoreItem }[] = [
  { label: '햇빛', item: 'sunlight' },
  { label: '전망', item: 'view' },
  { label: '조용함', item: 'quietness' },
  { label: '빠른 하차', item: 'quickExit' },
]

// 아쉬운 항목의 짧은 이름. 문구는 임시다 (디자인 확인)
const TRADEOFF_LABELS: Record<ScoreItem, string> = {
  sunlight: '햇빛',
  view: '전망',
  quietness: '소음',
  turbulence: '흔들림',
  quickExit: '하차',
  position: '자리 위치',
}

// 항목 점수(0~1)를 말로 바꾼다. 기준은 임시다 (디자인 확인).
// "좋음"의 0.7은 서버가 "잘 맞는 항목"으로 치는 기준과 같다. 서버는 0.7 미만에서만 아쉬운 점을 고르니,
// 이 숫자가 다르면 같은 좌석에 "좋음"과 "아쉬운 점"이 함께 뜬다.
// 항공사가 알려 주지 않은 정보로 어림한 항목(unsure)은 등급을 매기지 않는다:
// 창문이 있는지 모르는 창가의 전망 0.5는 "보통"이 아니라 "모름"이다
function getLevel(seat: RecommendedSeat, item: ScoreItem) {
  if (seat.unsure.includes(item)) return '정보 없음'
  const score = seat.scores[item]
  return score >= 0.8 ? '매우 좋음' : score >= 0.7 ? '좋음' : '보통'
}

// 1위 좌석 칸은 값이 좋을 때만 강조한다 (Figma: "보통"인 줄과 아쉬운 점은 강조하지 않는다).
// 좌석끼리 다른 점(자리 · 줄 · 추가금)은 배치도에서 읽는다. 불러오는 중(undefined)이면 칸을 비워 두고, 못 받으면(null) 그 줄들을 뺀다.
// 세 칸이 모두 "정보 없음"인 줄은 비교할 것이 없어 표에서 빼고 unknown으로 돌려준다 (표 아래에 한 줄로 알린다)
function getCompareRows(seats: RecommendedSeat[], seatMap: SeatMap | null | undefined) {
  const spots = seats.map((seat) => (seatMap ? seatSpot(seatMap, seat.seat) : undefined))
  const scoreRows = SCORE_ROWS.map(({ label, item }) => {
    const values = seats.map((seat) => getLevel(seat, item))
    return { label, values, isFirstHighlighted: values[0] === '매우 좋음' || values[0] === '좋음' }
  })
  const isUnknown = (row: { values: string[] }) => row.values.every((value) => value === '정보 없음')
  const rows = [
    { label: '좌석', values: seats.map((seat) => seat.seat), isFirstHighlighted: true },
    { label: '적합도', values: seats.map((seat) => `${seat.score}점`), isFirstHighlighted: true },
    ...(seatMap === null
      ? []
      : [
          { label: '자리', values: spots.map((spot) => spot?.side ?? ''), isFirstHighlighted: false },
          { label: '앞에서', values: spots.map((spot) => (spot ? `${spot.nth}번째 줄` : '')), isFirstHighlighted: false },
          {
            label: '좌석 요금',
            values: spots.map((spot) => (spot ? (seatFeeShort(spot.seat) ?? '항공사 확인') : '')),
            isFirstHighlighted: false,
          },
        ]),
    ...scoreRows.filter((row) => !isUnknown(row)),
    {
      label: '아쉬운 점',
      values: seats.map((seat) => (seat.tradeoff ? TRADEOFF_LABELS[seat.tradeoff] : '없음')),
      isFirstHighlighted: false,
    },
  ]
  return { rows, unknown: scoreRows.filter(isUnknown).map((row) => row.label) }
}

function ComparePage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const recommendation = useRecommendation(searchParams)
  const seatMapId = recommendation?.seatMapId
  const { data: seatMap } = useJson<SeatMap>(seatMapId ? seatMapUrl(seatMapId, searchParams) : null)
  const compare = recommendation && getCompareRows(recommendation.seats, seatMap)

  return (
    <main className="screen screen--tab-bar">
      <header className="screen-header compare-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="screen-title screen-title--route">세 좌석을 한눈에 비교해요</h1>
        <p className="screen-caption">내가 중요하게 본 조건만 먼저 보여줘요</p>
      </header>

      {compare ? (
        <>
          <table className="compare-table">
            <tbody>
              {compare.rows.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {row.values.map((value, index) => (
                    <td key={index} className={index === 0 && row.isFirstHighlighted ? 'compare-highlight' : undefined}>
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {compare.unknown.length > 0 && (
            <p className="screen-caption compare-note">
              {compare.unknown.join(' · ')}은 항공사가 알려 주지 않은 정보라 비교에서 뺐어요
            </p>
          )}
        </>
      ) : (
        <RecommendStatus isFailed={recommendation === null} />
      )}

      <footer className="compare-nav">
        <Link to={`/recommend?${searchParams}`} className="text-link compare-back">
          추천목록
        </Link>
        <Button size="md" className="compare-map-button" onClick={() => navigate(`/recommend/map?${searchParams}`)}>
          좌석맵에서 확인
        </Button>
      </footer>

      <TabBar />
    </main>
  )
}

export default ComparePage
