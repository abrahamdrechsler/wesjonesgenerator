import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { initial, programs } from '../src/grammar.ts'
import { construct } from '../src/models.ts'
import { catalog } from '../src/catalog.ts'
import { Kit } from '../src/kit.ts'
import { estimate } from '../src/reference.ts'
import { pickPart, silhouette } from '../src/inspect.ts'

test('Every rendered triangle belongs to a named part across styles and moving assemblies', () => {
  const studies = programs.map((_, form) => ({ ...initial, form, seed: 51046 + form }))
  studies.push({ ...initial, model: estimate('A factory with two steel towers', []) })
  for (const study of studies) {
    function order(spread, explode, style) {
      const { face, parts } = construct({ ...study, spread, explode, style })
      let offset = 0
      for (const p of parts) {
        assert.equal(p.start, offset)
        assert.ok(p.count > 0 && p.count % 3 === 0)
        assert.ok(catalog[p.role] && p.assembly, p.role)
        assert.ok(
          p.size.every((n) => Number.isFinite(n) && n >= 0),
          p.role,
        )
        offset += p.count
      }
      assert.equal(offset, face.geometry.attributes.position.count)
      return parts.map((p) => [p.role, p.assembly, p.start, p.count])
    }
    assert.deepEqual(order(0, 0, 0), order(100, 100, 12))
  }
})
test('A pick respects section planes, tracks a moving surface and measures the whole part', () => {
  const model = (x = 0) => {
    const k = new Kit(0)
    k.box('Head panel', 0, 0, 3, 2, 4, 1)
    k.box('Sill panel', x, 0, 0, 2, 4, 1)
    return k.build()
  }
  const { face, parts } = model()
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 50)
  camera.position.z = 10
  camera.updateMatrixWorld()
  const plane = new T.Plane(new T.Vector3(0, 0, -1), 1)
  const first = pickPart(face, parts, camera, [], 0.55, 0.5)
  assert.equal(first.index, 0)
  assert.ok(first.number >= 10 && first.number <= 99)
  const second = pickPart(face, parts, camera, [plane], 0.55, 0.5, first)
  assert.equal(second.index, 1)
  assert.notEqual(first.number, second.number)
  assert.equal(pickPart(face, parts, camera, [plane], 0.55, 0.5, second).number, second.number)
  assert.equal(pickPart(face, parts, camera, [], 0.99, 0.99), undefined)
  const moved = model(2)
  const shape = silhouette(moved.face.geometry, moved.parts[second.index], second, [plane], ([x, y]) => ({
    x,
    y,
  }))
  assert.equal(shape.area, 28)
  assert.ok(Math.abs(shape.anchor.x - 2.5) < 1e-6)
  assert.equal(shape.bounds.min.x, 1)
  assert.equal(shape.bounds.max.x, 3)
})
