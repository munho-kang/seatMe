// 함께 좌석 찾기. 서버 /api/groups의 그룹을 화면 모양으로 바꾸고, 창구를 부른다 (규칙은 server/group/api.ts 머리 주석).
// 로그인 없이 쓴다: 만들거나 참여할 때 받은 참여 열쇠를 이 기기(localStorage)에 그룹마다 두고 X-Group-Token으로 보낸다
import { useCallback, useEffect, useState } from 'react'
import { won } from './fare.ts'
import { AIRPORT_NAMES, type AirportCode } from './flights.ts'
import type { SeatProfile } from './seatProfile'

export type SeatingMode = 'side' | 'aisle' | 'front-back'

export const SEATING_OPTIONS: { value: SeatingMode; label: string }[] = [
  { value: 'side', label: '나란히만' },
  { value: 'aisle', label: '통로 건너도 괜찮아요' },
  { value: 'front-back', label: '앞뒤도 괜찮아요' },
]

export const SEATING_LABELS = Object.fromEntries(SEATING_OPTIONS.map(({ value, label }) => [value, label])) as Record<
  SeatingMode,
  string
>

// 아바타 색. Figma는 사람마다 파랑 · 초록 · 노랑 · 회색(입력 전)을 쓴다
export type AvatarTone = 'blue' | 'green' | 'yellow' | 'gray'
const TONES: AvatarTone[] = ['blue', 'green', 'yellow']

export type Member = {
  id: string
  name: string
  initial: string
  tone: AvatarTone
  isHost?: boolean
  isMe?: boolean
  isDone: boolean
}

// 간편 추천: 누르면 그 조건을 5(매우 중요)로 올린다. 창밖 풍경은 화면에 없는 전망 · 창가 쪽을 올린다
export const PRESETS = ['창밖 풍경', '조용히 쉬기', '빨리 내리기', '멀미 걱정'] as const
export type Preset = (typeof PRESETS)[number]

export type ConditionKey = 'sunlight' | 'turbulence' | 'quietness' | 'quickExit'

export const CONDITIONS: { key: ConditionKey; label: string }[] = [
  { key: 'sunlight', label: '햇빛' },
  { key: 'turbulence', label: '흔들림' },
  { key: 'quietness', label: '조용함' },
  { key: 'quickExit', label: '빠른 하차' },
]

// 자리 위치. 처음 온 사람도 바로 고를 수 있게 세 가지만 둔다 (Seat Profile의 "항상 창가" 등은 프로필을 켜면 그대로 쓴다)
export const SEAT_SIDES = [
  { value: 'window', label: '창가', position: 'prefer-window' },
  { value: 'aisle', label: '통로', position: 'prefer-aisle' },
  { value: 'any', label: '상관없음', position: 'any' },
] as const
export type SeatSide = (typeof SEAT_SIDES)[number]['value']

export function sideOf(position: string): SeatSide {
  return position.endsWith('window') ? 'window' : position.endsWith('aisle') ? 'aisle' : 'any'
}

export const PRESET_CONDITION: Record<Exclude<Preset, '창밖 풍경'>, ConditionKey> = {
  '조용히 쉬기': 'quietness',
  '빨리 내리기': 'quickExit',
  '멀미 걱정': 'turbulence',
}

// ── 서버 모양 ──

export type GroupFlight = {
  from: string
  to: string
  date: string
  flight: string
  airline: string
  dep: string
  arr: string
  aircraft: string
  aircraftCode: string
  seatMap: string
}

type ServerAssignment = {
  memberId: string
  name: string
  seat: string
  score: number
  features: string[]
  tradeoff: string | null
}

export type ServerBundle = {
  rank: number
  row: number
  rows: number[]
  columns: string
  seats: string[]
  score: number
  assignments: ServerAssignment[]
  fee: number | null
  fees: Record<string, number | null>
  exitSeats: string[]
}

export type Group = {
  id: string
  flight: GroupFlight
  seating: SeatingMode
  hostName: string
  members: { id: string; name: string; isHost: boolean; isDone: boolean; isMe: boolean }[]
  me: { id: string; isHost: boolean; prefs: SeatProfile | null } | null
  // link는 초대 링크 /g/ 뒤 부분 "ZE215-7QX2" (대표자에게만 온다)
  invite: { code: string | null; link: string | null; expiresAt: number | null; expired: boolean }
  // 입력을 마친 2명 이상의 실시간 BEST 3 (선호를 넣거나 고칠 때마다 서버가 다시 계산한다). 2명보다 적으면 null
  analysis: { at: number; seating: SeatingMode; memberIds: string[]; bundles: ServerBundle[] } | null
  // 대표자가 "이 결과로 확정하기"를 눌렀는지. 확정되면 새 참여 · 선호 수정이 막히고 예매할 수 있다
  closed: boolean
  maxMembers: number
}

// ── 화면 모양 ──

export type SeatAssignment = { member: Member; seat: string; score: number; good: string; tradeoff: string }

export type Bundle = Omit<ServerBundle, 'assignments'> & { assignments: SeatAssignment[] }

// 이름 첫 글자 대신 Figma처럼 성을 뺀 첫 글자 ('김의서' → '의'). 두 글자 이하면 첫 글자
export function initialOf(name: string) {
  return name.length >= 3 ? name[1] : name[0]
}

export function toMembers(group: Group): Member[] {
  return group.members.map((member, index) => ({
    id: member.id,
    name: member.name,
    initial: initialOf(member.name),
    tone: member.isDone ? TONES[index % TONES.length] : 'gray',
    isHost: member.isHost,
    isMe: member.isMe,
    isDone: member.isDone,
  }))
}

// 서버가 준 항목 이름을 문장으로 (좌석 상세 화면과 같은 표). 문구는 임시다 (디자인 확인)
const GOOD: Record<string, string> = {
  sunlight: '햇빛 노출이 낮은 편이에요',
  view: '창밖 전망이 좋은 자리예요',
  quietness: '통행과 소음 영향이 적은 편이에요',
  turbulence: '날개와 가까워 흔들림이 적은 편이에요',
  quickExit: '앞쪽이라 빨리 내릴 수 있어요',
  position: '원하던 쪽 자리예요',
}
const TRADEOFF: Record<string, string> = {
  sunlight: '비행 중 햇빛이 들 수 있어요',
  view: '창밖 전망은 기대하기 어려워요',
  quietness: '통행이나 소음이 있을 수 있어요',
  turbulence: '날개에서 멀어 흔들림이 느껴질 수 있어요',
  quickExit: '하차까지 조금 걸릴 수 있어요',
  position: '원하던 쪽 자리가 아니에요',
}

// 분석 결과의 묶음. 분석 뒤에 내보낸 사람도 이름 · 이니셜로 보여 준다
export function toBundles(group: Group): Bundle[] {
  const members = new Map(toMembers(group).map((member) => [member.id, member]))
  return (group.analysis?.bundles ?? []).map((bundle) => ({
    ...bundle,
    assignments: bundle.assignments.map((item, index) => ({
      member: members.get(item.memberId) ?? {
        id: item.memberId,
        name: item.name,
        initial: initialOf(item.name),
        tone: TONES[index % TONES.length],
        isDone: true,
      },
      seat: item.seat,
      score: item.score,
      good: GOOD[item.features[0]] ?? '특별히 두드러지는 조건은 없어요',
      tradeoff: item.tradeoff === null ? '특별히 아쉬운 점이 없어요' : TRADEOFF[item.tradeoff],
    })),
  }))
}

// 좌석 추가금 한 줄: 합계와 좌석별 금액. 모르면 항공사에서 확인하라고 한다
export function bundleFeeLine(bundle: Pick<Bundle, 'seats' | 'fee' | 'fees'>) {
  if (bundle.fee === null) return '좌석 지정 요금은 항공사에서 확인해 주세요'
  if (bundle.fee === 0) return '좌석 지정 무료'
  const each = bundle.seats.map((seat) => `${seat} ${won(bundle.fees[seat] ?? 0)}`).join(' · ')
  return `좌석 추가금 합계 ${won(bundle.fee)} (${each})`
}

// 좌석 번호 '23A' → 열 문자 'A'
export function getColumn(seat: string) {
  return seat.slice(-1)
}

// 편 카드 세 줄: "이스타항공 ZE215" · "12월 10일(목)" · "14:40 → 15:55" · "김포 → 제주 · B737-800 예정 · 1시간 15분"
export function describeFlight(flight: GroupFlight) {
  const [year, month, day] = flight.date.split('-').map(Number)
  const weekday = '일월화수목금토'[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const length = (minutes(flight.arr) - minutes(flight.dep) + 24 * 60) % (24 * 60)
  const hours = Math.floor(length / 60)
  const duration = [hours && `${hours}시간`, length % 60 && `${length % 60}분`].filter(Boolean).join(' ')
  const name = (code: string) => AIRPORT_NAMES[code as AirportCode] ?? code
  return {
    title: `${flight.airline} ${flight.flight}`,
    date: `${month}월 ${day}일(${weekday})`,
    time: `${flight.dep} → ${flight.arr}`,
    route: `${name(flight.from)} → ${name(flight.to)}`,
    detail: `${name(flight.from)} → ${name(flight.to)} · ${flight.aircraft ? `${flight.aircraft} 예정 · ` : ''}${duration}`,
  }
}

export function inviteUrl(group: Group) {
  return group.invite.link ? `${window.location.origin}/g/${group.invite.link}` : null
}

// ── 참여 열쇠 ──

const TOKEN_PREFIX = 'seatme.group.'
const tokenKey = (id: string) => TOKEN_PREFIX + id

export function groupToken(id: string) {
  try {
    return localStorage.getItem(tokenKey(id))
  } catch {
    return null
  }
}

function saveToken(id: string, token: string) {
  try {
    localStorage.setItem(tokenKey(id), token)
  } catch {
    // 저장할 수 없는 브라우저(비공개 창 일부)면 이 화면을 벗어나면 참여가 끊긴다
  }
}

// ── 창구 ──

export class GroupError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string) {
    super(code)
    this.status = status
    this.code = code
  }
}

async function call(method: string, id: string | null, path: string, body?: unknown) {
  const token = id && groupToken(id)
  const response = await fetch(`/api/groups${id ? `/${id}` : ''}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { 'X-Group-Token': token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await response.json().catch(() => ({}))
  if (!response.ok) throw new GroupError(response.status, json.error ?? 'FAILED')
  return json
}

export async function createGroup(flight: GroupFlight, hostName: string, seating: SeatingMode): Promise<Group> {
  const { id, token, group } = await call('POST', null, '', { flight, hostName, seating })
  saveToken(id, token)
  return group
}

export async function joinGroup(id: string, code: string, name: string): Promise<Group> {
  const { token, group } = await call('POST', id, '/join', { name, code })
  saveToken(id, token)
  return group
}

export const getGroup = async (id: string): Promise<Group> => (await call('GET', id, '')).group
// 초대 링크 /g/ZE215-7QX2 로 그룹 찾기. 없거나 새 링크로 바뀌었으면 GroupError(404 INVITE_NOT_FOUND)
export const getGroupByInvite = async (link: string): Promise<Group> =>
  (await call('GET', null, `/invite/${encodeURIComponent(link)}`)).group
export const savePreferences = async (id: string, prefs: SeatProfile, memberId?: string): Promise<Group> =>
  (await call('PUT', id, `/preferences${memberId ? `?member=${memberId}` : ''}`, prefs)).group
export const setSeating = async (id: string, seating: SeatingMode): Promise<Group> =>
  (await call('PUT', id, '/seating', { seating })).group
export const renewInvite = async (id: string): Promise<Group> => (await call('POST', id, '/invite')).group
export const removeMember = async (id: string, memberId: string): Promise<Group> =>
  (await call('DELETE', id, `/members/${memberId}`)).group
export const analyzeGroup = async (id: string): Promise<Group> => (await call('POST', id, '/analyze')).group
export const reopenGroup = async (id: string): Promise<Group> => (await call('POST', id, '/reopen')).group

// ── 홈의 "진행 중인 함께 찾기" ──

// 출발일이 지났거나, 내보내졌거나, 없어진 그룹의 id 목록. 홈을 열 때마다 다시 묻지 않으려고 적어 둔다 (참여 열쇠는 남긴다)
const FINISHED_KEY = 'seatme.finishedGroups'

function finishedIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(FINISHED_KEY) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

function joinedIds(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(TOKEN_PREFIX))
      .map((key) => key.slice(TOKEN_PREFIX.length))
  } catch {
    return []
  }
}

// 이 기기로 만들거나 참여한 그룹 중 아직 출발일이 지나지 않은 것 (출발이 이른 순).
// 못 불러온 그룹은 이번에만 뺀다. today는 한국 시각 'YYYY-MM-DD'
export async function getActiveGroups(today: string): Promise<Group[]> {
  const finished = finishedIds()
  const ended: string[] = []
  const found = await Promise.all(
    joinedIds()
      .filter((id) => !finished.includes(id))
      .map(async (id) => {
        try {
          const group = await getGroup(id)
          if (group.me && group.flight.date >= today) return group
          ended.push(id)
        } catch (error) {
          if (error instanceof GroupError && error.status === 404) ended.push(id)
        }
        return null
      }),
  )
  if (ended.length > 0) {
    try {
      localStorage.setItem(FINISHED_KEY, JSON.stringify([...finished, ...ended]))
    } catch {
      // 적어 두지 못하면 다음에 다시 물을 뿐이다
    }
  }
  const when = ({ flight }: Group) => `${flight.date} ${flight.dep}`
  return found.filter((group) => group !== null).sort((a, b) => when(a).localeCompare(when(b)))
}

// 그룹을 불러온다. pollMs가 있으면 그 간격으로 다시 불러온다 (대기실 · 입력 완료 화면이 다른 사람의 입력을 본다).
// group이 undefined면 불러오는 중, error가 있으면 실패 (404면 'GROUP_NOT_FOUND')
export function useGroup(id: string | null, pollMs?: number) {
  const [state, setState] = useState<{ group?: Group; error?: string }>({})
  const reload = useCallback(() => {
    if (!id) return
    getGroup(id)
      .then((group) => setState({ group }))
      .catch((error) => setState((prev) => ({ ...prev, error: error instanceof GroupError ? error.code : 'FAILED' })))
  }, [id])

  useEffect(() => {
    reload()
    if (!pollMs) return
    const timer = setInterval(reload, pollMs)
    return () => clearInterval(timer)
  }, [reload, pollMs])

  return {
    group: state.group,
    error: id ? state.error : 'GROUP_NOT_FOUND',
    reload,
    setGroup: (group: Group) => setState({ group }),
  }
}
