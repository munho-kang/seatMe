import type { D1, Env } from '../config.ts'
import { validDay } from '../flight/flights.ts'
import { kst } from '../kst.ts'
import { validProfile } from '../profile/api.ts'
import type { Preferences } from '../recommend/scorer.ts'
import { sunOf } from '../recommend/sun.ts'
import { seatMaps } from '../seatmap/repository.ts'
import { applyFees } from '../seatmap/seatMap.ts'
import { type Bundle, findBundles, SEATING_MODES, type SeatingMode } from './bundles.ts'

/**
 * 함께 좌석 찾기 창구 — /api/groups. 그룹은 보관함 PROFILES(D1 kv)에 "group:<id>" 열쇠로 JSON 하나로 둔다.
 * 로그인 없이 쓴다: 만들거나 참여하면 참여 열쇠(token)를 주고, 화면은 그 열쇠를 X-Group-Token 머리말로 실어 보낸다.
 * 초대 링크는 /g/<편명>-<초대 코드> (예: /g/ZE215-7QX2). 코드는 헷갈리는 글자를 뺀 대문자 · 숫자 4자리이고,
 * 보관함에 "invite:<편명>-<코드>" → 그룹 id를 따로 둔다. INVITE_MS(24시간) 뒤 만료되고, 대표자가 새로 만들면 예전 링크는 못 쓴다.
 *
 *  - GET    /api/groups/invite/<편명-코드> → {group} (대소문자 무시). 없거나 바뀐 링크는 404 INVITE_NOT_FOUND
 *  - POST   /api/groups                     {flight, hostName, seating} → 201 {id, token, group}
 *  - GET    /api/groups/<id>                → {group} (열쇠가 없어도 볼 수 있다: 참여 화면 · 결과 공유)
 *  - POST   /api/groups/<id>/join           {name, code} → 201 {token, group}. 410 INVITE_EXPIRED · 409 GROUP_FULL
 *  - PUT    /api/groups/<id>/preferences    취향 6칸 (?member=<id>면 대표자가 대신 입력) → {group}
 *  - PUT    /api/groups/<id>/seating        {seating} (대표자) → {group}
 *  - POST   /api/groups/<id>/invite         (대표자) 새 초대 코드 → {group}
 *  - DELETE /api/groups/<id>/members/<mid>  (대표자, 자기 자신은 못 뺀다) → {group}
 *  - POST   /api/groups/<id>/analyze        (대표자, 입력 마친 사람 2명 이상) 지금 결과로 확정 → {group}
 *  - POST   /api/groups/<id>/reopen         (대표자) 확정을 풀어 다시 참여 · 수정할 수 있게 → {group}
 *
 * 실시간 미리보기 (모두의 일정 조율처럼 마감을 기다리지 않는다): 선호 입력 · 앉는 방식 변경 · 내보내기 때마다
 * 입력을 마친 사람(2명 이상)으로 BEST 3를 다시 계산해 group.analysis에 둔다. 2명보다 적으면 null.
 * 대표자가 확정하면(closed) 결과가 고정된다: 새 참여는 409 CLOSED, 선호 수정은 409 CLOSED. 앉는 방식 변경 · 내보내기는 다시 계산한다.
 * 계산은 바꿀 때만 하고 조회(GET, 화면이 4초마다 부른다)는 저장한 결과를 읽기만 한다.
 * 이름 · 취향이 계속 남지 않게, 출발일이 지난 그룹은 날마다 purgeGroups가 지운다 (개인정보 처리방침 2번에 적은 약속).
 * group 모양은 view() 주석. 참여 열쇠는 어떤 답에도 남의 것이 나가지 않는다.
 * ponytail: 그룹 하나를 통째로 읽고 쓴다. 두 사람이 같은 순간에 참여하면 한 명이 빠질 수 있다 (참여 화면이 실패를 알려 다시 누르면 된다).
 * 몰리는 일이 생기면 참여자를 D1 표의 행으로 나눈다.
 */
export const INVITE_MS = 24 * 3600_000
export const MAX_MEMBERS = 9 // 항공사 온라인 예매가 한 번에 받는 인원 (src/booking.ts MAX_PASSENGERS)
const NAME_MAX = 10

export type GroupFlight = {
  from: string; to: string; date: string; flight: string; airline: string
  dep: string; arr: string; aircraft: string; aircraftCode: string; seatMap: string
}
type StoredMember = { id: string; token: string; name: string; isHost: boolean; prefs: Preferences | null; joinedAt: number }
type Analysis = { at: number; seating: SeatingMode; memberIds: string[]; bundles: Bundle[] }
export type Group = {
  id: string; createdAt: number; flight: GroupFlight; seating: SeatingMode
  invite: { code: string; expiresAt: number }; members: StoredMember[]; analysis: Analysis | null
  closedAt?: number | null // 대표자가 확정한 시각. 없거나 null이면 열려 있다 (실시간 미리보기)
}

const FLIGHT = /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/

export async function groupApi(request: Request, env: Env, now: number): Promise<Response> {
  const store = env.PROFILES
  if (!store) return error(503, 'STORE_UNAVAILABLE')
  const parts = new URL(request.url).pathname.split('/').slice(3) // ['', 'api', 'groups', ...]
  const method = request.method

  if (parts.length === 0) {
    if (method !== 'POST') return error(405, 'METHOD_NOT_ALLOWED')
    return create(await body(request), env, now)
  }
  if (parts[0] === 'invite' && parts.length === 2 && method === 'GET') {
    const groupId = await store.get(inviteKey(parts[1]))
    const found = groupId === null ? null : await load(env, groupId)
    if (!found) return error(404, 'INVITE_NOT_FOUND')
    return Response.json({ group: view(found, null, now) })
  }
  const id = parts[0]
  if (!/^[a-z0-9]{10}$/.test(id)) return error(404, 'GROUP_NOT_FOUND')
  const group = await load(env, id)
  if (!group) return error(404, 'GROUP_NOT_FOUND')
  const me = group.members.find(m => m.token === request.headers.get('X-Group-Token')) ?? null
  const action = parts.slice(1).join('/')
  const save = async () => {
    await store.put(key(id), JSON.stringify(group))
    return Response.json({ group: view(group, me, now) })
  }
  // 바꾼 내용을 먼저 저장하고 나서 BEST 3를 다시 계산해 한 번 더 저장한다.
  // 계산이 무료 요금제 CPU 한도(10ms)를 넘어 요청이 끊겨도 입력한 선호 · 바꾼 설정은 남는다 (미리보기만 다음 변경 때 따라잡는다)
  const saveThenRefresh = async () => {
    await store.put(key(id), JSON.stringify(group))
    refresh(group, now)
    return save()
  }

  if (action === '' && method === 'GET') return Response.json({ group: view(group, me, now) })

  if (action === 'join' && method === 'POST') {
    const b = await body(request)
    const name = cleanName(b?.name)
    if (name === null) return error(400, 'INVALID_NAME')
    const code = typeof b?.code === 'string' ? b.code.toUpperCase() : null
    if (code !== group.invite.code || now >= group.invite.expiresAt) return error(410, 'INVITE_EXPIRED')
    if (group.closedAt) return error(409, 'CLOSED')
    if (group.members.length >= MAX_MEMBERS) return error(409, 'GROUP_FULL')
    const member: StoredMember = { id: randomId(6), token: randomId(24), name, isHost: false, prefs: null, joinedAt: now }
    group.members.push(member)
    await store.put(key(id), JSON.stringify(group))
    return Response.json({ token: member.token, group: view(group, member, now) }, { status: 201 })
  }

  if (!me) return error(401, 'NOT_MEMBER')

  if (action === 'preferences' && method === 'PUT') {
    const targetId = new URL(request.url).searchParams.get('member')
    const target = targetId === null ? me : group.members.find(m => m.id === targetId)
    if (!target) return error(404, 'MEMBER_NOT_FOUND')
    if (target !== me && !me.isHost) return error(403, 'HOST_ONLY')
    const prefs = validProfile(await body(request)) as Preferences | null
    if (prefs === null) return error(400, 'INVALID_PREFERENCES')
    if (group.closedAt) return error(409, 'CLOSED')
    target.prefs = prefs
    return saveThenRefresh()
  }

  if (!me.isHost) return error(403, 'HOST_ONLY')

  if (action === 'seating' && method === 'PUT') {
    const seating = (await body(request))?.seating as SeatingMode
    if (!SEATING_MODES.includes(seating)) return error(400, 'INVALID_SEATING')
    group.seating = seating
    return saveThenRefresh()
  }
  if (action === 'invite' && method === 'POST') {
    await store.delete(inviteKey(linkOf(group)))
    group.invite = { code: await newInviteCode(env, group.flight.flight, id), expiresAt: now + INVITE_MS }
    return save()
  }
  const kick = /^members\/([a-z0-9]{6})$/.exec(action)
  if (kick && method === 'DELETE') {
    const target = group.members.find(m => m.id === kick[1])
    if (!target) return error(404, 'MEMBER_NOT_FOUND')
    if (target === me) return error(400, 'CANNOT_REMOVE_HOST')
    group.members = group.members.filter(m => m !== target)
    return saveThenRefresh()
  }
  if (action === 'analyze' && method === 'POST') {
    if (group.members.filter(m => m.prefs !== null).length < 2) return error(409, 'NOT_ENOUGH_MEMBERS')
    refresh(group, now)
    group.closedAt = now
    return save()
  }
  if (action === 'reopen' && method === 'POST') {
    group.closedAt = null
    return save()
  }
  return error(405, 'METHOD_NOT_ALLOWED')
}

/**
 * 출발일이 지난 그룹과 그 초대 링크를 지운다. 날마다 한국 시각 0시 10분에 돈다 (wrangler.jsonc의 crons → index.ts scheduled).
 * 초대 링크는 그룹을 보고 찾으므로 먼저 지운다. 중간에 끊겨도 다음 날 다시 돌면 남은 것이 지워진다.
 */
export async function purgeGroups(db: D1, now: number): Promise<void> {
  const today = kst(now).slice(0, 10)
  const past = "key LIKE 'group:%' AND json_extract(value, '$.flight.date') < ?"
  await db.prepare(`DELETE FROM kv WHERE key LIKE 'invite:%' AND value IN (SELECT substr(key, 7) FROM kv WHERE ${past})`).bind(today).run()
  await db.prepare(`DELETE FROM kv WHERE ${past}`).bind(today).run()
}

/** 입력을 마친 사람(2명 이상)으로 BEST 3를 다시 계산한다. 2명보다 적으면 결과를 지운다. */
function refresh(group: Group, now: number) {
  const ready = group.members.filter(m => m.prefs !== null)
  if (ready.length < 2) {
    group.analysis = null
    return
  }
  const f = group.flight
  const map = applyFees(seatMaps.fileById(f.seatMap)!, seatMaps.findById(f.seatMap)!, `${f.from}-${f.to}`, f.date)
  const members = ready.map(m => ({ id: m.id, name: m.name, prefs: m.prefs! }))
  group.analysis = {
    at: now, seating: group.seating, memberIds: members.map(m => m.id),
    bundles: findBundles(map, sunOf(f.from, f.to, f.date, f.dep, f.arr), members, group.seating),
  }
}

/**
 * 화면에 보내는 그룹. 참여 열쇠는 빼고, 초대 코드는 대표자에게만 준다.
 * { id, flight, seating, hostName,
 *   members: [{id, name, isHost, isDone, isMe}] (들어온 순서),
 *   me: {id, isHost, prefs} | null,
 *   invite: {code | null, link | null ("ZE215-7QX2", /g/ 뒤에 붙는다), expiresAt | null, expired},
 *   analysis: {at, seating, memberIds, bundles} | null (입력 마친 2명 이상의 실시간 BEST 3),
 *   closed (대표자가 확정했는지), maxMembers }
 */
export function view(group: Group, me: StoredMember | null, now: number) {
  const host = group.members.find(m => m.isHost)
  return {
    id: group.id, flight: group.flight, seating: group.seating, hostName: host?.name ?? '',
    members: group.members.map(m => ({ id: m.id, name: m.name, isHost: m.isHost, isDone: m.prefs !== null, isMe: m === me })),
    me: me && { id: me.id, isHost: me.isHost, prefs: me.prefs },
    invite: {
      code: me?.isHost ? group.invite.code : null,
      link: me?.isHost ? linkOf(group) : null,
      expiresAt: me?.isHost ? group.invite.expiresAt : null,
      expired: now >= group.invite.expiresAt,
    },
    analysis: group.analysis,
    closed: Boolean(group.closedAt),
    maxMembers: MAX_MEMBERS,
  }
}

async function create(b: Record<string, unknown> | null, env: Env, now: number): Promise<Response> {
  const flight = validFlight(b?.flight, now)
  if (flight === null) return error(400, 'INVALID_FLIGHT')
  const name = cleanName(b?.hostName)
  if (name === null) return error(400, 'INVALID_NAME')
  const seating = SEATING_MODES.includes(b?.seating as SeatingMode) ? b!.seating as SeatingMode : 'side'
  const host: StoredMember = { id: randomId(6), token: randomId(24), name, isHost: true, prefs: null, joinedAt: now }
  const id = randomId(10)
  const group: Group = {
    id, createdAt: now, flight, seating,
    invite: { code: await newInviteCode(env, flight.flight, id), expiresAt: now + INVITE_MS }, members: [host], analysis: null,
  }
  await env.PROFILES!.put(key(group.id), JSON.stringify(group))
  return Response.json({ id: group.id, token: host.token, group: view(group, host, now) }, { status: 201 })
}

/** 화면이 /api/flights에서 받아 고른 편 (FlightResultsPage.handleSelect가 주소에 실은 값). /api/recommend와 같은 규칙으로 확인한다. */
function validFlight(raw: unknown, now: number): GroupFlight | null {
  if (typeof raw !== 'object' || raw === null) return null
  const f = raw as Record<string, unknown>
  const text = (name: string, max = 40) => (typeof f[name] === 'string' && (f[name] as string).length <= max ? f[name] as string : null)
  const [from, to, date, flight, airline, dep, arr, aircraft, aircraftCode, seatMap] =
    ['from', 'to', 'date', 'flight', 'airline', 'dep', 'arr', 'aircraft', 'aircraftCode', 'seatMap'].map(name => text(name))
  const day = validDay(from, to, date, now)
  if (day === null || flight === null || !FLIGHT.test(flight) || dep === null || !HH_MM.test(dep)
    || arr === null || !HH_MM.test(arr) || airline === null || aircraft === null || aircraftCode === null || seatMap === null)
    return null
  if (!seatMaps.candidatesFor(flight.slice(0, 2), aircraftCode, null).ids.includes(seatMap)) return null
  return { from: from!, to: to!, date: day, flight, airline, dep, arr, aircraft, aircraftCode, seatMap }
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const name = raw.trim()
  return name.length >= 1 && name.length <= NAME_MAX ? name : null
}

async function load(env: Env, id: string): Promise<Group | null> {
  const text = await env.PROFILES!.get(key(id))
  return text === null ? null : JSON.parse(text)
}

async function body(request: Request): Promise<Record<string, unknown> | null> {
  const b = await request.json().catch(() => null)
  return typeof b === 'object' && b !== null ? b as Record<string, unknown> : null
}

function key(id: string) {
  return 'group:' + id
}

/** 초대 링크의 /g/ 뒤 부분 "ZE215-7QX2". */
function linkOf(group: Group) {
  return `${group.flight.flight}-${group.invite.code}`
}

function inviteKey(link: string) {
  return 'invite:' + link.toUpperCase()
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // 헷갈리는 I · L · O · 0 · 1을 뺀 31글자
const CODE_LENGTH = 4 // 편명마다 31^4 ≈ 92만 가지

/** 같은 편명 안에서 겹치지 않는 초대 코드를 만들고, 보관함에 "invite:<편명-코드>" → 그룹 id를 넣는다. */
async function newInviteCode(env: Env, flight: string, groupId: string): Promise<string> {
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH))
    const code = [...bytes].map(b => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('')
    const link = inviteKey(`${flight}-${code}`)
    if ((await env.PROFILES!.get(link)) !== null) continue
    await env.PROFILES!.put(link, groupId)
    return code
  }
}

function error(status: number, code: string): Response {
  return Response.json({ error: code }, { status })
}

const ALPHABET = 'abcdefghijkmnpqrstuvwxyz23456789'.slice(0, 32) // 헷갈리는 l · o · 0 · 1을 뺀 32글자

/** 추측할 수 없는 무작위 글자 (글자 하나에 5비트). */
export function randomId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length))
  return [...bytes].map(b => ALPHABET[b % 32]).join('')
}
