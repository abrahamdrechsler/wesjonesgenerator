import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { ClickTable } from '../worker/new-form.mjs'
import { stats, fingerprint } from '../worker/stats.mjs'

const url = 'https://abedrechsler.com/wesjonesgenerator/stats'
const demo = Math.floor(Date.now() / 1000) + '.' + 'ab'.repeat(32)
const get = (token, path = url) => new Request(path, { headers: { Cookie: '__Host-wja-stats=' + token } })
const owner = await fingerprint(demo)

test('unpaired, malformed, expired and copied public IDs never query the live data', async () => {
  const expired = Math.floor(Date.now() / 1000) - 181 * 86400 + '.' + 'cd'.repeat(32)
  for (const [value, id] of [
    ['', owner],
    [owner, owner],
    [demo, undefined],
    [expired, await fingerprint(expired)],
    [demo + '; __Host-wja-stats=' + demo, owner],
    [demo, 'unknown'],
  ]) {
    const res = await stats(get(value), { WJA_STATS_DEVICE: id })
    assert.equal(res.status, 403)
    assert.match(res.headers.get('Cache-Control'), /no-store/)
    assert.match(res.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/)
    const body = await res.text()
    assert.doesNotMatch(body, /Clicks by address|New form clicks/)
    assert.ok(!body.includes(demo))
  }
  const first = await stats(new Request(url), {})
  assert.match(first.headers.get('Set-Cookie'), /Path=\/; Secure; HttpOnly; SameSite=Lax/)
  assert.equal((await stats(get(demo, url + '/data'), {})).status, 404)
  assert.equal((await stats(get(demo, url.replace('abedrechsler.com', 'unknown.test')), {})).status, 404)
  assert.equal((await stats(new Request(url, { method: 'POST' }), {})).status, 405)
})

test('approved device sees accurate private totals, ranked codes, and bounded pages', async () => {
  const db = new DatabaseSync(':memory:')
  const table = new ClickTable({
    sql: {
      exec(sql, ...args) {
        const stmt = db.prepare(sql)
        if (stmt.columns().length === 0) return stmt.run(...args)
        return { one: () => stmt.get(...args), toArray: () => stmt.all(...args) }
      },
    },
    kv: { get: () => undefined, put: () => {} },
  })
  const env = {
    WJA_STATS_DEVICE: owner,
    WJA_CLICKS: {
      getByName(name) {
        assert.equal(name, 'new-form')
        return table
      },
    },
  }
  assert.match(await (await stats(get(demo), env)).text(), /No New form clicks/)
  const counts = [1, 2, 4, 5, 9, 10, 24, 25, 100, ...Array(12).fill(1)]
  counts.forEach((n, i) =>
    db
      .prepare('INSERT INTO new_form_clicks VALUES(?,?)')
      .run(i.toString(16).padStart(10, '0') + 'aa'.repeat(11), n),
  )
  const r = table.report(0, 20)
  assert.deepEqual(
    [r.ips, r.peak, r.total, r.repeat, r.few, r.some, r.many, r.most],
    [21, 100, 192, 8, 2, 2, 2, 2],
  )
  const resp = await stats(get(demo), env)
  assert.equal(resp.status, 200)
  assert.match(resp.headers.get('Cache-Control'), /private, no-store/)
  const body = await resp.text()
  assert.match(body, /192/)
  assert.doesNotMatch(body, /aaaaaaaaaaaaaaaaaaaa/i)
  assert.match(body, /Next/)
  assert.equal((body.match(/<tr>/g) || []).length, 21)
  const second = await (await stats(get(demo, url + '?page=2'), env)).text()
  assert.match(second, /Previous/)
  assert.equal((second.match(/<tr>/g) || []).length, 2)
  assert.match(await (await stats(get(demo, url + '?page=99999'), env)).text(), /Next/)
  db.close()
})
