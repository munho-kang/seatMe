import { type Preferences, rank, type Scored } from '../recommend/scorer.ts'
import type { Sun } from '../recommend/sun.ts'
import type { Seat, SeatMap } from '../seatmap/seatMap.ts'

/**
 * 함께 앉을 좌석 묶음 추천. 한 사람 추천(scorer.ts rank)을 사람마다 돌려 좌석별 점수를 얻고,
 * 앉는 방식에 맞는 붙은 좌석 묶음마다 "누가 어디에 앉을지"를 점수 합이 가장 크게 정한다.
 *  - side(나란히만): 같은 열, 통로를 건너지 않고 붙은 자리
 *  - aisle(통로 건너도 괜찮아요): 같은 열, 통로를 건너도 이어진 자리 (side 포함)
 *  - front-back(앞뒤도 괜찮아요): aisle에 더해, 바로 앞뒤 두 열에 인원을 반씩(홀수면 한 명 차이) 나눠 앉되
 *    두 열의 좌석 글자가 하나 이상 겹치는 자리. "앞줄 1명 + 뒷줄 8명"처럼 한쪽에 혼자 떨어지는 모양은 만들지 않는다
 * 한 사람 추천과 같이 일반석만, 등받이가 고정된 좌석은 빼고 고른다.
 * 묶음 점수 = 배정된 사람 점수의 평균(반올림). 같으면 가장 낮은 사람 점수가 높은 쪽, 그다음 앞 열, 그다음 좌석 순.
 * BEST는 서로 좌석이 겹치지 않게 고른다 (한 칸씩 밀린 비슷한 묶음이 2 · 3위를 차지하지 않게).
 */
export type SeatingMode = 'side' | 'aisle' | 'front-back'
export const SEATING_MODES: SeatingMode[] = ['side', 'aisle', 'front-back']

export type GroupMember = { id: string; name: string; prefs: Preferences }

export type Assignment = {
  memberId: string; name: string; seat: string; score: number
  features: string[]; tradeoff: string | null; unsure: string[]
}

/**
 * fee: 묶음 좌석 추가금 합계(원). 한 좌석이라도 모르면 null. fees: 좌석별 추가금 (모르면 null).
 * exitSeats: 비상구 좌석 — 만 15세 미만 · 유아 동반 등은 앉을 수 없다.
 * rows: 묶음이 걸친 열들(앞뒤면 둘), columns: 그 객실의 좌석 글자 배열 "ABC DEF" (빈칸이 통로) — 화면이 열을 그린다.
 */
export type Bundle = {
  rank: number; row: number; rows: number[]; columns: string; seats: string[]; score: number; minScore: number
  assignments: Assignment[]; fee: number | null; fees: Record<string, number | null>; exitSeats: string[]
}

export const TOP = 3

export function findBundles(map: SeatMap, sun: Sun, members: GroupMember[], seating: SeatingMode, top = TOP): Bundle[] {
  const n = members.length
  if (n === 0) return []
  const scoredBy = members.map(member => new Map(rank(map, sun, member.prefs).map(s => [s.seat, s])))
  const eligible = scoredBy[0] // 추천에서 빠지는 좌석은 사람과 상관없이 같다
  const bySeat = new Map(map.seats.map(s => [s.seat, s]))
  const layout = rowLayout(map, eligible)

  // 좌석은 이름 대신 번호로 다룬다 (후보가 수천 개라 글자로 찾으면 느리다). score[사람][좌석 번호] = 그 사람의 좌석 점수
  const seatIds = [...eligible.keys()]
  const indexOf = new Map(seatIds.map((id, i) => [id, i]))
  const score = scoredBy.map(scores => Float64Array.from(seatIds, id => scores.get(id)!.score))
  const ids = (seats: string[]) => seats.map(seat => indexOf.get(seat)!)

  // 후보 묶음 (좌석 번호들). 같은 열 묶음끼리, 두 열 묶음끼리는 만드는 방식상 겹치지 않아 따로 중복을 거르지 않는다
  const candidates: number[][] = []
  for (const row of layout) {
    for (const run of runs(row, n)) if (seating !== 'side' || run.sameBlock) candidates.push(ids(run.seats))
  }
  if (seating === 'front-back') {
    for (let i = 0; i + 1 < layout.length; i++) {
      const front = layout[i]
      const back = layout[i + 1]
      if (front.cabin !== back.cabin) continue
      for (let a = Math.floor(n / 2); a <= Math.ceil(n / 2); a++)
        for (const f of runs(front, a))
          for (const b of runs(back, n - a))
            if (f.letters.some(letter => b.letters.includes(letter))) candidates.push(ids([...f.seats, ...b.seats]))
    }
  }

  // 묶음마다 "아무리 잘 배정해도 이 점수를 넘지 못한다"는 상한을 먼저 어림하고, 상한이 높은 순으로 정확히 배정해 본다.
  // 남은 후보의 상한이 지금 BEST의 마지막 점수보다 낮으면 그 뒤는 볼 필요가 없다 (끝까지 다 계산한 것과 결과가 같다).
  // 상한은 두 가지 중 작은 쪽: 사람마다 묶음 안 최고 점수의 합 / 좌석마다 그 좌석을 가장 좋아하는 사람 점수의 합.
  // 평균을 반올림해 비교한다: 반올림한 상한이 마지막 BEST 점수보다 작으면 같은 점수조차 나올 수 없다
  const bounded = candidates.map(seats => ({ seats, bound: Math.round(upperBound(seats, score) / n) }))
  bounded.sort((x, y) => y.bound - x.bound)
  const exact: Evaluated[] = [] // 정확히 계산한 묶음, 늘 줄 선 순서
  let picked: Evaluated[] = []
  for (const { seats, bound } of bounded) {
    if (picked.length >= top && bound < picked[picked.length - 1].score) break
    insertSorted(exact, assign(seats, score, seatIds))
    picked = pick(exact, top)
  }

  return picked.map((c, i) => {
    const assignments: Assignment[] = members.map((member, m) => {
      const s = scoredBy[m].get(c.seatOf[m])!
      return {
        memberId: member.id, name: member.name, seat: s.seat, score: s.score,
        features: s.features, tradeoff: s.tradeoff, unsure: s.unsure,
      }
    }).sort((a, b) => seatOrder(a.seat, b.seat))
    const fees = Object.fromEntries(c.seats.map(seat => [seat, bySeat.get(seat)?.fee ?? null]))
    const values = Object.values(fees)
    const row = bySeat.get(c.seats[0])!.row
    return {
      rank: i + 1, row, rows: [...new Set(c.seats.map(seat => bySeat.get(seat)!.row))],
      columns: map.cabins.find(cabin => row >= cabin.fromRow && row <= cabin.toRow)!.seats,
      seats: c.seats, score: c.score, minScore: c.minScore, assignments, fees,
      fee: values.includes(null) ? null : (values as number[]).reduce((sum, fee) => sum + fee, 0),
      exitSeats: c.seats.filter(seat => bySeat.get(seat)?.exitRow === true),
    }
  })
}

/** 열 하나: 열 번호, 객실, 좌석 글자 순서대로의 칸(좌석이 없거나 추천에서 빠지면 null), 칸마다 통로로 나뉜 묶음 번호. */
type RowLayout = { row: number; order: number; cabin: number; cells: { letter: string; seat: Seat | null; block: number }[] }

function rowLayout(map: SeatMap, eligible: Map<string, Scored>): RowLayout[] {
  const seats = new Map(map.seats.map(s => [s.seat, s]))
  const rows = [...new Set(map.seats.filter(s => s.cabin === 'economy').map(s => s.row))].sort((a, b) => a - b)
  return rows.map((row, order) => {
    const cabin = map.cabins.findIndex(c => row >= c.fromRow && row <= c.toRow)
    const cells: RowLayout['cells'] = []
    let block = 0
    for (const ch of map.cabins[cabin].seats) {
      if (ch === ' ') {
        block++
        continue
      }
      const seat = seats.get(`${row}${ch}`) ?? null
      cells.push({ letter: ch, seat: seat && eligible.has(seat.seat) ? seat : null, block })
    }
    return { row, order, cabin, cells }
  })
}

/** 한 열에서 글자 순서대로 이어진 k개 좌석들 (중간에 없는 좌석이 있으면 끊긴다). sameBlock: 통로를 건너지 않았다. */
function runs(row: RowLayout, k: number): { seats: string[]; letters: string[]; sameBlock: boolean }[] {
  const out = []
  for (let start = 0; start + k <= row.cells.length; start++) {
    const cells = row.cells.slice(start, start + k)
    if (cells.some(cell => cell.seat === null)) continue
    out.push({
      seats: cells.map(cell => cell.seat!.seat),
      letters: cells.map(cell => cell.letter),
      sameBlock: cells.every(cell => cell.block === cells[0].block),
    })
  }
  return out
}

/** 정확히 계산한 묶음: 좌석 이름(앞 열 · 글자 순), seatOf[사람] = 그 사람 좌석, 점수(평균 반올림) · 최저 점수 · 맨 앞 열 · 열쇠. */
type Evaluated = { seats: string[]; seatOf: string[]; score: number; minScore: number; order: number; key: string }

/** 점수 → 최저 점수 → 앞 열 → 좌석 순. */
function compare(x: Evaluated, y: Evaluated): number {
  return y.score - x.score || y.minScore - x.minScore || x.order - y.order || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0)
}

/** 줄 선 목록에 제자리를 찾아 넣는다. */
function insertSorted(list: Evaluated[], item: Evaluated) {
  let lo = 0
  let hi = list.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (compare(list[mid], item) <= 0) lo = mid + 1
    else hi = mid
  }
  list.splice(lo, 0, item)
}

/** 줄 선 목록에서 좌석이 겹치지 않게 앞에서부터 top개. */
function pick(sorted: Evaluated[], top: number): Evaluated[] {
  const picked: Evaluated[] = []
  const used = new Set<string>()
  for (const candidate of sorted) {
    if (picked.length >= top) break
    if (candidate.seats.some(seat => used.has(seat))) continue
    picked.push(candidate)
    for (const seat of candidate.seats) used.add(seat)
  }
  return picked
}

/** 묶음 점수 합의 상한: (사람마다 묶음 안 최고 점수의 합)과 (좌석마다 가장 높은 사람 점수의 합) 중 작은 쪽. */
function upperBound(seats: number[], score: Float64Array[]): number {
  let byMember = 0
  for (const row of score) {
    let best = 0
    for (const s of seats) if (row[s] > best) best = row[s]
    byMember += best
  }
  let bySeat = 0
  for (const s of seats) {
    let best = 0
    for (const row of score) if (row[s] > best) best = row[s]
    bySeat += best
  }
  return Math.min(byMember, bySeat)
}

/**
 * 묶음 안에서 사람 → 좌석 배정. 점수 합이 가장 큰 배정을, 같으면 가장 낮은 사람 점수가 높은 배정을 고른다.
 * 사람은 최대 9명이라 "이미 쓴 좌석 집합"(최대 2^9 = 512가지)마다 가장 좋은 배정만 남긴다.
 * 집합에 든 좌석 수가 곧 배정을 마친 사람 수다 (앞사람부터 채운다).
 */
// 배정 계산에 쓰는 칸. 묶음마다 새로 만들지 않고 다시 쓴다 (9명이면 512칸)
const SUM = new Float64Array(1 << 9)
const MIN = new Float64Array(1 << 9)
const LAST = new Int8Array(1 << 9)

function assign(seats: number[], score: Float64Array[], seatIds: string[]): Evaluated {
  const n = seats.length
  const size = 1 << n
  const sum = SUM
  const min = MIN
  const last = LAST // 이 집합에 마지막으로 넣은 좌석 (묶음 안 순서)
  sum.fill(-1, 0, size)
  sum[0] = 0
  min[0] = Infinity
  for (let mask = 0; mask < size; mask++) {
    if (sum[mask] < 0) continue
    const m = popcount(mask) // 다음에 앉힐 사람
    if (m >= score.length) continue
    const row = score[m]
    for (let j = 0; j < n; j++) {
      if (mask & (1 << j)) continue
      const next = mask | (1 << j)
      const value = row[seats[j]]
      const nextSum = sum[mask] + value
      const nextMin = min[mask] < value ? min[mask] : value
      if (nextSum > sum[next] || (nextSum === sum[next] && nextMin > min[next])) {
        sum[next] = nextSum
        min[next] = nextMin
        last[next] = j
      }
    }
  }
  const seatOf = new Array<string>(score.length)
  for (let mask = size - 1, m = score.length - 1; m >= 0; m--) {
    seatOf[m] = seatIds[seats[last[mask]]]
    mask &= ~(1 << last[mask])
  }
  const names = seats.map(s => seatIds[s]).sort(seatOrder)
  return {
    seats: names, seatOf, key: names.join(','),
    score: Math.round(sum[size - 1] / score.length), minScore: min[size - 1],
    order: Number.parseInt(names[0], 10),
  }
}

function popcount(x: number): number {
  let count = 0
  for (; x; x &= x - 1) count++
  return count
}

/** 앞 열 먼저, 같은 열이면 글자 순. */
function seatOrder(a: string, b: string): number {
  return Number.parseInt(a, 10) - Number.parseInt(b, 10) || (a < b ? -1 : a > b ? 1 : 0)
}
