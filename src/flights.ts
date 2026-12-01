// 서버(GET /api/flights)가 받는 공항은 GMP·CJU·PUS뿐이라 이 3개만 고를 수 있게 한다
export const AIRPORTS = [
  { code: 'GMP', name: '김포', fullName: '김포국제공항' },
  { code: 'CJU', name: '제주', fullName: '제주국제공항' },
  { code: 'PUS', name: '부산', fullName: '김해국제공항' },
] as const

export type AirportCode = (typeof AIRPORTS)[number]['code']

export const AIRPORT_NAMES = Object.fromEntries(AIRPORTS.map(({ code, name }) => [code, name])) as Record<AirportCode, string>

export type Passengers = { adult: number; child: number; infant: number }

export function formatPassengers({ adult, child, infant }: Passengers) {
  const parts = [`성인 ${adult}명`]
  if (child > 0) parts.push(`소아 ${child}명`)
  if (infant > 0) parts.push(`유아 ${infant}명`)
  return parts.join(', ')
}

export type Flight = {
  airline: string
  flightNumber: string
  departureTime: string
  arrivalTime: string
  aircraft: string
  aircraftCode: string
  seatMapReady: boolean
  duration: string
  // 좌석 배치도 후보 id. 대표 배치가 맨 앞이고, 없으면 []
  seatMaps: string[]
  // 후보가 하나로 정해졌는가. 후보 개수로 판단하지 않고 이 값을 그대로 쓴다 (후보가 하나여도 false일 수 있다)
  seatMapConfirmed: boolean
  // 운임 등급들. 싼 것부터, 편도 1인 금액(원, 운임 · 세금 · 유류할증료 · 마이리얼트립 발권 수수료 1,000원 포함). 모르면 []
  // child는 소아 1인 금액(모르면 null), seats는 그 등급의 남은 좌석(9에서 멈춤). 유아 운임은 없다. 실시간으로 바뀌는 참고 값이다
  fares: { adult: number; child: number | null; seats: number }[]
}

function isAirportCode(value: string | null): value is AirportCode {
  return value !== null && value in AIRPORT_NAMES
}

// URL 쿼리의 경로를 읽는다. 값이 없거나 잘못되면 Figma 기본 경로(김포 → 제주)를 쓴다
export function getRouteTitle(searchParams: URLSearchParams) {
  const from = searchParams.get('from')
  const to = searchParams.get('to')
  return `${AIRPORT_NAMES[isAirportCode(from) ? from : 'GMP']} → ${AIRPORT_NAMES[isAirportCode(to) ? to : 'CJU']}`
}
