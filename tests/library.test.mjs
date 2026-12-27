import test from 'node:test'
import assert from 'node:assert/strict'
import { initial } from '../src/grammar.ts'
import { construct } from '../src/models.ts'
import { selectRole } from '../src/inspect.ts'
import { examples } from '../src/examples.ts'
import { catalog, groups } from '../src/catalog.ts'
import { scan } from '../scripts/scan.mjs'

test('Every generator entry has a working example and keeps its part index through deployment', () => {
  const scenes = new Map()
  for (const role of Object.keys(catalog)) {
    if (role in groups['Reference studies']) continue
    assert.ok(examples[role], role)
    const key = examples[role].join('/')
    if (!scenes.has(key)) scenes.set(key, [])
    scenes.get(key).push(role)
  }
  for (const [key, roles] of scenes) {
    const [form, seed] = key.split('/').map(Number)
    const study = { ...initial, form, seed }
    const closed = construct({ ...study, spread: 0 })
    const open = construct({ ...study, spread: 100, explode: 100 })
    assert.equal(closed.parts.length, open.parts.length, key)
    for (const name of roles) {
      const selected = selectRole(closed.parts, name)
      assert.ok(selected, name)
      assert.equal(open.parts[selected.index].role, name)
      assert.ok(open.parts[selected.index].count >= 3, name)
    }
    for (const p of open.parts) {
      assert.ok(
        p.size.every((n) => Number.isFinite(n) && n >= 0),
        key + ' ' + p.role,
      )
    }
  }
})
test('Each program varies the primary moving assembly, and every generator component is reachable', () => {
  const unseen = new Set(Object.keys(examples))
  for (let form = 1; form <= 6; form++) {
    const mechanisms = new Set()
    for (let seed = 1; seed <= 240; seed++) {
      const { notes, parts } = scan(seed, form)
      for (const name of parts.keys()) unseen.delete(name)
      mechanisms.add(notes[0])
      assert.ok(notes.length <= 5, form + '/' + seed)
    }
    assert.ok(mechanisms.size >= (form === 6 ? 4 : 10))
  }
  assert.deepEqual([...unseen], [])
})
