// 저장된 Seat Profile 읽기 확인. `npm test`로 돌린다. 틀리면 오류를 내고 멈춘다
import { describeSeatProfile, hasCriteria, parseSeatProfile, profileBasis, profileCaption, wantedSide } from './seatProfile.ts'

function check(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`기대한 값 ${JSON.stringify(expected)} / 실제 값 ${JSON.stringify(actual)}`)
  }
}

const defaults = { seatPosition: 'prefer-window', sunlight: 5, quietness: 4, turbulence: 4, quickExit: 2, view: 3 }
const saved = { seatPosition: 'always-aisle', sunlight: 1, quietness: 2, turbulence: 3, quickExit: 4, view: 5 }

// 저장한 값은 그대로 돌아온다
check(parseSeatProfile(JSON.stringify(saved)), saved)
// 저장한 적이 없거나 망가진 글자면 기본값
for (const text of [null, '', '{', 'null', '3']) check(parseSeatProfile(text), defaults)
// 틀린 칸만 기본값으로 바꾸고, 모르는 칸은 버린다 (서버로 그대로 실려 가기 때문)
check(parseSeatProfile(JSON.stringify({ ...saved, seatPosition: 'middle', sunlight: 6, view: '5', extra: 1 })), {
  ...saved,
  seatPosition: 'prefer-window',
  sunlight: 5,
  view: 3,
})
// 요약 한 줄은 저장된 값을 그대로 보여 준다
check(describeSeatProfile(parseSeatProfile(null)), '창가 선호 · 햇빛 5 · 조용함 4 · 흔들림 4')
check(describeSeatProfile(parseSeatProfile(JSON.stringify(saved))), '항상 통로 · 햇빛 1 · 조용함 2 · 흔들림 3')

// 좌석을 비교할 기준이 하나라도 있는가. 전부 "신경 안 씀" · "상관없어요"면 모든 좌석이 100점이라 추천하지 않는다
const none = { seatPosition: 'any', sunlight: 1, quietness: 1, turbulence: 1, quickExit: 1, view: 1 } as const
check(hasCriteria(none), false)
check(hasCriteria({ ...none, seatPosition: 'prefer-aisle' }), true)
for (const key of ['sunlight', 'quietness', 'turbulence', 'quickExit', 'view']) check(hasCriteria({ ...none, [key]: 2 }), true)
check(hasCriteria(parseSeatProfile(null)), true)

// 추천 설명은 점수와 같은 취향을 읽는다: 주소에 이번 여행 취향(?trip=)이 있으면 그것, 없으면 저장된 취향(여기서는 기본값 = 창가)
const usual = new URLSearchParams()
const aisleTrip = new URLSearchParams({ trip: JSON.stringify(saved) })
const windowTrip = new URLSearchParams({ trip: JSON.stringify({ ...saved, seatPosition: 'always-window' }) })
check(wantedSide(usual), '창가')
check(wantedSide(aisleTrip), '통로')
check(wantedSide(windowTrip), '창가')
check(profileCaption(usual), '평소 취향 반영')
check(profileCaption(aisleTrip), '이번 여행 취향 반영')
check(profileBasis(usual), '내 Seat Profile 기준')
check(profileBasis(aisleTrip), '이번 여행 취향 기준')

console.log('seatProfile 확인 통과')
