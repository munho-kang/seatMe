import { aircraftName } from '../aircraft/names.ts'

/** 좌석을 가리키는 표기. 숫자만 있으면 그 열 전체("14"), 아니면 좌석 하나("11A"). 파일에는 숫자(14)로 적힌 것도 있다. */
type Ref = string | number

/** seats는 빈칸이 통로("ABC DEF"), missing은 없는 좌석(생략하면 없음). */
export type Cabin = { class: string; fromRow: number; toRow: number; seats: string; missing?: Ref[] | null }
export type RowRange = { fromRow: number; toRow: number }
export type Facility = { type: string; afterRow: number; side: string }
/**
 * 국내선 일반석 사전 좌석 요금 규칙 하나 (항공권 운임과 따로 내는 돈, 편도 1석 · 온라인 구매가 · 원).
 * routes는 이 규칙이 맞는 노선 ["GMP-CJU", "CJU-GMP"] (방향마다 적는다), null이면 모든 노선.
 * fromDate · toDate는 맞는 출발일 범위 'YYYY-MM-DD' (양 끝 포함), null이면 끝이 없다.
 * zones는 구역마다 요금과 좌석 표기(열 전체 "15" 또는 좌석 하나 "23F"). 한 좌석이 두 구역에 들면 멈춘다.
 * 일반석인데 어느 구역에도 없는 좌석은 0원이다. 그래서 zones가 []이면 일반석 전 좌석 무료다.
 */
export type SeatFeeRule = {
  source: string; checkedOn: string
  routes: string[] | null; fromDate: string | null; toDate: string | null
  zones: { zone: string; price: number; seats: Ref[] }[]
}
const ROUTE = /^[A-Z]{3}-[A-Z]{3}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * 배치도 파일(server/seatmaps/*.json) 한 개의 모양. 짧은 설명이며, expand가 좌석 목록으로 펼친다.
 * 칸 17개는 전부 적는다. 좌석을 가리키는 표기(missing · extraLegroom · noWindow · noRecline · exitRows)는
 * 숫자만 있으면 그 열 전체("14"), 아니면 좌석 하나("11A")다.
 * officialSeats · overWing · noWindow · noRecline · extraLegroom은 null이 "모름"(항공사가 그 배치에서 공개 안 함),
 * 빈 목록 []은 "공개했고 해당 좌석 없음"이다.
 */
export type SeatMapFile = {
  id: string // 파일 이름과 같다
  airline: string // 편명 앞 두 글자
  aircraftCodes: string[] // 공항공사 기종 코드. 첫 번째가 화면 이름이 된다
  name: string // 공식 페이지의 기종 이름 + 구분
  order: number // 항공사 페이지에 나오는 순서. 같은 항공사 + 기종 안에서 겹치지 않고, 가장 작은 것이 대표
  officialSeats: number[] | null // 공식 좌석 수 목록. null이면 모름
  registrations: string[] | null // 이 배치로 확인된 등록번호. HL + 숫자 4개, 없으면 []
  source: string // 공식 페이지 주소
  checkedOn: string // 본 날짜 YYYY-MM-DD
  cabins: Cabin[] // 객실 순서대로. 열 번호가 건너뛰거나 글자 배열이 바뀌면 나눈다
  exitRows: Ref[] | null // 항공사가 비상구 좌석으로 표시한 열("43" 그 열 전체) 또는 좌석 하나("49D")
  // 목록이면 목록에 있는 좌석만 다리 공간이 넓다 (비상구 좌석도 항공사가 넓다고 한 것만 적는다).
  // null이면 그 배치에 다리 공간 표시가 없다는 뜻이고, 그때만 비상구 좌석을 넓다고 본다. 표시가 없는 배치에 []를 쓰면 안 된다.
  extraLegroom: Ref[] | null
  overWing: RowRange | null // 날개 위 열 범위. null이면 모름
  noWindow: Ref[] | null // 창문 없는 창가 좌석. 열 전체("29")는 그 열의 창가 좌석, 좌석 하나는 창가 좌석이어야 한다
  noRecline: Ref[] | null // 등받이가 고정된 좌석
  // afterRow는 "이 열 바로 뒤"이고 0은 맨 앞. lavatory · galley가 하나도 없으면 nearLavatory는 모름(null)이다.
  facilities: Facility[] | null
  // 좌석 요금 규칙들. 노선 · 출발일에 맞는 첫 규칙을 쓴다 (applyFees). null이거나 맞는 규칙이 없으면 모름
  seatFees: SeatFeeRule[] | null
}

/** null은 "항공사가 알려 주지 않아 모름"이다. */
export type Seat = {
  seat: string
  row: number
  column: string
  cabin: string
  side: string
  position: string
  hasWindow: boolean | null
  overWing: boolean | null
  exitRow: boolean
  zone: string
  nearLavatory: boolean | null
  noRecline: boolean | null
  extraLegroom: boolean
  // 좌석 요금(원). 0은 무료, null은 모름 (파일에 요금이 없거나 일반석이 아님 — 일반석이 아니면 별도 운임이다)
  fee: number | null
  feeZone: string | null // 요금 구역 이름. 무료이거나 모르면 null
}

/** 화면으로 나가는 배치도: 파일의 짧은 설명을 좌석 하나하나로 펼친 것. */
export type SeatMap = {
  id: string
  airline: string
  aircraft: string
  name: string
  seatCount: number
  source: string
  checkedOn: string
  cabins: { class: string; fromRow: number; toRow: number; seats: string }[]
  seats: Seat[]
  facilities: Facility[]
  seatFees: { source: string; checkedOn: string } | null // 고른 좌석 요금 규칙의 출처. null이면 요금을 모른다
}

const CLASSES = new Set(['first', 'business', 'premium', 'economy'])
const FACILITY_TYPES = new Set(['lavatory', 'galley', 'exit'])
const SIDES = new Set(['left', 'right', 'center', 'both'])
const SEATS = /^[A-Z]+( [A-Z]+)*$/
const REF = /^(\d+)([A-Z]?)$/

/** 열 하나: 열 번호, 어느 객실인지, 선언된 글자 묶음, 그 열에서 빠진 좌석 번호. */
type Row = { number: number; cabin: Cabin; letters: string[]; missing: Set<string> }

/** 틀린 파일이면 "<id>: …" 메시지의 Error로 멈춘다. */
export function expand(f: SeatMapFile): SeatMap {
  const id = f.id
  if (!f.aircraftCodes?.length) throw bad(id, 'aircraftCodes가 비어 있다')
  if (!f.cabins?.length) throw bad(id, 'cabins가 비어 있다')

  const rows = rowsOf(f)
  const rowCount = rows.length
  const rowNumbers = new Set(rows.map(r => r.number))

  // 좌석 만들기 (위치와 구역까지). 특징은 뒤에서 채운다.
  const ids = new Set<string>()
  const seats: Seat[] = []
  const near: boolean[] = new Array(rowCount).fill(false) // 열 위치별 화장실 근처 여부
  let lavatoryKnown = false // 화장실이나 갤리가 하나라도 파일에 있는가
  for (const fac of f.facilities ?? []) {
    if (!FACILITY_TYPES.has(fac.type)) throw bad(id, '정해지지 않은 시설 type: ' + fac.type)
    if (!SIDES.has(fac.side)) throw bad(id, '정해지지 않은 시설 side: ' + fac.side)
    if (fac.afterRow !== 0 && !rowNumbers.has(fac.afterRow)) throw bad(id, 'afterRow가 없는 열이다: ' + fac.afterRow)
    if (fac.type === 'exit') continue
    lavatoryKnown = true
    const p = rows.filter(r => r.number <= fac.afterRow).length // 시설 앞에 있는 열의 수
    for (let i = Math.max(0, p - 2); i <= Math.min(rowCount - 1, p + 1); i++) near[i] = true
  }
  for (let i = 0; i < rowCount; i++) {
    const r = rows[i]
    const zone = ['front', 'middle', 'rear'][Math.floor((i * 3) / rowCount)]
    const groups = r.letters
    for (let g = 0; g < groups.length; g++) {
      const group = groups[g]
      const side = g === 0 ? 'left' : g === groups.length - 1 ? 'right' : 'center'
      for (let c = 0; c < group.length; c++) {
        const window = (g === 0 && c === 0) || (g === groups.length - 1 && c === group.length - 1)
        const position = window ? 'window' : c === 0 || c === group.length - 1 ? 'aisle' : 'middle'
        const seatId = r.number + group[c]
        if (r.missing.has(seatId)) continue
        if (ids.has(seatId)) throw bad(id, '좌석 번호가 겹친다: ' + seatId)
        ids.add(seatId)
        seats.push({
          seat: seatId, row: r.number, column: group[c], cabin: r.cabin.class, side, position,
          hasWindow: null, overWing: null, exitRow: false, zone,
          nearLavatory: lavatoryKnown ? near[i] : null, noRecline: null, extraLegroom: false, fee: null, feeZone: null,
        })
      }
    }
  }

  // 특징 목록이 가리키는 좌석
  const noWindow = f.noWindow == null ? null : windowless(id, f.noWindow, seats)
  const noRecline = f.noRecline == null ? null : refs(id, 'noRecline', f.noRecline, seats)
  const exits = refs(id, 'exitRows', f.exitRows ?? [], seats)
  // 다리 공간 표시가 없으면(null) 비상구 좌석을 넓다고 본다. 목록이 있으면 목록에 있는 좌석만 넓다.
  const legroom = f.extraLegroom == null ? exits : refs(id, 'extraLegroom', f.extraLegroom, seats)
  const wing = f.overWing ?? null
  if (wing !== null && !rows.some(r => r.number >= wing.fromRow && r.number <= wing.toRow))
    throw bad(id, 'overWing 범위에 열이 하나도 없다')
  // 좌석 요금 규칙은 여기서 모두 검사만 하고, 요금은 노선 · 날짜를 아는 applyFees가 붙인다
  if (f.seatFees != null) {
    if (!Array.isArray(f.seatFees) || f.seatFees.length === 0) throw bad(id, 'seatFees는 null이거나 규칙이 하나 이상인 목록이다')
    for (const rule of f.seatFees) checkRule(id, rule, seats)
  }

  const out: Seat[] = seats.map(s => ({
    ...s,
    hasWindow: s.position !== 'window' ? false : noWindow === null ? null : !noWindow.has(s.seat),
    overWing: wing === null ? null : s.row >= wing.fromRow && s.row <= wing.toRow,
    exitRow: exits.has(s.seat),
    noRecline: noRecline === null ? null : noRecline.has(s.seat),
    extraLegroom: legroom.has(s.seat),
  }))

  return {
    id, airline: f.airline, aircraft: aircraftName(f.aircraftCodes[0]), name: f.name, seatCount: out.length,
    source: f.source, checkedOn: f.checkedOn,
    cabins: f.cabins.map(c => ({ class: c.class, fromRow: c.fromRow, toRow: c.toRow, seats: c.seats })),
    seats: out,
    facilities: (f.facilities ?? []).map(fac => ({ type: fac.type, afterRow: fac.afterRow, side: fac.side })),
    seatFees: null,
  }
}

/**
 * 노선 · 출발일에 맞는 좌석 요금을 붙인 배치도 (새 객체, map은 그대로). 맞는 규칙이 없으면 요금은 모두 null(모름)이다.
 * route는 "GMP-CJU", date는 'YYYY-MM-DD'. 모르면 null — 그때는 노선 · 날짜 조건이 없는 규칙만 맞는다.
 */
export function applyFees(f: SeatMapFile, map: SeatMap, route: string | null, date: string | null): SeatMap {
  const rule = (f.seatFees ?? []).find(r =>
    (r.routes == null || (route !== null && r.routes.includes(route)))
    && (r.fromDate == null || (date !== null && date >= r.fromDate))
    && (r.toDate == null || (date !== null && date <= r.toDate)))
  if (!rule) return map
  const zones = zonesOf(f.id, rule, map.seats)
  return {
    ...map,
    seats: map.seats.map(s => s.cabin !== 'economy' ? s
      : { ...s, fee: zones.get(s.seat)?.price ?? 0, feeZone: zones.get(s.seat)?.zone ?? null }),
    seatFees: { source: rule.source, checkedOn: rule.checkedOn },
  }
}

function checkRule(id: string, rule: SeatFeeRule, seats: Seat[]) {
  const keys = Object.keys(rule ?? {}).sort().join(',')
  if (keys !== 'checkedOn,fromDate,routes,source,toDate,zones') throw bad(id, 'seatFees 규칙의 칸이 틀렸다: ' + keys)
  if (typeof rule.source !== 'string' || !DATE.test(rule.checkedOn)) throw bad(id, 'seatFees 규칙의 source · checkedOn이 틀렸다')
  if (rule.routes !== null && (!Array.isArray(rule.routes) || rule.routes.length === 0 || !rule.routes.every(r => ROUTE.test(r))))
    throw bad(id, 'seatFees routes는 null이거나 "GMP-CJU" 모양의 목록이다')
  for (const d of [rule.fromDate, rule.toDate])
    if (d !== null && !DATE.test(d)) throw bad(id, 'seatFees fromDate · toDate는 null이거나 YYYY-MM-DD다: ' + d)
  zonesOf(id, rule, seats)
}

/** 좌석 번호 → 그 좌석의 요금 구역. 구역은 일반석 좌석만 가리킬 수 있다. */
function zonesOf(id: string, fees: SeatFeeRule, seats: Seat[]): Map<string, { zone: string; price: number }> {
  if (!Array.isArray(fees.zones)) throw bad(id, 'seatFees.zones가 배열이 아니다')
  const out = new Map<string, { zone: string; price: number }>()
  for (const z of fees.zones) {
    if (typeof z.zone !== 'string' || z.zone.trim() === '') throw bad(id, 'seatFees 구역 이름이 비었다')
    if (!Number.isInteger(z.price) || z.price <= 0) throw bad(id, `seatFees ${z.zone} 요금은 1원 이상 정수다: ${z.price}`)
    for (const seatId of refs(id, 'seatFees ' + z.zone, z.seats ?? [], seats)) {
      if (seats.find(s => s.seat === seatId)?.cabin !== 'economy') throw bad(id, `seatFees ${z.zone}이(가) 일반석이 아닌 좌석을 가리킨다: ${seatId}`)
      if (out.has(seatId)) throw bad(id, `seatFees에서 ${seatId}가 두 구역에 든다: ${out.get(seatId)!.zone}, ${z.zone}`)
      out.set(seatId, { zone: z.zone, price: z.price })
    }
  }
  return out
}

/** 객실 순서대로 열 목록을 만든다 (통째로 없는 열은 뺀다). 객실 칸 검사도 여기서 한다. */
function rowsOf(f: SeatMapFile): Row[] {
  const id = f.id
  const rows: Row[] = []
  for (const c of f.cabins) {
    if (!CLASSES.has(c.class)) throw bad(id, '정해지지 않은 class: ' + c.class)
    if (c.fromRow > c.toRow) throw bad(id, `fromRow가 toRow보다 크다: ${c.fromRow}>${c.toRow}`)
    if (c.seats == null || !SEATS.test(c.seats))
      throw bad(id, 'seats 표기가 틀렸다 (대문자 글자와 빈칸뿐이어야 한다): ' + c.seats)
    const groups = c.seats.split(' ')
    const letters = new Set<string>()
    for (const group of groups)
      for (const ch of group) {
        if (letters.has(ch)) throw bad(id, 'seats에 같은 글자가 두 번 나온다: ' + ch)
        letters.add(ch)
      }
    const missingRows = new Set<number>()
    const missingSeats = new Set<string>()
    for (const raw of c.missing ?? []) {
      const m = String(raw)
      const mt = REF.exec(m)
      if (!mt) throw bad(id, 'missing 표기가 틀렸다: ' + m)
      const row = Number.parseInt(mt[1], 10)
      if (row < c.fromRow || row > c.toRow) throw bad(id, 'missing이 객실 범위 밖이다: ' + m)
      if (mt[2] === '') missingRows.add(row)
      else if (!letters.has(mt[2])) throw bad(id, 'missing의 좌석이 없다: ' + m)
      else missingSeats.add(m)
    }
    for (let n = c.fromRow; n <= c.toRow; n++) {
      if (missingRows.has(n)) continue
      rows.push({ number: n, cabin: c, letters: groups, missing: missingSeats })
    }
  }
  return rows
}

/** 좌석 목록 표기("14" 열 전체, "11A" 좌석 하나)를 좌석 번호 집합으로 푼다. 가리키는 곳이 없으면 멈춘다. */
function refs(id: string, what: string, list: Ref[], seats: Seat[]): Set<string> {
  return new Set(list.flatMap(ref => resolve(id, what, String(ref), seats)))
}

function resolve(id: string, what: string, ref: string, seats: Seat[]): string[] {
  const m = REF.exec(ref)
  if (!m) throw bad(id, what + ' 표기가 틀렸다: ' + ref)
  const hit = seats
    .filter(s => (m[2] === '' ? s.row === Number.parseInt(m[1], 10) : s.seat === ref))
    .map(s => s.seat)
  if (hit.length === 0) throw bad(id, what + '이(가) 가리키는 좌석이나 열이 없다: ' + ref)
  return hit
}

/** noWindow: 열 전체("29")는 그 열의 창가 좌석, 좌석 하나는 창가여야 한다. */
function windowless(id: string, list: Ref[], seats: Seat[]): Set<string> {
  const out = new Set<string>()
  for (const raw of list) {
    const ref = String(raw)
    const wholeRow = !/\p{L}$/u.test(ref)
    for (const seatId of resolve(id, 'noWindow', ref, seats)) {
      const window = seats.some(s => s.seat === seatId && s.position === 'window')
      if (window) out.add(seatId)
      else if (!wholeRow) throw bad(id, 'noWindow가 창가가 아닌 좌석을 가리킨다: ' + ref)
    }
  }
  return out
}

function bad(id: string, why: string): Error {
  return new Error(id + ': ' + why)
}
