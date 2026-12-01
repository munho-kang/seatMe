// 함께 좌석 찾기 화면의 mock 데이터. 그룹 · 참여자 · 추천 결과는 아직 서버가 없어 Figma 예시 값을 그대로 쓴다.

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

export type Member = {
  name: string
  initial: string
  tone: AvatarTone
  isHost?: boolean
  isMe?: boolean
  isDone: boolean
}

export const GROUP_FLIGHT = {
  airline: '대한항공 KE1203',
  date: '11월 22일(토)',
  time: '08:10 → 09:20',
  detail: '김포 → 제주 · B737-800 예정 · 1시간 10분',
}

export const HOST_NAME = '김의서'

export const MEMBERS: Member[] = [
  { name: '김의서', initial: '의', tone: 'blue', isHost: true, isMe: true, isDone: true },
  { name: '이민지', initial: '민', tone: 'green', isDone: true },
  { name: '박준호', initial: '준', tone: 'yellow', isDone: true },
  { name: '최서연', initial: '서', tone: 'gray', isDone: false },
]

export const INVITE_LINK = 'seatme.app/g/KE1203-7QX2'
export const MAX_GROUP_SIZE = 9

export const PRESETS = ['창밖 풍경', '조용히 쉬기', '빨리 내리기', '멀미 걱정']

export type ConditionKey = 'sunlight' | 'turbulence' | 'quietness' | 'quickExit'

export const CONDITIONS: { key: ConditionKey; label: string }[] = [
  { key: 'sunlight', label: '햇빛' },
  { key: 'turbulence', label: '흔들림' },
  { key: 'quietness', label: '조용함' },
  { key: 'quickExit', label: '빠른 하차' },
]

export type SeatAssignment = {
  member: Member
  seat: string
  score: number
  good: string
  tradeoff: string
}

export type Bundle = {
  rank: number
  row: number
  seats: string[]
  score: number
  assignments: SeatAssignment[]
}

const [UISEO, MINJI, JUNHO] = MEMBERS

export const BUNDLES: Bundle[] = [
  {
    rank: 1,
    row: 23,
    seats: ['23A', '23B', '23C'],
    score: 86,
    assignments: [
      { member: MINJI, seat: '23A', score: 91, good: '창밖을 보고 싶은 민지 님에게 잘 맞아요', tradeoff: '하차까지 조금 걸릴 수 있어요' },
      { member: UISEO, seat: '23B', score: 84, good: '햇빛 노출이 낮은 편이에요', tradeoff: '가운데 자리예요' },
      { member: JUNHO, seat: '23C', score: 83, good: '통로 쪽이라 빨리 내리기 좋은 편이에요', tradeoff: '예상 소음이 조금 있는 위치예요' },
    ],
  },
  {
    rank: 2,
    row: 15,
    seats: ['15D', '15E', '15F'],
    score: 81,
    assignments: [
      { member: JUNHO, seat: '15D', score: 77, good: '통로 쪽이라 빨리 내리고 싶은 준호 님에게 맞는 편이에요', tradeoff: '날개 근처라 엔진 소리가 들릴 수 있어요' },
      { member: UISEO, seat: '15E', score: 79, good: '날개 근처라 흔들림을 신경 쓰는 의서 님에게 맞는 편이에요', tradeoff: '가운데 자리예요' },
      { member: MINJI, seat: '15F', score: 87, good: '창밖을 보고 싶은 민지 님에게 잘 맞아요', tradeoff: '날개가 창밖을 조금 가릴 수 있어요' },
    ],
  },
  {
    rank: 3,
    row: 27,
    seats: ['27A', '27B', '27C'],
    score: 78,
    assignments: [
      { member: MINJI, seat: '27A', score: 82, good: '창밖을 보고 싶은 민지 님에게 맞는 편이에요', tradeoff: '하차까지 조금 걸릴 수 있어요' },
      { member: UISEO, seat: '27B', score: 76, good: '햇빛 노출이 낮은 편이에요', tradeoff: '가운데 자리예요' },
      { member: JUNHO, seat: '27C', score: 75, good: '통로 쪽 자리예요', tradeoff: '화장실과 가까워 통행이 있을 수 있어요' },
    ],
  },
]

// 좌석 번호 '23A' → 열 문자 'A'
export function getColumn(seat: string) {
  return seat.slice(-1)
}
