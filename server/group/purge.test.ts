/**
 * 출발일이 지난 그룹 자동 삭제 확인. SQL을 그대로 돌려야 해서 Map 대신 메모리 SQLite(D1과 같은 엔진)를 쓴다.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import type { D1 } from '../config.ts'
import worker from '../index.ts'
import { fromKst } from '../kst.ts'
import { purgeGroups } from './api.ts'

function database(rows: Record<string, unknown>) {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(readFileSync(new URL('../../migrations/0001_kv.sql', import.meta.url), 'utf8'))
  for (const [key, value] of Object.entries(rows))
    sqlite.prepare('INSERT INTO kv VALUES (?, ?)').run(key, typeof value === 'string' ? value : JSON.stringify(value))
  const DB: D1 = {
    prepare: sql => ({
      bind: (...values) => ({
        first: async column => sqlite.prepare(sql).get(...values)?.[column],
        run: async () => sqlite.prepare(sql).run(...values),
      }),
    }),
  }
  return { DB, keys: () => sqlite.prepare('SELECT key FROM kv ORDER BY key').all().map(row => row.key) }
}
const group = (date: string) => ({ flight: { date }, members: [{ name: '김의서' }] })
const ROWS = {
  'group:past': group('2026-12-24'), 'invite:ZE215-AAAA': 'past',
  'group:today': group('2026-12-25'), 'invite:ZE215-BBBB': 'today',
  'group:later': group('2026-12-26'), 'invite:ZE215-CCCC': 'later',
  'account:past': { nickname: '민지' }, 'email:a@b.c': { id: 'past' }, 'some-user': { flight: { date: '2026-01-01' } },
}
const KEPT = Object.keys(ROWS).filter(key => key !== 'group:past' && key !== 'invite:ZE215-AAAA').sort()

test('출발일이_지난_그룹과_초대_링크만_지우고_나머지_기록은_그대로_둔다', async () => {
  const { DB, keys } = database(ROWS)
  await purgeGroups(DB, fromKst('2026-12-25', '00:10'))
  assert.deepEqual(keys(), KEPT)
})

test('출발_당일은_한국_시각으로_자정까지_남는다', async () => {
  const { DB, keys } = database(ROWS)
  await purgeGroups(DB, fromKst('2026-12-24', '23:59')) // UTC로는 14:59
  assert.deepEqual(keys(), Object.keys(ROWS).sort())
})

test('정해진_시각에_깨어나면_그_시각_기준으로_지운다', async () => {
  const { DB, keys } = database(ROWS)
  await worker.scheduled({ scheduledTime: fromKst('2026-12-25', '00:10') }, { DB })
  assert.deepEqual(keys(), KEPT)
})
