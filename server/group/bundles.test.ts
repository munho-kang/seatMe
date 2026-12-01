// 함께 앉을 좌석 묶음 추천 확인. 실제 배치도 파일(이스타 B737 189석: 1열 ABC만, 2~32열 "ABC DEF", 14 · 15열 등받이 고정)로 본다.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Preferences } from '../recommend/scorer.ts'
import { seatMaps } from '../seatmap/repository.ts'
import { applyFees } from '../seatmap/seatMap.ts'
import { findBundles, type GroupMember } from './bundles.ts'

const NO_SUN = { left: 0, right: 0 }
const ZE = applyFees(seatMaps.fileById('ZE-B738-189')!, seatMaps.findById('ZE-B738-189')!, 'GMP-CJU', '2026-12-10')
const calm: Preferences = { sunlight: 1, view: 1, quietness: 1, turbulence: 1, quickExit: 1, seatPosition: 'any' }
const member = (id: string, prefs: Partial<Preferences> = {}): GroupMember => ({ id, name: id, prefs: { ...calm, ...prefs } })
const row = (seat: string) => Number.parseInt(seat, 10)
const letters = (seats: string[]) => seats.map(seat => seat.slice(-1)).join('')

test('나란히는_통로를_건너지_않는_같은_열_묶음이고_BEST는_좌석이_겹치지_않는다', () => {
  const bundles = findBundles(ZE, NO_SUN, [member('a'), member('b'), member('c')], 'side')
  assert.equal(bundles.length, 3)
  for (const b of bundles) {
    assert.equal(new Set(b.seats.map(row)).size, 1)
    assert.ok(['ABC', 'DEF'].includes(letters(b.seats)), b.seats.join())
  }
  assert.equal(new Set(bundles.flatMap(b => b.seats)).size, 9)
  assert.deepEqual(bundles.map(b => b.rank), [1, 2, 3])
  assert.equal(bundles[0].columns, 'ABC DEF')
  assert.deepEqual(bundles[0].rows, [bundles[0].row])
})

test('창가를_원하는_사람이_창가에_앉는다', () => {
  const [best] = findBundles(ZE, NO_SUN, [member('통로', { seatPosition: 'always-aisle' }), member('창가', { seatPosition: 'always-window' }), member('상관없음')], 'side')
  const seatOf = (id: string) => best.assignments.find(a => a.memberId === id)!.seat.slice(-1)
  assert.ok(['A', 'F'].includes(seatOf('창가')))
  assert.ok(['C', 'D'].includes(seatOf('통로')))
  assert.equal(best.score, Math.round(best.assignments.reduce((sum, a) => sum + a.score, 0) / 3))
})

test('4명은_나란히로는_못_찾고_통로를_건너면_찾는다', () => {
  const four = ['a', 'b', 'c', 'd'].map(id => member(id))
  assert.deepEqual(findBundles(ZE, NO_SUN, four, 'side'), [])
  const bundles = findBundles(ZE, NO_SUN, four, 'aisle')
  assert.ok(bundles.length > 0)
  for (const b of bundles) {
    assert.equal(new Set(b.seats.map(row)).size, 1)
    assert.ok(['ABCD', 'BCDE', 'CDEF'].includes(letters(b.seats)), b.seats.join())
  }
})

test('앞뒤도_괜찮으면_7명도_두_열에_나눠_앉는다', () => {
  const seven = Array.from({ length: 7 }, (_, i) => member(String(i)))
  assert.deepEqual(findBundles(ZE, NO_SUN, seven, 'aisle'), []) // 한 열은 6석이다
  const [best] = findBundles(ZE, NO_SUN, seven, 'front-back')
  const rows = [...new Set(best.seats.map(row))]
  assert.equal(rows.length, 2)
  assert.equal(rows[1] - rows[0], 1)
  assert.deepEqual(best.rows, rows)
})

test('등받이_고정_좌석과_빠진_좌석은_묶음에_들지_않는다', () => {
  const bundles = findBundles(ZE, NO_SUN, Array.from({ length: 3 }, (_, i) => member(String(i), { quickExit: 5 })), 'front-back', 50)
  const seats = bundles.flatMap(b => b.seats)
  assert.ok(seats.length > 0)
  assert.ok(!seats.some(seat => row(seat) === 14 || row(seat) === 15), seats.join())
  assert.ok(!seats.some(seat => ['1D', '1E', '1F'].includes(seat)))
})

test('묶음마다_좌석_추가금_합계와_비상구_좌석을_알려_준다', () => {
  const bundles = findBundles(ZE, NO_SUN, [member('a'), member('b')], 'side', 200)
  const exit = bundles.find(b => b.seats.every(seat => row(seat) === 16))!
  assert.equal(exit.fee, 26000) // 16열 앞자리 · 비상구열 13,000원 × 2
  assert.deepEqual(exit.exitSeats, exit.seats)
  const back = bundles.find(b => b.seats.every(seat => row(seat) === 20))!
  assert.equal(back.fee, 8000) // C구역 4,000원 × 2
  assert.deepEqual(back.exitSeats, [])
})

test('요금을_모르는_배치는_합계가_null이다', () => {
  const map = seatMaps.findById('7C-B738-189')!
  const [best] = findBundles(map, NO_SUN, [member('a'), member('b')], 'side')
  assert.equal(best.fee, null)
})

test('9명도_빨리_끝난다', () => {
  const nine = Array.from({ length: 9 }, (_, i) => member(String(i), { quietness: 1 + (i % 5), seatPosition: i % 2 ? 'prefer-window' : 'prefer-aisle' }))
  const started = Date.now()
  const bundles = findBundles(ZE, NO_SUN, nine, 'front-back')
  assert.ok(bundles.length > 0)
  assert.equal(bundles[0].assignments.length, 9)
  assert.ok(Date.now() - started < 2000, `${Date.now() - started}ms`)
})
