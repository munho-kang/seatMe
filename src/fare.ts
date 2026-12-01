// 좌석 추가금(사전 좌석 지정 요금)을 화면 문구로 바꾼다. 항공사 공식 온라인 구매가, 편도 1석 기준이다
// (server/seatmaps/*.json의 seatFees — 노선 · 출발일에 따라 서버가 골라 준다).
// 항공권 운임은 2026-12-01부터 보여 주지 않는다 (server/config.ts fareEnabled)
import type { Seat } from './seatMap'

export function won(amount: number) {
  return `${amount.toLocaleString('ko-KR')}원`
}

// 좌석 하나의 추가금 문구
export function seatFeeLine(seat: Pick<Seat, 'fee' | 'feeZone' | 'cabin'>) {
  if (seat.cabin !== 'economy') return '별도 운임 좌석이에요'
  if (seat.fee === null) return '좌석 지정 요금은 항공사에서 확인해 주세요'
  if (seat.fee === 0) return '좌석 지정 무료'
  return `좌석 지정 +${won(seat.fee)}${seat.feeZone ? ` (${seat.feeZone})` : ''}`
}
