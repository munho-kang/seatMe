import { seatMaps } from './repository.ts'
import { applyFees } from './seatMap.ts'

// 화면이 부르는 창구 — GET /api/seatmaps (요약 목록), GET /api/seatmaps/{id} (배치도 하나).
// 없는 id는 어떤 글자든 404 {"error":"SEAT_MAP_NOT_FOUND"}.

export function seatMapListApi(): Response {
  return Response.json({
    seatMaps: seatMaps.all().map(m => ({ id: m.id, airline: m.airline, aircraft: m.aircraft, name: m.name, seatCount: m.seatCount })),
  })
}

/**
 * id가 null이면(주소를 풀 수 없으면) 없는 배치도다. 좌석 요금은 노선 · 출발일에 따라 달라서 ?from=GMP&to=CJU&date=2026-12-10을 받는다.
 * 셋 다 없어도 되고, 모양이 틀리면 모르는 것으로 본다 (그때는 노선 · 날짜 조건이 없는 요금 규칙만 맞는다).
 */
export function seatMapApi(id: string | null, query = new URLSearchParams()): Response {
  const map = seatMaps.findById(id)
  const file = seatMaps.fileById(id)
  if (!map || !file) return Response.json({ error: 'SEAT_MAP_NOT_FOUND' }, { status: 404 })
  const from = query.get('from') ?? ''
  const to = query.get('to') ?? ''
  const date = query.get('date') ?? ''
  const route = /^[A-Z]{3}$/.test(from) && /^[A-Z]{3}$/.test(to) ? `${from}-${to}` : null
  return Response.json(applyFees(file, map, route, /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null))
}
