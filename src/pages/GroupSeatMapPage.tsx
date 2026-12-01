import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import Button from '../components/Button'
import { BookingSheet, GroupStatus } from '../components/Group'
import TabBar from '../components/TabBar'
import infoIcon from '../assets/icon-info.svg'
import leftIcon from '../assets/icon-left.svg'
import { bundleFeeLine, toBundles, useGroup } from '../group'
import { seatMapUrl, type SeatMap } from '../seatMap'
import { useJson } from '../useJson'
import './group.css'

// 고른 묶음 둘레만 이만큼의 열을 보여 준다 (묶음 앞 3열부터)
const VISIBLE_ROWS = 9
const ROWS_BEFORE = 3

// 묶음 좌석맵 (?g=그룹 id&best=순위). 실제 배치도(/api/seatmaps)로 고른 묶음과 다른 후보 묶음을 표시한다
function GroupSeatMapPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { group, error, reload } = useGroup(searchParams.get('g'))
  const flight = group?.flight
  const { data: seatMap } = useJson<SeatMap>(
    flight ? seatMapUrl(flight.seatMap, new URLSearchParams({ from: flight.from, to: flight.to, date: flight.date })) : null,
  )
  const [isBookingOpen, setIsBookingOpen] = useState(false)

  if (!group) return <GroupStatus error={error} onRetry={reload} />
  const bundles = toBundles(group)
  if (bundles.length === 0) return <GroupStatus error="GROUP_NOT_FOUND" onRetry={reload} />

  const isHost = group.me?.isHost === true
  const bundle = bundles.find((item) => item.rank === Number(searchParams.get('best'))) ?? bundles[0]

  function handleSelect(rank: number) {
    const params = new URLSearchParams(searchParams)
    params.set('best', String(rank))
    setSearchParams(params, { replace: true })
  }

  function getSeatClass(seat: string) {
    if (bundle.seats.includes(seat)) return 'map-seat map-seat--picked'
    if (bundles.some((other) => other.seats.includes(seat))) return 'map-seat map-seat--other'
    return 'map-seat'
  }

  // 일반석 열 번호 (건너뛰는 번호가 있다)와 날개 위 열
  const rows = seatMap ? [...new Set(seatMap.seats.filter((s) => s.cabin === 'economy').map((s) => s.row))].sort((a, b) => a - b) : []
  const first = Math.max(0, Math.min(rows.indexOf(bundle.row) - ROWS_BEFORE, rows.length - VISIBLE_ROWS))
  const visible = rows.slice(first, first + VISIBLE_ROWS)
  const wingRows = new Set(seatMap?.seats.filter((s) => s.overWing).map((s) => s.row))
  const wing = [...wingRows].sort((a, b) => a - b)
  const seats = new Set(seatMap?.seats.map((s) => s.seat))
  const columnsOf = (row: number) => seatMap?.cabins.find((cabin) => row >= cabin.fromRow && row <= cabin.toRow)?.seats ?? bundle.columns
  const isWide = bundle.columns.replaceAll(' ', '').length > 6

  return (
    <main className="screen screen--tab-bar">
      <header className="group-header">
        <p className="logo">SeatME</p>
        <div className="group-title map-title">
          <button type="button" className="map-back" aria-label="뒤로" onClick={() => navigate(-1)}>
            <img src={leftIcon} alt="" width={20} height={20} />
          </button>
          <h1>{group.flight.aircraft || group.flight.aircraftCode} 좌석맵</h1>
        </div>
      </header>

      <div className="map-tabs" role="tablist">
        {bundles.map((item) => (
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
      <p className="group-sub map-caption">{bundleFeeLine(bundle)}</p>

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
        {seatMap === undefined ? (
          <p className="map-note">좌석 배치도를 불러오고 있어요</p>
        ) : seatMap === null ? (
          <p className="map-note">좌석 배치도를 불러오지 못했어요</p>
        ) : (
          <ol className="map-rows">
            {visible.map((row) => (
              <li key={row} className={`map-row${wingRows.has(row) ? ' map-row--wing' : ''}${isWide ? ' map-row--wide' : ''}`}>
                <span className="map-row-number">{row}</span>
                {[...columnsOf(row)].map((column, index) => {
                  if (column === ' ') return <i key={index} className="map-aisle" />
                  const seat = `${row}${column}`
                  if (!seats.has(seat)) return <span key={index} className="map-seat map-seat--none" />
                  const person = bundle.assignments.find((item) => item.seat === seat)
                  return (
                    <span key={index} className={getSeatClass(seat)}>
                      {person ? person.member.initial : column}
                    </span>
                  )
                })}
              </li>
            ))}
          </ol>
        )}
        <p className="map-note">
          {wing.length > 0 ? `날개 영역 ${wing[0]}–${wing[wing.length - 1]}열 · ` : ''}예정 기종 기준 배치
        </p>
      </section>

      <footer className="screen-footer group-footer">
        {isHost && group.closed ? (
          <Button onClick={() => setIsBookingOpen(true)}>항공사에서 {bundle.seats.length}명 예매하기</Button>
        ) : isHost ? (
          <Button onClick={() => navigate(`/group/analyzing?g=${group.id}`)}>이 결과로 확정하기</Button>
        ) : (
          <p className="member-notice">
            <img src={infoIcon} alt="" width={16} height={16} />
            {group.closed ? '대표자가 예매를 진행해요' : '대표자가 확정하면 예매를 진행해요'}
          </p>
        )}
      </footer>

      <TabBar />

      {isBookingOpen && (
        <BookingSheet
          group={group}
          bundle={bundle}
          others={bundles.filter((other) => other.rank !== bundle.rank)}
          onClose={() => setIsBookingOpen(false)}
        />
      )}
    </main>
  )
}

export default GroupSeatMapPage
