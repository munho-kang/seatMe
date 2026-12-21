// 간략화 표시(simple) 도우미 확인. `npm test`로 돌린다. 틀리면 오류를 내고 멈춘다
import { isSimple, rankTitle, simpleStart } from './simple.ts'

function check(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`기대한 값 ${JSON.stringify(expected)} / 실제 값 ${JSON.stringify(actual)}`)
  }
}

check(isSimple(new URLSearchParams('from=GMP&simple=1')), true)
check(isSimple(new URLSearchParams('from=GMP')), false)

// 저장된 취향이 있으면 바로 검색, 없으면 취향 입력을 거쳐 검색으로
check(simpleStart(true), '/flight?simple=1')
const start = new URL(simpleStart(false), 'http://localhost')
check(start.pathname, '/onboarding')
// 온보딩이 읽는 back이 간략화 검색 주소 그대로다 (감싸지 않으면 표시가 잘려 기존 화면으로 샌다)
check(start.searchParams.get('back'), '/flight?simple=1')

// TOP 3는 "추천 N위", 그 밖은 "N위"
check(rankTitle({ seat: '34F', rank: 1, score: 92 }, true), '34F · 추천 1위 · 92점')
check(rankTitle({ seat: '21C', rank: 12, score: 71 }, false), '21C · 12위 · 71점')

console.log('simple 확인 통과')
