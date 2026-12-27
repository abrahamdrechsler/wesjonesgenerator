import assert from 'node:assert/strict'
import test from 'node:test'
import { palettes, styles, first, shuffle, validateModel } from '../src/studies.ts'
import { construct } from '../src/models.ts'
import { estimate } from '../src/reference.ts'

function check(study) {
  const { face, notes } = construct(study)
  const { position, color } = face.geometry.attributes
  assert.ok(position.count > 0)
  assert.equal(position.count, color.count)
  assert.ok(position.array.every(Number.isFinite))
  assert.ok(color.array.every((n) => n >= 0 && Number.isFinite(n)))
  assert.ok(notes.length > 0 && notes.length <= 5)
  return position
}
test('Every style produces identical positions across both families for all programs', () => {
  for (let form = 0; form < programs.length; form++) {
    const s = { ...initial, form, seed: 51037, explode: 67 }
    const original = check(s).array
    for (const { id: style } of palettes) {
      const compare = check({ ...s, style }).array
      assert.ok(compare.length === original.length && compare.every((v, i) => v === original[i]))
    }
  }
})
test('Explosion displaces rigid parts and labels without removing any pieces', () => {
  for (let form = 0; form < programs.length; form++) {
    const s = { ...initial, form, seed: 51042 }
    const a = construct(s),
      b = construct({ ...s, explode: 100 })
    const base = a.face.geometry.attributes.position.array,
      apart = b.face.geometry.attributes.position.array
    assert.equal(base.length, apart.length)
    assert.ok(apart.every(Number.isFinite) && apart.some((x, i) => x !== base[i]))
    assert.deepEqual(
      a.notes.map((n) => n.name),
      b.notes.map((n) => n.name),
    )
    assert.notDeepEqual(a.notes, b.notes)
    assert.ok(b.group.children[2].geometry.attributes.position.count > 0)
  }
})
test('Local brief and image features affect dimensions and roof', () => {
  const m = estimate('Two-story glass building on pilotis with a pitched roof', [])
  assert.equal(m.blocks.filter((b) => b.kind === 'glazed').length, 2)
  assert.ok(m.blocks.some((b) => b.kind === 'legs'))
  assert.ok(m.blocks.some((b) => b.kind === 'gable'))
  const model = validateModel(m)
  check({ ...first, model })
  const photo = (aspect, roof) => ({ aspect, roof, bands: 3 })
  const narrow = estimate('', [photo(0.6, 17), photo(0.7, 18)])
  const wide = estimate('', [photo(1.9, 0)])
  assert.ok(narrow.blocks[0].w < wide.blocks[0].w)
  assert.notEqual(narrow.blocks.at(-1).kind, wide.blocks.at(-1).kind)
})
test('Reject empty, malformed and unbounded model data', () => {
  const m = estimate('factory', [])
  for (const input of [
    null,
    {},
    { ...m, blocks: [] },
    ...['kind', 'x', 'w', 'h', 'base', 'accent'].map((key) => ({
      ...m,
      blocks: [{ ...m.blocks[0], [key]: null }],
    })),
    { ...m, blocks: Array(41).fill(m.blocks[0]) },
  ])
    assert.throws(() => validateModel(input))
})

import { initial, layout, readStudy, studySearch, programs } from '../src/grammar.ts'

test('2,000 seeds give distinct connected footprints and varied branching', () => {
  const shapes = new Set(),
    branches = new Set(),
    seen = new Set()
  for (let seed = 1; seed <= 2000; seed++) {
    const study = layout(seed)
    assert.deepEqual(study, layout(seed))
    const { program, wings, links } = study
    seen.add(program)
    assert.equal(links.length, wings.length - 1)
    assert.ok(!wings[0].service)
    for (const [i, a] of wings.entries()) {
      if (!i) continue
      const link = links[i - 1]
      assert.equal(link.to, i)
      assert.ok(link.from >= 0 && link.from < i && link.end > link.start)
      for (const b of wings.slice(0, i)) {
        assert.ok(Math.abs(a.x - b.x) > (a.w + b.w) / 2 || Math.abs(a.y - b.y) > (a.d + b.d) / 2)
      }
    }
    shapes.add(JSON.stringify(wings.map(({ x, y, w, d, floors }) => [x, y, w, d, floors])))
    branches.add(JSON.stringify(links.map(({ from, axis }) => [from, axis])))
  }
  assert.equal(seen.size, programs.length - 1)
  assert.equal(shapes.size, 2000)
  assert.ok(branches.size > 100)
})
test('Generated parts move on deployment and retain their geometry across styles and projections', () => {
  for (let seed = 51037; seed < 51062; seed++) {
    const study = { ...initial, seed, spread: 0 }
    const points = check(study).array
    const moved = check({ ...study, spread: 100 }).array
    assert.ok(points.length !== moved.length || points.some((x, i) => x !== moved[i]), 'static seed ' + seed)
    const printed = check({ ...study, style: 7 + (seed % 4), view: seed % 6 }).array
    assert.ok(points.length === printed.length && points.every((x, i) => x === printed[i]))
  }
})
test('Seed links preserve settings and shuffle preserves the selected program, palette, deployment and view', () => {
  for (let form = 0; form < programs.length; form++) {
    const s = {
      ...initial,
      view: 4,
      style: form === 0 ? 0 : 15,
      explode: 89,
      seed: 999999999,
      spread: 0,
      form,
    }
    assert.deepEqual(readStudy(studySearch(s)), s)
    const next = shuffle(s)
    assert.notEqual(next.seed, s.seed)
    assert.deepEqual({ ...next, seed: s.seed }, s)
    const randomized = shuffle(s, true)
    assert.notEqual(randomized.seed, s.seed)
    assert.notEqual(randomized.style, s.style)
    assert.ok(styles[randomized.style])
    assert.deepEqual({ ...randomized, seed: s.seed, style: s.style }, s)
  }
  assert.equal(readStudy('?diagrams').style, 0)
  assert.deepEqual(readStudy('?seed=-1&ink=99&view=999&program=30&open=oops'), initial)
})

test('Retired ink IDs fall back without shifting saved styles or changing the model', () => {
  assert.equal(palettes.length, 15)
  assert.equal(new Set(palettes.map((p) => p.id)).size, palettes.length)
  assert.equal(styles[13], undefined)
  assert.deepEqual(readStudy('?seed=501&program=3&ink=13&view=1'), {
    ...initial,
    seed: 501,
    form: 3,
    view: 1,
  })
  for (const [id, name] of [
    [12, 'Golden Plate'],
    [14, 'Time Square'],
    [15, 'Dubois'],
  ]) {
    assert.equal(styles[readStudy('?ink=' + id).style].name, name)
  }
})
