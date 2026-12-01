import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { BookingSheet } from '../components/Group'
import TabBar from '../components/TabBar'
import infoIcon from '../assets/icon-info.svg'
import leftIcon from '../assets/icon-left.svg'
import { BUNDLES } from '../group'
import './group.css'

const SEAT_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F']
const VISIBLE_ROWS = 9
const WING_ROWS = [11, 12, 13, 14]

// 고른 묶음이 보이도록 9열만 보여 준다 (Figma: 1·3위는 19–27열, 2위는 11–19열)
function getFirstRow(row: number) {
  return row <= 19 ? 11 : 19
}

function GroupSeatMapPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const isMember = searchParams.get('role') === 'member'
  const [isBookingOpen, setIsBookingOpen] = useState(false)
  const bundle = BUNDLES.find((item) => item.rank === Number(searchParams.get('best'))) ?? BUNDLES[0]
  const firstRow = getFirstRow(bundle.row)
  const rows = Array.from({ length: VISIBLE_ROWS }, (_, index) => firstRow + index)

  function handleSelect(rank: number) {
    const params = new URLSearchParams(searchParams)
    params.set('best', String(rank))
    setSearchParams(params, { replace: true })
  }

  function getSeatClass(seat: string) {
    if (bundle.seats.includes(seat)) return 'map-seat map-seat--picked'
    if (BUNDLES.some((other) => other.seats.includes(seat))) return 'map-seat map-seat--other'
    return 'map-seat'
  }

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <div className="group-title map-title">
          <button type="button" className="map-back" aria-label="뒤로" onClick={() => navigate(-1)}>
            <img src={leftIcon} alt="" width={20} height={20} />
          </button>
          <h1>B737-800 좌석맵</h1>
        </div>
      </header>

      <div className="map-tabs" role="tablist">
        {BUNDLES.map((item) => (
          <button
            key={item.rank}
            type="button"
            role="tab"
            aria-selected={item.rank === bundle.rank}
            className={`group-chip${item.rank === bundle.rank ? ' group-chip--selected' : ''}`}
            onClick={() => handleSelect(item.rank)}
          >
            BEST {item.rank}
          </button>
        ))}
      </div>

      <p className="group-sub map-caption">
        {bundle.rank}위 - {bundle.seats.join('·')} · 그룹 {bundle.score}점
      </p>

      <p className="map-legend">
        <span className="map-legend-item">
          <i className="map-swatch" />
          선택한 묶음
        </span>
        <span className="map-legend-item">
          <i className="map-swatch map-swatch--other" />
          다른 후보 묶음
        </span>
        {bundle.assignments.map(({ member, seat }) => (
          <span key={seat} className="map-legend-item">
            <b>{member.initial}</b>
            {member.name} {seat}
          </span>
        ))}
      </p>

      <section className="map-card">
        <p>▲ FRONT / 출입문</p>
        <ol className="map-rows">
          {rows.map((row) => (
            <li key={row} className={`map-row${WING_ROWS.includes(row) ? ' map-row--wing' : ''}`}>
              <span className="map-row-number">{row}</span>
              {SEAT_COLUMNS.map((column) => {
                const seat = `${row}${column}`
                const person = bundle.assignments.find((item) => item.seat === seat)
                return (
                  <span key={column} className={getSeatClass(seat)}>
                    {person ? person.member.initial : column}
                  </span>
                )
              })}
            </li>
          ))}
        </ol>
        <p className="map-note">날개 영역 11–14열 · 예정 기종 기준 배치</p>
      </section>

      <footer className="screen-footer group-footer">
        {isMember ? (
          <p className="member-notice">
            <img src={infoIcon} alt="" width={16} height={16} />
            대표자가 예매를 진행해요
          </p>
        ) : (
          <Button onClick={() => setIsBookingOpen(true)}>항공사에서 {bundle.seats.length}명 예매하기</Button>
        )}
      </footer>

      <TabBar />

      {isBookingOpen && <BookingSheet bundle={bundle} onClose={() => setIsBookingOpen(false)} />}
    </main>
  )
}

export default GroupSeatMapPage
