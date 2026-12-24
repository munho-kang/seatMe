import { Fragment, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import alertIcon from '../assets/icon-alert-large.svg'
import chevronIcon from '../assets/icon-chevron-down.svg'
import planeIcon from '../assets/icon-plane-large.svg'
import BackButton from '../components/BackButton'
import { BookingButton, BookingGuide } from '../components/Booking'
import { getBookingLink } from '../booking'
import Button from '../components/Button'
import StatusMessage from '../components/StatusMessage'
import TabBar from '../components/TabBar'
import { findSeat, useRecommendation } from '../recommend'
import { legLabel, otherLeg, swapLeg } from '../roundTrip'
import { seatFeeLine } from '../fare'
import { CABIN_NAMES, describeSeat, getWingCaption, seatMapUrl, type Seat, type SeatMap } from '../seatMap'
import { isSimple, rankTitle, simpleStart } from '../simple'
import { useJson } from '../useJson'
import './SeatMapPage.css'

const FACILITY_NAMES = { lavatory: '화장실', galley: '갤리', exit: '비상구' }

// 배치도 하나를 그린다. 좌석 위치는 cabins의 글자 순서(띄어쓴 곳이 통로)와 좌석의 열 번호 · 글자로 정한다
function SeatPlan({ seatMap }: { seatMap: SeatMap }) {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  // 정보를 보려고 누른 좌석. 추천 좌석 선택(URL의 seat)과 따로 둔다
  const [viewedSeat, setViewedSeat] = useState<string>()
  // 아래 칸은 좌석맵을 덜 가리게 접어 둔다. 한 번 펼치면 다른 좌석을 눌러도 펼친 채로 둔다
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const selectedSeatRef = useRef<HTMLButtonElement>(null)
  const hasScrolled = useRef(false)

  const seats = new Map(seatMap.seats.map((seat) => [seat.seat, seat]))
  // 추천 TOP 3. 주소의 seatMap으로 계산하니 다른 배치를 고르면 그 배치로 다시 계산된다.
  // 추천을 못 받았으면(불러오는 중 · 실패) 추천 표시 없이 배치도만 보여 준다
  const recommendation = useRecommendation(searchParams)
  const recommendedSeats = (recommendation?.seats ?? []).map((item) => item.seat).filter((seat) => seats.has(seat))
  const seatParam = searchParams.get('seat')
  const selectedSeat = seatParam && recommendedSeats.includes(seatParam) ? seatParam : recommendedSeats.at(0)
  const viewed = seats.get(viewedSeat ?? '') ?? seats.get(selectedSeat ?? '')
  // 자세히 보기는 지금 보고 있는 좌석으로 간다. 점수가 없는 좌석(비즈니스석 · 등받이 고정)은 버튼을 감춘다
  const viewedItem = findSeat(recommendation, viewed?.seat)
  const detailSeat = viewedItem?.seat
  const simple = isSimple(searchParams)
  const seatInfo = viewed && describeSeat(viewed)
  const wingCaption = getWingCaption(seatMap.seats)
  const hasExitSeat = seatMap.seats.some((seat) => seat.exitRow)

  // 처음 열 때 한 번만 추천 좌석이 있는 줄로 내려간다. 추천이 늦게 와서 이미 다른 좌석을 눌렀으면 움직이지 않는다
  useEffect(() => {
    if (hasScrolled.current || !selectedSeat) return
    hasScrolled.current = true
    if (!viewedSeat) selectedSeatRef.current?.scrollIntoView({ block: 'center' })
  }, [selectedSeat, viewedSeat])

  function handleSeat(seat: string) {
    setViewedSeat(seat)
    if (!recommendedSeats.includes(seat)) return
    const params = new URLSearchParams(searchParams)
    params.set('seat', seat)
    setSearchParams(params, { replace: true })
  }

  function handleDetail() {
    if (!detailSeat) return
    const params = new URLSearchParams(searchParams)
    params.set('seat', detailSeat)
    navigate(`/recommend/seat?${params}`)
  }

  function renderSeat(seat: Seat | undefined, key: number) {
    // 그 열에 없는 좌석은 자리만 비워 둔다
    if (!seat) return <span key={key} className="seat seat--none" />
    const isRecommended = recommendedSeats.includes(seat.seat)
    const classes = [
      'seat',
      seat.seat === selectedSeat ? 'seat--selected' : isRecommended && 'seat--recommended',
      // 비상구 좌석은 좌석 하나 단위다 (한 열의 일부만 비상구 좌석인 배치가 있다)
      seat.exitRow && 'seat--exit',
      seat === viewed && 'seat--viewed',
    ]
    return (
      <button
        key={key}
        ref={seat.seat === selectedSeat ? selectedSeatRef : undefined}
        type="button"
        className={classes.filter(Boolean).join(' ')}
        aria-label={`${isRecommended ? '추천 좌석 ' : ''}${seat.seat}${seat.exitRow ? ' 비상구 좌석' : ''}`}
        aria-pressed={seat === viewed}
        onClick={() => handleSeat(seat.seat)}
      >
        {seat.column}
      </button>
    )
  }

  // 그 열 바로 뒤의 화장실 · 갤리 · 비상구를 왼쪽 / 가운데 / 오른쪽으로 나눠 적는다
  function renderFacilities(afterRow: number) {
    const facilities = seatMap.facilities.filter((facility) => facility.afterRow === afterRow)
    if (!facilities.length) return null
    // 같은 자리에 같은 시설이 둘이면(가운데 갤리 둘 등) 이름은 한 번만 적는다
    const namesOn = (side: 'left' | 'center' | 'right') =>
      [
        ...new Set(
          facilities
            .filter((facility) => facility.side === side || (facility.side === 'both' && side !== 'center'))
            .map((facility) => FACILITY_NAMES[facility.type]),
        ),
      ].join(' · ')
    return (
      <div className="seat-facilities">
        <span>{namesOn('left')}</span>
        <span>{namesOn('center')}</span>
        <span>{namesOn('right')}</span>
      </div>
    )
  }

  return (
    <>
      <section className="seat-map">
        <p className="seat-map-front">▲ FRONT / 출입문</p>
        <div className="seat-map-rows">
          {renderFacilities(0)}
          {seatMap.cabins.map((cabin, index) => (
            <Fragment key={cabin.fromRow}>
              {cabin.class !== seatMap.cabins[index - 1]?.class && <p className="seat-cabin">{CABIN_NAMES[cabin.class]}</p>}
              {Array.from({ length: cabin.toRow - cabin.fromRow + 1 }, (_, offset) => cabin.fromRow + offset).map((row) => (
                <Fragment key={row}>
                  {/* 좌석이 하나도 없는 열 번호는 줄을 그리지 않는다 */}
                  {[...cabin.seats].some((column) => seats.has(`${row}${column}`)) && (
                    <div className="seat-row">
                      <span className="seat-row-number">{row}</span>
                      <div className="seat-row-seats">
                        {[...cabin.seats].map((column, position) =>
                          column === ' ' ? (
                            <span key={position} className="seat-aisle" />
                          ) : (
                            renderSeat(seats.get(`${row}${column}`), position)
                          ),
                        )}
                      </div>
                    </div>
                  )}
                  {renderFacilities(row)}
                </Fragment>
              ))}
            </Fragment>
          ))}
        </div>
        {wingCaption && <p className="seat-map-wing">{wingCaption}</p>}
        {(recommendedSeats.length > 0 || hasExitSeat) && (
          <p className="seat-map-legend">
            {recommendedSeats.length > 0 && (
              <span>
                <i className="seat-legend-mark seat--recommended" />
                추천 좌석
              </span>
            )}
            {hasExitSeat && (
              <span>
                <i className="seat-legend-mark seat--exit" />
                비상구 좌석
              </span>
            )}
          </p>
        )}
      </section>

      {/* 좌석 정보 칸은 처음부터 자리를 차지한다 (좌석을 누른 뒤에 나타나면 방금 누른 좌석을 가린다) */}
      <footer className="screen-footer seat-map-footer">
        <div className="seat-info">
          {viewed && seatInfo ? (
            <>
              <button
                type="button"
                className="seat-info-toggle"
                aria-expanded={isInfoOpen}
                aria-controls="seat-info-details"
                onClick={() => setIsInfoOpen(!isInfoOpen)}
              >
                <span className="seat-info-title" aria-live="polite">
                  {viewedItem ? rankTitle(viewedItem, recommendation?.seats.includes(viewedItem) ?? false) : viewed.seat}
                </span>
                {/* 문구는 임시다 (디자인 확인) */}
                <span className="seat-info-more">
                  {isInfoOpen ? '접기' : '좌석 정보'}
                  <img src={chevronIcon} alt="" width={6} height={11} />
                </span>
              </button>
              <div id="seat-info-details" className="seat-info-details" hidden={!isInfoOpen}>
                <p>{seatInfo.facts.join(' · ')}</p>
                <p>{seatFeeLine(viewed)}</p>
                {seatInfo.unknowns.length > 0 && <p>항공사가 알려 주지 않은 정보: {seatInfo.unknowns.join(' · ')}</p>}
                {simple && viewedItem && <SimpleBookingGuide seat={viewedItem.seat} />}
              </div>
            </>
          ) : (
            <p className="seat-info-empty">좌석을 누르면 좌석 정보를 볼 수 있어요</p>
          )}
        </div>
        {simple ? (
          viewedItem && <SimpleBooking seat={viewedItem.seat} score={viewedItem.score} />
        ) : (
          detailSeat && <Button onClick={handleDetail}>{detailSeat} 자세히 보기</Button>
        )}
      </footer>
    </>
  )
}

// 간략화 왕복에서 오는 편을 고르는 중이면, 앞서 고른 가는 편의 주소와 좌석. 아니면 undefined
function getOutbound(searchParams: URLSearchParams) {
  const params = searchParams.get('leg') === 'return' ? otherLeg(searchParams) : null
  const seat = params?.get('seat')
  return params && seat ? { params, seat } : undefined
}

function FindOtherFlight() {
  const navigate = useNavigate()
  return (
    // 문구는 임시다 (디자인 확인)
    <button type="button" className="text-link" onClick={() => navigate(simpleStart(true))}>
      다른 항공편 찾기
    </button>
  )
}

// 왕복 가는 편은 예매 대신 오는 편 고르기로 이어진다
function isOutboundFirst(searchParams: URLSearchParams) {
  return otherLeg(searchParams) !== null && searchParams.get('leg') !== 'return'
}

// 간략화: 펼쳤을 때만 보이는 예매 안내
function SimpleBookingGuide({ seat }: { seat: string }) {
  const [searchParams] = useSearchParams()
  if (isOutboundFirst(searchParams) || !getBookingLink(searchParams)) return null
  const outbound = getOutbound(searchParams)
  return (
    <div className="seat-map-booking">
      {outbound && <BookingGuide params={outbound.params} seat={outbound.seat} label="가는 편" />}
      <BookingGuide params={searchParams} seat={seat} label={outbound ? '오는 편' : null} />
      {/* 문구는 임시다 (디자인 확인) */}
      <p>빈 좌석인지는 항공사 화면에서 확인해 주세요</p>
      <FindOtherFlight />
    </div>
  )
}

// 간략화: 좌석 상세 화면을 건너뛰니, 좌석맵 아래쪽이 예매 버튼 · 왕복 이어 가기를 맡는다 (SeatDetailPage footer와 같은 규칙)
function SimpleBooking({ seat, score }: { seat: string; score: number }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const outbound = getOutbound(searchParams)
  // 다른 편 추천은 여기서만 읽는다 (기존 버전은 요청이 늘지 않는다)
  const otherRecommendation = useRecommendation(otherLeg(searchParams) ?? searchParams)

  if (isOutboundFirst(searchParams)) {
    const params = new URLSearchParams(searchParams)
    params.set('seat', seat)
    return <Button onClick={() => navigate(`/recommend?${swapLeg(params)}`)}>오는 편 좌석 고르기</Button>
  }

  // 예매 주소를 모르는 항공사면 막다른 화면이 되지 않게 다른 항공편 찾기를 버튼 자리에 둔다
  if (!getBookingLink(searchParams)) return <FindOtherFlight />

  return (
    <div className="seat-map-booking-buttons">
      {outbound && (
        <BookingButton
          params={outbound.params}
          seat={outbound.seat}
          score={findSeat(otherRecommendation, outbound.seat)?.score}
          leg="가는 편"
        />
      )}
      <BookingButton params={searchParams} seat={seat} score={score} leg={legLabel(searchParams)} />
    </div>
  )
}

function SeatMapPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  // 항공편을 고를 때 목록 화면이 URL에 실어 둔 값이다 (FlightResultsPage.handleSelect)
  const seatMapId = searchParams.get('seatMap')
  const candidates = searchParams.get('seatMaps')?.split(',').filter(Boolean) ?? []
  // 값이 없으면 확정이 아닌 것으로 본다 (모르는데 확정인 것처럼 보이면 안 된다)
  const isConfirmed = searchParams.get('seatMapConfirmed') === 'true'

  const { data: seatMap, retry } = useJson<SeatMap>(seatMapId ? seatMapUrl(seatMapId, searchParams) : null)
  // 후보가 여럿일 때만, 고르기 칸에 보여 줄 배치 이름을 받는다
  const { data: summary } = useJson<{ seatMaps: { id: string; name: string }[] }>(
    candidates.length > 1 ? '/api/seatmaps' : null,
  )
  const candidateNames = new Map(summary?.seatMaps.map(({ id, name }) => [id, name]))

  // 두 기종이 함께 쓰는 배치는 배치도의 기종 이름이 하나뿐이라, 항공편의 기종 이름을 먼저 쓴다
  const aircraft = searchParams.get('aircraft') || seatMap?.aircraft
  const leg = legLabel(searchParams)

  function handleCandidate(id: string) {
    const params = new URLSearchParams(searchParams)
    params.set('seatMap', id)
    setSearchParams(params, { replace: true })
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="screen-header seat-map-header">
        <p className="logo">
          <BackButton />
          SeatME
        </p>
        <h1 className="screen-title screen-title--route">{aircraft ? `${aircraft} 좌석맵` : '좌석맵'}</h1>
        {seatMap && (
          <p className="screen-caption">
            {leg && `${leg} · `}
            {seatMap.seatCount}석
          </p>
        )}
      </header>

      {seatMapId && !isConfirmed && (
        <div className="seat-map-notice">
          <p>같은 기종이라도 좌석 배치가 여러 가지예요. 실제로 타는 비행기와 다를 수 있어요.</p>
          {candidates.length > 1 && (
            <label>
              다른 배치 보기
              <select value={seatMapId} onChange={(event) => handleCandidate(event.target.value)}>
                {candidates.map((id) => (
                  <option key={id} value={id}>
                    {candidateNames.get(id) ?? id}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {!seatMapId ? (
        <StatusMessage icon={planeIcon} title="이 항공편은 좌석 배치도가 아직 없어요" description="기종이 정해지면 볼 수 있어요">
          <Button size="pill" onClick={() => navigate(-1)}>
            이전으로
          </Button>
        </StatusMessage>
      ) : seatMap === undefined ? (
        <p className="loading-text" aria-busy="true">
          좌석 배치도를 불러오고 있어요
        </p>
      ) : seatMap === null ? (
        <StatusMessage
          icon={alertIcon}
          title="좌석 배치도를 불러오지 못했어요"
          description="인터넷 연결을 확인한 뒤 다시 시도해 주세요"
        >
          <Button size="pill" onClick={retry}>
            다시 시도
          </Button>
        </StatusMessage>
      ) : (
        <SeatPlan seatMap={seatMap} />
      )}

      <TabBar />
    </main>
  )
}

export default SeatMapPage
