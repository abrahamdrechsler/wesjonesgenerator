import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { ClickTable, countNewForm } from '../worker/new-form.mjs'

const origin = 'https://abedrechsler.com'
const event = (ip, headers = {}, method = 'POST') =>
  new Request(origin + '/wesjonesgenerator/new-form', {
    method,
    headers: { Origin: origin, 'X-WJA-Action': 'new-form', 'CF-Connecting-IP': ip, ...headers },
  })

test('clicks group by edge address across restarts and concurrent requests', async () => {
  const db = new DatabaseSync(':memory:')
  const keys = new Map()
  const storage = {
    sql: { exec: (sql, ...params) => db.prepare(sql).run(...params) },
    kv: { get: (key) => keys.get(key), put: (key, value) => keys.set(key, value) },
  }
  let table = new ClickTable(storage)
  const env = {
    WJA_CLICKS: {
      getByName: (name) => {
        assert.equal(name, 'new-form')
        return table
      },
    },
  }
  await Promise.all(
    Array.from({ length: 10 }, async () => {
      const res = await countNewForm(event('192.0.2.1'), env)
      assert.equal(res.status, 204)
      assert.equal(res.body, null)
    }),
  )
  table = new ClickTable(storage)
  await countNewForm(event('192.0.2.1', { 'X-Forwarded-For': '192.0.2.2' }), env)
  await countNewForm(event('2001:db8::1'), env)
  const rows = db.prepare('SELECT * FROM new_form_clicks ORDER BY clicks DESC').all()
  assert.deepEqual(
    rows.map((r) => r.clicks),
    [11, 1],
  )
  for (const row of rows) assert.match(row.visitor, /^[0-9a-f]{32}$/)
  db.close()
})

test('reading counts, missing edge IP and cross-origin events are refused before storage', async () => {
  for (const request of [
    event('192.0.2.1', {}, 'GET'),
    event(''),
    event('192.0.2.1', { Origin: 'https://other.test' }),
    event('192.0.2.1', { 'Sec-Fetch-Site': 'cross-site' }),
    event('192.0.2.1', { 'X-WJA-Action': '' }),
  ]) {
    const res = await countNewForm(request, {})
    assert.ok(res.status >= 400 && res.status < 500)
    assert.equal(res.body, null)
  }
})
