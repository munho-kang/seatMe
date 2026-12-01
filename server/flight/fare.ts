import { config, type Env } from '../config.ts'
import { kst } from '../kst.ts'

/**
 * 한 편의 운임 등급 하나 (원, 편도 1인). 마이리얼트립 예약 화면의 1인 금액과 같게 발권 수수료까지 더했다.
 * adult · child는 운임 + 공항세 + 유류할증료 + 발권 수수료. 유아는 마이리얼트립이 주지 않는다 (에어서울 한 편에서 0원 확인, 2026-11-30).
 * seats는 이 등급의 남은 좌석 수 (마이리얼트립은 9에서 멈춘다). 일행이 이보다 많으면 이 등급으로는 못 산다.
 */
export type Fare = { adult: number; child: number | null; seats: number }

/**
 * 마이리얼트립에서 받은 하루치 운임.
 * byFlight: "편명 출발시각"("7C151 06:20") → 그 편의 운임 등급들, 싼 것부터.
 * complete: 마이리얼트립이 결과를 다 줬는지. false면 싼 순서로 100개까지만 와서 비싼 편의 운임이 빠졌을 수 있다.
 * checkedAt: 마이리얼트립에서 받은 시각 (epoch ms). 캐시에서 꺼낸 값이면 처음 받은 시각이다.
 */
export type DayFares = { byFlight: Map<string, Fare[]>; complete: boolean; checkedAt: number }

// 공공데이터 답처럼 모양을 믿을 수 없어 칸마다 확인하며 읽는다
// oxlint-disable-next-line typescript/no-explicit-any
type Json = any

/** 보관함(D1 kv)에 넣는 모양. JSON이라 Map 대신 [열쇠, 값] 목록으로 둔다. */
type Cached = { at: number; complete: boolean; flights: [string, Fare[]][] }

/**
 * 그날 그 노선의 운임. 같은 노선 · 날짜는 config.fareCacheMs(10분) 동안 보관함에 둔 값을 다시 쓴다
 * (마이리얼트립은 1~2분에 6~7번 넘게 부르면 RATE_LIMITED로 막는다, 2026-11-30 측정).
 * 마이리얼트립이 답하지 않으면 보관함의 값이 config.fareStaleMs(1시간) 안이면 그걸 쓰고, 아니면 null.
 * 던지지 않는다 — 운임이 없어도 항공편 목록은 나가야 한다. from · to는 우리 공항 코드, day는 'YYYY-MM-DD'.
 */
export async function findFares(env: Env, from: string, to: string, day: string, now: number): Promise<DayFares | null> {
  const key = `fare:${from}:${to}:${day}`
  const cached = await readCache(env, key)
  if (cached && now - cached.at < config.fareCacheMs) return toDayFares(cached)
  try {
    const fresh: Cached = { at: now, ...await searchFares(from, to, day) }
    try {
      await env.PROFILES?.put(key, JSON.stringify(fresh))
    } catch (e) {
      console.warn('운임을 보관함에 넣지 못했어요: ' + e)
    }
    return toDayFares(fresh)
  } catch (e) {
    console.warn(`마이리얼트립 운임을 받지 못했어요 (${from}→${to} ${day}): ${e instanceof Error ? e.message : e}`)
    return cached && now - cached.at < config.fareStaleMs ? toDayFares(cached) : null
  }
}

/**
 * 항공편 하나의 운임 등급들. 편명이 같은 기록 중 출발 시각이 가장 가까운 것 (하루 두 번 뜨는 편명이 있다).
 * 두 곳 모두 항공사 시간표라 시각이 같아야 하지만, 혹시 어긋나도 1시간 안이면 같은 편으로 본다. 없으면 [].
 */
export function faresOf(fares: DayFares | null, flightNumber: string, departureTime: string): Fare[] {
  if (fares === null) return []
  let best: Fare[] = []
  let bestGap = 61
  for (const [k, list] of fares.byFlight) {
    const [number, time] = k.split(' ')
    if (number !== flightNumber) continue
    const gap = Math.abs(minutes(time) - minutes(departureTime))
    if (gap < bestGap) {
      best = list
      bestGap = gap
    }
  }
  return best
}

/** 받은 시각을 화면용 한국 시각 "2026-11-30T14:41"으로. */
export function checkedAtKst(fares: DayFares): string {
  return kst(fares.checkedAt).slice(0, 16)
}

/**
 * 마이리얼트립 공식 MCP 서버의 국내선 검색(searchDomesticFlights)을 부른다. 인증키는 필요 없다.
 * 소아 운임은 요청에 소아가 있어야 오므로 늘 성인 1 · 소아 1로 묻는다 (성인 운임은 소아 수와 상관없이 같다, 2026-11-30 확인).
 * 실패(시간 초과 · HTTP 오류 · RATE_LIMITED · 읽을 수 없는 답)는 던진다.
 */
async function searchFares(from: string, to: string, day: string): Promise<{ complete: boolean; flights: [string, Fare[]][] }> {
  const response = await fetch(config.fareUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: {
        name: 'searchDomesticFlights',
        arguments: { origin: from, destination: to, departDate: day, tripType: 'ONE_WAY', passengers: { adults: 1, children: 1 }, cabinClass: 'ECONOMY', maxResults: 100 },
      },
    }),
    signal: AbortSignal.timeout(config.fareTimeoutMs),
  })
  const body = await response.text()
  if (response.status !== 200) throw new Error(`HTTP ${response.status} ${body.slice(0, 200)}`)
  return parse(rpcResult(body))
}

/** JSON-RPC 답에서 도구 결과(JSON)를 꺼낸다. 답이 SSE 모양(data: 줄)으로 와도 읽는다. */
function rpcResult(body: string): Json {
  const text = body.trimStart().startsWith('{')
    ? body
    : body.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('')
  const rpc = JSON.parse(text)
  if (rpc?.error) throw new Error('MCP 오류 ' + JSON.stringify(rpc.error).slice(0, 200))
  const content = rpc?.result?.content?.[0]?.text
  if (typeof content !== 'string') throw new Error('MCP 답에 결과가 없어요')
  if (rpc.result.isError) throw new Error('MCP 도구 오류 ' + content.slice(0, 200))
  return JSON.parse(content) // 막히면 {"error":"Rate limit exceeded","code":"RATE_LIMITED",...}
}

function parse(result: Json): { complete: boolean; flights: [string, Fare[]][] } {
  if (result?.success !== true) throw new Error('검색 실패 ' + JSON.stringify(result).slice(0, 200))
  const items: Json[] = Array.isArray(result.result?.items) ? result.result.items : []
  const byFlight = new Map<string, Fare[]>()
  for (const item of items) {
    const leg = item?.outbound
    const flightNumber = String(leg?.flightNumber ?? '')
    const time = String(leg?.departTime ?? '')
    const adult = Number(item?.price?.total)
    if (!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flightNumber) || !/^\d{2}:\d{2}$/.test(time) || !(adult > 0)) continue
    const childBase = Number(leg.childFare) + Number(leg.childTax) + Number(leg.childFuel)
    const fare: Fare = {
      adult: adult + config.ticketingFee,
      child: childBase > 0 ? childBase + config.ticketingFee : null,
      seats: Number.isInteger(leg.availableSeats) ? leg.availableSeats : 0,
    }
    const k = flightNumber + ' ' + time
    const list = byFlight.get(k)
    if (list) list.push(fare)
    else byFlight.set(k, [fare])
  }
  for (const list of byFlight.values()) list.sort((a, b) => a.adult - b.adult)
  const total = Number(result.result?.summary?.totalOutbound)
  return { complete: !(total > items.length), flights: [...byFlight] }
}

async function readCache(env: Env, key: string): Promise<Cached | null> {
  try {
    const text = await env.PROFILES?.get(key)
    if (!text) return null
    const cached = JSON.parse(text)
    return typeof cached?.at === 'number' && Array.isArray(cached.flights) ? cached : null
  } catch (e) {
    console.warn('보관함의 운임을 읽지 못했어요: ' + e)
    return null
  }
}

function toDayFares(cached: Cached): DayFares {
  return { byFlight: new Map(cached.flights), complete: cached.complete, checkedAt: cached.at }
}

function minutes(hhmm: string): number {
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
}
