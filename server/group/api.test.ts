/**
 * 함께 좌석 찾기 창구 확인. 규칙은 server/group/api.ts 머리 주석이 기준이다. 보관함 자리에는 Map이 앉아 있다.
 */
import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import type { Env } from '../config.ts'
import { handle } from '../index.ts'
import { kst } from '../kst.ts'

const store = new Map<string, string>()
const ENV: Env = { PROFILES: { get: async k => store.get(k) ?? null, put: async (k, v) => store.set(k, v), delete: async k => store.delete(k) } }
beforeEach(() => store.clear())

const DATE = kst(Date.now() + 3 * 86400_000).slice(0, 10)
const FLIGHT = {
  from: 'GMP', to: 'CJU', date: DATE, flight: 'ZE215', airline: '이스타항공', dep: '14:40', arr: '15:55',
  aircraft: 'B737-800', aircraftCode: 'B738', seatMap: 'ZE-B738-189',
}
const PREFS = { seatPosition: 'prefer-window', sunlight: 3, quietness: 3, turbulence: 3, quickExit: 3, view: 3 }

// oxlint-disable-next-line typescript/no-explicit-any
type Json = any
async function call(method: string, path: string, token: string | null = null, body?: unknown): Promise<{ status: number; json: Json }> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['X-Group-Token'] = token
  const res = await handle(new Request('http://x' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), ENV)
  return { status: res.status, json: await res.json() }
}
async function createGroup(seating = 'side') {
  const res = await call('POST', '/api/groups', null, { flight: FLIGHT, hostName: '김의서', seating })
  assert.equal(res.status, 201)
  return { id: res.json.id as string, host: res.json.token as string, code: res.json.group.invite.code as string }
}
async function join(id: string, code: string, name: string) {
  const res = await call('POST', `/api/groups/${id}/join`, null, { name, code })
  assert.equal(res.status, 201, JSON.stringify(res.json))
  return { token: res.json.token as string, memberId: res.json.group.me.id as string }
}

test('대표자가_그룹을_만들고_초대_링크로_들어온_사람과_취향을_모아_BEST_3를_받는다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  const junho = await join(id, code, '박준호')
  for (const token of [host, minji.token, junho.token])
    assert.equal((await call('PUT', `/api/groups/${id}/preferences`, token, PREFS)).status, 200)

  const res = await call('POST', `/api/groups/${id}/analyze`, host)
  assert.equal(res.status, 200)
  const { analysis, members } = res.json.group
  assert.deepEqual(members.map((m: Json) => [m.name, m.isHost, m.isDone]), [['김의서', true, true], ['이민지', false, true], ['박준호', false, true]])
  assert.equal(analysis.bundles.length, 3)
  assert.equal(analysis.bundles[0].assignments.length, 3)
  assert.deepEqual(new Set(analysis.bundles[0].assignments.map((a: Json) => a.name)), new Set(['김의서', '이민지', '박준호']))
  assert.equal(typeof analysis.bundles[0].fee, 'number') // 이스타는 좌석 추가금을 안다
})

test('답에는_남의_참여_열쇠가_나가지_않고_초대_코드는_대표자만_본다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  const asMember = await call('GET', `/api/groups/${id}`, minji.token)
  const asGuest = await call('GET', `/api/groups/${id}`)
  for (const res of [asMember, asGuest]) {
    assert.ok(!JSON.stringify(res.json).includes(host))
    assert.deepEqual([res.json.group.invite.code, res.json.group.invite.link], [null, null])
  }
  assert.ok(!JSON.stringify(asMember.json).includes(minji.token))
  assert.equal(asMember.json.group.me.id, minji.memberId)
  assert.equal(asGuest.json.group.me, null)
  assert.equal((await call('GET', `/api/groups/${id}`, host)).json.group.invite.code, code)
})

test('초대_코드가_틀리거나_만료되면_410이고_새_링크를_만들면_예전_코드는_못_쓴다', async () => {
  const { id, host, code } = await createGroup()
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '누구', code: 'ZZZZ' })).status, 410)
  const renewed = await call('POST', `/api/groups/${id}/invite`, host)
  assert.notEqual(renewed.json.group.invite.code, code)
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '누구', code })).status, 410)
  // 만료: 보관함의 만료 시각을 지난 시각으로 바꾼다
  const g = JSON.parse(store.get('group:' + id)!)
  g.invite.expiresAt = Date.now() - 1
  store.set('group:' + id, JSON.stringify(g))
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '누구', code: g.invite.code })).status, 410)
  assert.equal((await call('GET', `/api/groups/${id}`)).json.group.invite.expired, true)
})

test('9명이_차면_409', async () => {
  const { id, code } = await createGroup()
  for (let i = 0; i < 8; i++) await join(id, code, `사람${i}`)
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '열번째', code })).status, 409)
})

test('대표자만_앉는_방식_변경_내보내기_분석을_할_수_있다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  assert.equal((await call('PUT', `/api/groups/${id}/seating`, minji.token, { seating: 'aisle' })).status, 403)
  assert.equal((await call('POST', `/api/groups/${id}/analyze`, minji.token)).status, 403)
  assert.equal((await call('PUT', `/api/groups/${id}/seating`, host, { seating: 'aisle' })).json.group.seating, 'aisle')
  assert.equal((await call('PUT', `/api/groups/${id}/seating`, host, { seating: 'lap' })).status, 400)
  const hostId = (await call('GET', `/api/groups/${id}`, host)).json.group.me.id
  assert.equal((await call('DELETE', `/api/groups/${id}/members/${hostId}`, host)).status, 400)
  const kicked = await call('DELETE', `/api/groups/${id}/members/${minji.memberId}`, host)
  assert.equal(kicked.json.group.members.length, 1)
  assert.equal((await call('GET', `/api/groups/${id}`, minji.token)).json.group.me, null) // 내보낸 사람의 열쇠는 더 통하지 않는다
})

test('대표자는_다른_사람_취향을_대신_입력할_수_있고_참여자는_못_한다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  const junho = await join(id, code, '박준호')
  assert.equal((await call('PUT', `/api/groups/${id}/preferences?member=${junho.memberId}`, minji.token, PREFS)).status, 403)
  const res = await call('PUT', `/api/groups/${id}/preferences?member=${junho.memberId}`, host, PREFS)
  assert.equal(res.json.group.members.find((m: Json) => m.id === junho.memberId).isDone, true)
})

test('입력을_마친_사람이_2명보다_적으면_분석하지_않는다', async () => {
  const { id, host } = await createGroup()
  await call('PUT', `/api/groups/${id}/preferences`, host, PREFS)
  assert.equal((await call('POST', `/api/groups/${id}/analyze`, host)).status, 409)
})

test('입력_전인_사람은_빼고_분석한다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  await join(id, code, '박준호') // 입력하지 않음
  await call('PUT', `/api/groups/${id}/preferences`, host, PREFS)
  await call('PUT', `/api/groups/${id}/preferences`, minji.token, PREFS)
  const { analysis } = (await call('POST', `/api/groups/${id}/analyze`, host)).json.group
  assert.equal(analysis.memberIds.length, 2)
  assert.equal(analysis.bundles[0].seats.length, 2)
})

test('나란히_자리가_없으면_빈_BEST이고_넓히면_찾는다', async () => {
  const { id, host, code } = await createGroup('side')
  const others = [await join(id, code, 'a'), await join(id, code, 'b'), await join(id, code, 'c')]
  for (const token of [host, ...others.map(o => o.token)]) await call('PUT', `/api/groups/${id}/preferences`, token, PREFS)
  assert.deepEqual((await call('POST', `/api/groups/${id}/analyze`, host)).json.group.analysis.bundles, []) // 4명, 한쪽 3석
  await call('PUT', `/api/groups/${id}/seating`, host, { seating: 'aisle' })
  assert.equal((await call('POST', `/api/groups/${id}/analyze`, host)).json.group.analysis.bundles.length > 0, true)
})

test('잘못된_요청', async () => {
  assert.equal((await call('POST', '/api/groups', null, { flight: { ...FLIGHT, seatMap: '7C-B738-189' }, hostName: '나' })).status, 400) // 항공사와 배치도가 다르다
  assert.equal((await call('POST', '/api/groups', null, { flight: { ...FLIGHT, date: '2020-01-01' }, hostName: '나' })).status, 400)
  assert.equal((await call('POST', '/api/groups', null, { flight: FLIGHT, hostName: '' })).status, 400)
  assert.equal((await call('POST', '/api/groups', null, { flight: FLIGHT, hostName: '열한글자가넘는긴이름이에요' })).status, 400)
  assert.equal((await call('GET', '/api/groups/nope')).status, 404)
  assert.equal((await call('GET', '/api/groups/abcdefghij')).status, 404)
  const { id, host } = await createGroup()
  assert.equal((await call('PUT', `/api/groups/${id}/preferences`, null, PREFS)).status, 401)
  assert.equal((await call('PUT', `/api/groups/${id}/preferences`, host, { ...PREFS, view: 9 })).status, 400)
  assert.equal((await call('GET', '/api/groups')).status, 405)
})

test('보관함이_없으면_503', async () => {
  const res = await handle(new Request('http://x/api/groups/abcdefghij'), {})
  assert.equal(res.status, 503)
})

test('초대_링크는_편명과_코드_4자리이고_대소문자를_가리지_않는다', async () => {
  const { id, host, code } = await createGroup()
  assert.match(code, /^[A-HJKMNP-Z2-9]{4}$/)
  const link = (await call('GET', `/api/groups/${id}`, host)).json.group.invite.link
  assert.equal(link, `ZE215-${code}`)
  const found = await call('GET', `/api/groups/invite/${link.toLowerCase()}`)
  assert.equal(found.status, 200)
  assert.equal(found.json.group.id, id)
  assert.equal(found.json.group.invite.link, null) // 링크로 연 사람에게 코드를 다시 주지 않는다
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '소문자', code: code.toLowerCase() })).status, 201)
  assert.equal((await call('GET', '/api/groups/invite/ZE215-ZZZZ')).status, 404)
})

test('새_링크를_만들면_예전_링크는_찾을_수_없다', async () => {
  const { id, host } = await createGroup()
  const old = (await call('GET', `/api/groups/${id}`, host)).json.group.invite.link
  const renewed = (await call('POST', `/api/groups/${id}/invite`, host)).json.group.invite.link
  assert.notEqual(renewed, old)
  assert.equal((await call('GET', `/api/groups/invite/${old}`)).status, 404)
  assert.equal((await call('GET', `/api/groups/invite/${renewed}`)).status, 200)
})

test('입력을_마친_사람이_2명이_되면_마감하지_않아도_바로_BEST가_나오고_고칠_때마다_바뀐다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  assert.equal((await call('PUT', `/api/groups/${id}/preferences`, host, PREFS)).json.group.analysis, null) // 1명뿐
  const first = (await call('PUT', `/api/groups/${id}/preferences`, minji.token, PREFS)).json.group
  assert.equal(first.closed, false)
  assert.equal(first.analysis.bundles[0].seats.length, 2)
  const junho = await join(id, code, '박준호')
  const third = (await call('PUT', `/api/groups/${id}/preferences`, junho.token, PREFS)).json.group
  assert.equal(third.analysis.bundles[0].seats.length, 3)
  // 조회는 계산하지 않고 저장한 결과를 준다 (참여자도 볼 수 있다)
  assert.deepEqual((await call('GET', `/api/groups/${id}`, minji.token)).json.group.analysis, third.analysis)
  // 내보내면 다시 2명 기준
  const kicked = (await call('DELETE', `/api/groups/${id}/members/${junho.memberId}`, host)).json.group
  assert.equal(kicked.analysis.bundles[0].seats.length, 2)
})

test('확정하면_새_참여와_선호_수정이_막히고_다시_열면_풀린다', async () => {
  const { id, host, code } = await createGroup()
  const minji = await join(id, code, '이민지')
  for (const token of [host, minji.token]) await call('PUT', `/api/groups/${id}/preferences`, token, PREFS)
  const closed = (await call('POST', `/api/groups/${id}/analyze`, host)).json.group
  assert.equal(closed.closed, true)
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '늦은사람', code })).status, 409)
  assert.equal((await call('PUT', `/api/groups/${id}/preferences`, minji.token, PREFS)).status, 409)
  assert.equal((await call('POST', `/api/groups/${id}/reopen`, minji.token)).status, 403)
  assert.equal((await call('POST', `/api/groups/${id}/reopen`, host)).json.group.closed, false)
  assert.equal((await call('PUT', `/api/groups/${id}/preferences`, minji.token, PREFS)).status, 200)
  assert.equal((await call('POST', `/api/groups/${id}/join`, null, { name: '늦은사람', code })).status, 201)
})
