// 홈의 "진행 중인 함께 찾기"에 나올 그룹 확인 (npm test). 저장소와 서버는 흉내 낸다
import { getActiveGroups } from './group.ts'

function check(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`)
}

const TODAY = '2026-12-24'
const group = (id: string, date: string, dep = '10:00', me: object | null = { id: 'm', isHost: true, prefs: null }) => ({ id, flight: { date, dep }, me })

const server: Record<string, unknown> = {
  late: group('late', '2026-12-26', '14:00'),
  early: group('early', '2026-12-26', '06:00'),
  today: group('today', TODAY, '05:00'),
  past: group('past', '2026-12-23'),
  kicked: group('kicked', '2026-12-26', '08:00', null),
}
let asked: string[] = []
const failing = new Set(['offline'])
Object.defineProperty(globalThis, 'fetch', {
  value: async (url: string) => {
    const id = url.split('/').pop()!
    asked.push(id)
    if (failing.has(id)) throw new TypeError('Failed to fetch')
    return server[id] ? Response.json({ group: server[id] }) : Response.json({ error: 'GROUP_NOT_FOUND' }, { status: 404 })
  },
})

const storage: Record<string, string> = { 'seatme.searchHistory': '{}' }
Object.defineProperties(storage, {
  getItem: { value: (key: string) => (Object.hasOwn(storage, key) ? storage[key] : null) },
  setItem: { value: (key: string, value: string) => void (storage[key] = value) },
})
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
const ids = async () => (await getActiveGroups(TODAY)).map(({ id }) => id)

// 참여한 그룹이 없으면 서버에 묻지 않는다
check([await ids(), asked], [[], []])

// 출발이 이른 순. 지난 편 · 내보내진 그룹 · 없는 그룹 · 못 불러온 그룹은 빠진다
for (const id of ['late', 'past', 'early', 'kicked', 'gone', 'offline', 'today']) storage[`seatme.group.${id}`] = 'token'
check(await ids(), ['today', 'early', 'late'])

// 끝난 그룹은 다시 묻지 않지만, 잠깐 못 불러온 그룹은 다시 묻는다. 참여 열쇠는 지우지 않는다
asked = []
failing.clear()
server.offline = group('offline', '2026-12-25')
check(await ids(), ['today', 'offline', 'early', 'late'])
check(asked.sort(), ['early', 'late', 'offline', 'today'])
check(storage['seatme.group.past'], 'token')

// 저장소가 막혀 있어도 홈이 깨지지 않는다
Object.defineProperty(globalThis, 'localStorage', { get: () => { throw new Error('SecurityError') } })
check(await ids(), [])

console.log('group 확인 통과')
