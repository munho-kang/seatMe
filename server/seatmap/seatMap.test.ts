// 배치도 파일(짧은 설명)이 좌석 목록으로 펼쳐지는 규칙과, 틀린 파일이 읽을 때 멈추는 것을 확인한다.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aircraftName } from '../aircraft/names.ts'
import { applyFees, expand, type Seat, type SeatMap, type SeatMapFile } from './seatMap.ts'

type Json = Record<string, unknown>

function map(file: Json): SeatMap {
  return expand(file as SeatMapFile)
}

function seat(m: SeatMap, id: string): Seat {
  const found = m.seats.find(s => s.seat === id)
  assert.ok(found, `좌석 ${id}가 없다`)
  return found
}

/** base의 맨 위 칸 하나만 바꾼 파일. */
function withKey(base: Json, key: string, rawJson: string): Json {
  return { ...base, [key]: JSON.parse(rawJson) }
}

const BASE: Json = JSON.parse(`
  { "id": "XX-B738-31", "airline": "XX", "aircraftCodes": ["B738"], "name": "시험용", "order": 1,
    "officialSeats": [31], "registrations": [], "source": "https://example.com", "checkedOn": "2026-11-10",
    "cabins": [
      { "class": "business", "fromRow": 1, "toRow": 1, "seats": "AC DF" },
      { "class": "economy", "fromRow": 7, "toRow": 8, "seats": "ABC DEF" },
      { "class": "economy", "fromRow": 28, "toRow": 30, "seats": "ABC DEF", "missing": ["30D", "30E", "30F"] } ],
    "exitRows": [28], "extraLegroom": ["7", "1A"],
    "overWing": { "fromRow": 8, "toRow": 28 },
    "noWindow": ["8A", "29"], "noRecline": ["8", "30A"],
    "facilities": [
      { "type": "lavatory", "afterRow": 0, "side": "left" },
      { "type": "exit", "afterRow": 8, "side": "both" },
      { "type": "galley", "afterRow": 30, "side": "both" } ] }`)
const WIDE: Json = JSON.parse(`
  { "id": "XX-A333-12", "airline": "XX", "aircraftCodes": ["A333"], "name": "시험용 통로 둘", "order": 1,
    "officialSeats": [12], "registrations": [], "source": "https://example.com", "checkedOn": "2026-11-10",
    "cabins": [
      { "class": "business", "fromRow": 1, "toRow": 1, "seats": "A DG K" },
      { "class": "economy", "fromRow": 2, "toRow": 2, "seats": "AB DEFG HJ" } ],
    "exitRows": [], "extraLegroom": [], "overWing": null, "noWindow": null, "noRecline": null, "facilities": [] }`)

const base = (key: string, rawJson: string) => withKey(BASE, key, rawJson)
const columnA = (m: SeatMap) => m.seats.filter(s => s.column === 'A')

test('좌석이_펼쳐진다', () => {
  const m = map(BASE)
  assert.equal(m.seatCount, 31)
  const ids = m.seats.map(s => s.seat)
  assert.deepEqual(ids.slice(0, 5), ['1A', '1C', '1D', '1F', '7A'])
  assert.deepEqual(ids.slice(-3), ['30A', '30B', '30C'])
  for (const no of ['1B', '30D', '9A']) assert.ok(!ids.includes(no), no)
  assert.equal(new Set(ids).size, ids.length)
  assert.equal(m.aircraft, 'B737-800')
  assert.deepEqual(m.cabins.map(c => c.class), ['business', 'economy', 'economy'])
  const s = seat(m, '7A')
  assert.deepEqual([s.row, s.column, s.cabin], [7, 'A', 'economy'])
  assert.equal(seat(m, '1A').cabin, 'business')
})

test('글자_묶음으로_좌우와_창가_통로를_정한다', () => {
  const m = map(BASE)
  assert.deepEqual(
    ['7A', '7B', '7C', '7D', '7E', '7F', '1A', '1C', '1D', '1F'].map(id => seat(m, id).side + '/' + seat(m, id).position),
    ['left/window', 'left/middle', 'left/aisle', 'right/aisle', 'right/middle', 'right/window',
      'left/window', 'left/aisle', 'right/aisle', 'right/window'])
})

test('통로가_둘이면_가운데_묶음은_center', () => {
  const m = map(WIDE)
  assert.deepEqual(
    ['1A', '1D', '1G', '1K', '2A', '2B', '2D', '2E', '2F', '2G', '2H', '2J'].map(id => seat(m, id).side + '/' + seat(m, id).position),
    ['left/window', 'center/aisle', 'center/aisle', 'right/window',
      'left/window', 'left/aisle', 'center/aisle', 'center/middle', 'center/middle', 'center/aisle',
      'right/aisle', 'right/window'])
})

test('열_번호가_건너뛰어도_위치_순서로_구역을_나눈다', () => {
  assert.deepEqual(columnA(map(BASE)).map(s => s.row + s.zone),
    ['1front', '7front', '8middle', '28middle', '29rear', '30rear'])
})

test('화장실과_갤리에서_두_열_이내만_가깝다', () => {
  assert.deepEqual(columnA(map(BASE)).map(s => s.row + ':' + s.nearLavatory),
    ['1:true', '7:true', '8:false', '28:false', '29:true', '30:true'])
  const mid = map(base('facilities', '[{ "type": "lavatory", "afterRow": 8, "side": "left" }]'))
  assert.deepEqual(columnA(mid).map(s => s.row + ':' + s.nearLavatory),
    ['1:false', '7:true', '8:true', '28:true', '29:true', '30:false'])
})

test('화장실과_갤리가_하나도_없는_배치는_화장실_근처가_모름이다', () => {
  assert.ok(map(base('facilities', '[]')).seats.every(s => s.nearLavatory === null))
  assert.ok(map(base('facilities', '[{ "type": "exit", "afterRow": 8, "side": "both" }]')).seats.every(s => s.nearLavatory === null))
  const one = map(base('facilities', '[{ "type": "lavatory", "afterRow": 8, "side": "left" }]'))
  assert.deepEqual(['7A', '30A'].map(id => seat(one, id).nearLavatory), [true, false])
})

test('빠진_좌석이_있어도_옆_좌석의_자리는_그대로다', () => {
  const file = withKey(WIDE, 'cabins',
    '[{ "class": "economy", "fromRow": 7, "toRow": 8, "seats": "ABC DEF", "missing": ["7A", "7C", "7F"] }]')
  const m = map(file)
  assert.deepEqual(
    ['7B', '7D', '7E'].map(id => seat(m, id).side + '/' + seat(m, id).position + '/' + seat(m, id).hasWindow),
    ['left/middle/false', 'right/aisle/false', 'right/middle/false'])
  for (const no of ['7A', '7C', '7F']) assert.ok(!m.seats.some(s => s.seat === no), no)
  assert.throws(() => map(withKey(file, 'noWindow', '["7B"]')), (e: Error) => e.message.includes('XX-'))
})

test('공개한_특징은_참_거짓으로_나간다', () => {
  const m = map(BASE)
  assert.deepEqual(['8A', '8F', '29A', '29F', '7A', '7B'].map(id => seat(m, id).hasWindow), [false, true, false, false, true, false])
  assert.deepEqual(['8A', '28F', '7A', '29A'].map(id => seat(m, id).overWing), [true, true, false, false])
  assert.deepEqual(['8C', '30A', '30B', '7A'].map(id => seat(m, id).noRecline), [true, true, false, false])
  assert.deepEqual(['28A', '8A'].map(id => seat(m, id).exitRow), [true, false])
  assert.deepEqual(['7C', '1A', '1C', '28D', '8A'].map(id => seat(m, id).extraLegroom), [true, true, false, false, false])
})

test('다리_공간_목록이_있으면_비상구열이어도_목록에_없는_좌석은_넓지_않다', () => {
  const m = map(base('extraLegroom', '["28A"]'))
  assert.deepEqual(['28A', '28B', '28D'].map(id => seat(m, id).extraLegroom), [true, false, false])
  assert.deepEqual(['28A', '28B', '28D'].map(id => seat(m, id).exitRow), [true, true, true])
})

test('다리_공간이_모름이면_비상구_좌석을_넓다고_본다', () => {
  const m = map(base('extraLegroom', 'null'))
  assert.deepEqual(['28A', '28F', '7C', '1A'].map(id => seat(m, id).extraLegroom), [true, true, false, false])
})

test('비상구를_좌석_하나로_적으면_그_좌석만_비상구다', () => {
  const one = map(base('exitRows', '["28A"]'))
  assert.deepEqual(['28A', '28B', '28D'].map(id => seat(one, id).exitRow), [true, false, false])
  // JSON 숫자와 문자열이 섞여도 읽힌다 (기존 파일은 숫자로 적혀 있다)
  const mixed = map(base('exitRows', '[28, "8A"]'))
  assert.deepEqual(['28F', '8A', '8B'].map(id => seat(mixed, id).exitRow), [true, true, false])
})

test('공개하지_않은_특징은_모름이다', () => {
  assert.equal(seat(map(base('noWindow', 'null')), '7A').hasWindow, null)
  assert.equal(seat(map(base('noWindow', 'null')), '7B').hasWindow, false) // 창가가 아니면 늘 false
  assert.ok(map(base('overWing', 'null')).seats.every(s => s.overWing === null))
  assert.ok(map(base('noRecline', 'null')).seats.every(s => s.noRecline === null))
})

test('공개했고_해당_좌석이_없으면_거짓이다', () => {
  assert.equal(seat(map(base('noWindow', '[]')), '8A').hasWindow, true)
  assert.equal(seat(map(base('noRecline', '[]')), '8C').noRecline, false)
})

const cabins = (rawJson: string) => withKey(WIDE, 'cabins', rawJson)
const BAD_FILES: Json[] = [
  base('noWindow', '["31A"]'), // 없는 좌석
  base('noWindow', '["7B"]'), // 창가가 아닌 좌석
  base('noRecline', '["99"]'), // 없는 열
  base('extraLegroom', '["1B"]'),
  base('exitRows', '[9]'),
  base('exitRows', '["9A"]'), // 없는 좌석
  base('overWing', '{"fromRow":40,"toRow":45}'),
  base('facilities', '[{"type":"lavatory","afterRow":5,"side":"left"}]'),
  base('facilities', '[{"type":"toilet","afterRow":0,"side":"left"}]'),
  base('facilities', '[{"type":"exit","afterRow":8,"side":"middle"}]'),
  base('aircraftCodes', '[]'),
  // 객실이 틀린 경우는 다른 칸이 비어 있는 WIDE에서 바꾼다 (틀린 이유가 하나뿐이도록)
  cabins('[{"class":"economy","fromRow":7,"toRow":8,"seats":"ABC DEF"},{"class":"economy","fromRow":8,"toRow":9,"seats":"ABC DEF"}]'),
  cabins('[{"class":"economy","fromRow":7,"toRow":8,"seats":"ABC DEF","missing":["9A"]}]'),
  cabins('[{"class":"economy","fromRow":8,"toRow":7,"seats":"ABC DEF"}]'),
  cabins('[{"class":"economy","fromRow":7,"toRow":8,"seats":"ABA DEF"}]'),
  cabins('[{"class":"cheap","fromRow":7,"toRow":8,"seats":"ABC DEF"}]'),
  cabins('[]'),
  cabins('[{"class":"economy","fromRow":7,"toRow":8,"seats":"abc def"}]'), // 소문자
  cabins('[{"class":"economy","fromRow":7,"toRow":8,"seats":""}]'), // 빈 문자열
]
test('틀린_파일은_읽을_때_멈춘다', () => {
  assert.equal(BAD_FILES.length, 19)
  BAD_FILES.forEach((file, i) =>
    assert.throws(() => map(file), (e: Error) => e.message.includes('XX-'), `${i}번째 틀린 파일이 통과했다`))
})

test('기종_코드의_화면_이름', () => {
  assert.deepEqual(
    ['B738', 'B38M', 'B739', 'BCS3', 'A21N', 'A333', 'A321', 'A320', 'B772', 'B789'].map(aircraftName),
    ['B737-800', 'B737-8', 'B737-900', 'A220-300', 'A321neo', 'A330-300', 'A321', 'A320', 'B777-200', 'B789'])
})

// ── 좌석 요금 (seatFees 규칙 → applyFees) ──

/** 좌석 요금 규칙 하나 (JSON 글자). 칸을 바꿔 끼운다. */
const rule = (zones: string, extra = '') =>
  `{ "source": "https://example.com", "checkedOn": "2026-11-19", "routes": null, "fromDate": null, "toDate": null, "zones": ${zones}${extra ? ', ' + extra : ''} }`
const ZONES = '[ { "zone": "앞", "price": 13000, "seats": [7, "28A"] }, { "zone": "뒤", "price": 4000, "seats": [29] } ]'
/** seatFees를 바꾼 파일로 펼치고 노선 · 날짜에 맞는 요금을 붙인다. */
function priced(seatFeesJson: string, route: string | null = null, date: string | null = null): SeatMap {
  const f = base('seatFees', seatFeesJson) as unknown as SeatMapFile
  return applyFees(f, expand(f), route, date)
}

test('좌석_요금을_모르면_모든_좌석이_null이다', () => {
  for (const m of [map(BASE), priced('null')]) {
    assert.equal(m.seatFees, null)
    assert.ok(m.seats.every(s => s.fee === null && s.feeZone === null))
  }
})

test('좌석_요금은_구역대로_나가고_구역_밖_일반석은_0원이다', () => {
  const m = priced(`[${rule(ZONES)}]`)
  assert.deepEqual(m.seatFees, { source: 'https://example.com', checkedOn: '2026-11-19' })
  assert.deepEqual(['7A', '28A', '28B', '29F', '8C'].map(id => seat(m, id).fee), [13000, 13000, 0, 4000, 0])
  assert.deepEqual(['7A', '28B', '29F'].map(id => seat(m, id).feeZone), ['앞', null, '뒤'])
  assert.equal(seat(m, '1A').fee, null) // 비즈니스는 별도 운임이라 모름
})

test('구역이_비어_있으면_일반석_전_좌석_무료다', () => {
  const m = priced(`[${rule('[]')}]`)
  assert.ok(m.seats.filter(s => s.cabin === 'economy').every(s => s.fee === 0))
})

test('노선이_맞는_규칙만_쓰고_노선을_모르면_노선_규칙은_맞지_않는다', () => {
  const fees = `[${rule('[]').replace('"routes": null', '"routes": ["GMP-CJU", "CJU-GMP"]')}]`
  assert.equal(seat(priced(fees, 'GMP-CJU'), '7A').fee, 0)
  assert.equal(seat(priced(fees, 'CJU-GMP'), '7A').fee, 0)
  assert.equal(seat(priced(fees, 'GMP-PUS'), '7A').fee, null)
  assert.equal(seat(priced(fees, null), '7A').fee, null)
})

test('출발일_범위가_맞는_첫_규칙을_쓴다', () => {
  const paid = rule(ZONES).replace('"toDate": null', '"toDate": "2026-12-16"')
  const free = rule('[]').replace('"fromDate": null', '"fromDate": "2026-12-17"')
  const fees = `[${paid}, ${free}]`
  assert.equal(seat(priced(fees, 'GMP-CJU', '2026-12-16'), '7A').fee, 13000)
  assert.equal(seat(priced(fees, 'GMP-CJU', '2026-12-17'), '7A').fee, 0)
  assert.equal(seat(priced(fees, 'GMP-CJU', null), '7A').fee, null) // 날짜를 모르면 어느 쪽인지 모른다
})

test('좌석_요금_표기가_틀리면_멈춘다', () => {
  const zones = (z: string) => base('seatFees', `[${rule(z)}]`)
  assert.throws(() => map(zones('[ { "zone": "a", "price": 1000, "seats": [7] }, { "zone": "b", "price": 2000, "seats": ["7A"] } ]')), /두 구역/)
  assert.throws(() => map(zones('[ { "zone": "a", "price": 1000, "seats": ["1A"] } ]')), /일반석이 아닌/)
  assert.throws(() => map(zones('[ { "zone": "a", "price": 0, "seats": [7] } ]')), /1원 이상/)
  assert.throws(() => map(zones('[ { "zone": "a", "price": 1000, "seats": [99] } ]')), /가리키는/)
  assert.throws(() => map(base('seatFees', '[]')), /하나 이상/)
  assert.throws(() => map(base('seatFees', `[${rule('[]').replace('"routes": null', '"routes": ["GMPCJU"]')}]`)), /routes/)
  assert.throws(() => map(base('seatFees', `[${rule('[]').replace('"fromDate": null', '"fromDate": "12/17"')}]`)), /fromDate/)
  assert.throws(() => map(base('seatFees', '[{ "source": "s", "checkedOn": "2026-11-19", "zones": [] }]')), /칸이 틀렸다/)
})

// ── 실제 파일의 좌석 요금 ──

async function real(id: string, route: string | null, date: string | null) {
  const { seatMaps } = await import('./repository.ts')
  return applyFees(seatMaps.fileById(id)!, seatMaps.findById(id)!, route, date)
}

test('이스타_189석은_공식_열_범위대로_요금이_붙는다', async () => {
  const m = await real('ZE-B738-189', 'GMP-CJU', '2026-12-10')
  assert.deepEqual(['1A', '2C', '5F', '6A', '14F', '15A', '16D', '17A', '32F'].map(id => seat(m, id).fee),
    [13000, 7000, 7000, 6000, 6000, 13000, 13000, 4000, 4000])
})

test('에어서울_195석은_공식_번호에_13열이_없는_것으로_맞춘다', async () => {
  // 공식 1 · 10 · 22열 · 23F(MINT, 비상구) = 파일 28 · 37 · 48열 · 49F. 파일의 비상구 표시(37 · 48 · 49F)와 같은 자리다
  const m = await real('RS-A321-195', 'GMP-CJU', '2026-12-10')
  assert.deepEqual(['28A', '29A', '31A', '37A', '38A', '48A', '49A', '49F', '60F'].map(id => seat(m, id).fee),
    [12000, 7000, 4000, 12000, 2000, 12000, 2000, 12000, 2000])
  assert.ok(m.seats.filter(s => s.exitRow).every(s => s.fee === 12000))
})

test('에어부산은_제주_노선만_무료이고_김포_부산은_모른다', async () => {
  assert.equal(seat(await real('BX-A321-HL7210', 'GMP-CJU', '2026-12-10'), '30A').fee, 0)
  assert.equal(seat(await real('BX-A321-HL7210', 'CJU-PUS', '2026-12-10'), '30A').fee, 0)
  assert.equal(seat(await real('BX-A321-HL7210', 'GMP-PUS', '2026-12-10'), '30A').fee, null)
})

test('아시아나는_12월_17일_출발부터_무료이고_그_전은_모른다', async () => {
  const before = await real('OZ-A321-174', 'GMP-CJU', '2026-12-16')
  const after = await real('OZ-A321-174', 'GMP-CJU', '2026-12-17')
  assert.ok(before.seats.every(s => s.fee === null))
  assert.ok(after.seats.filter(s => s.cabin === 'economy').every(s => s.fee === 0))
})
