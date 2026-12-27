import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Draft, home } from '../src/render.ts'
import { first, views } from '../src/studies.ts'
import { estimate } from '../src/reference.ts'

test('orbit leaves the frustum and pan fixed for generated and reference views', () => {
  // Capture the camera passed to the renderer without a browser or GPU.
  let camera
  const draft = Object.assign(Object.create(Draft.prototype), {
    scene: new Scene(),
    renderer: {
      domElement: { width: 3600, height: 2100 },
      render(_scene, cam) {
        camera = cam
      },
    },
  })
  const ctx = {
    setTransform() {},
    fillRect() {},
    drawImage() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rect() {},
    beginPath() {},
    clip() {},
    rotate() {},
    fillText() {},
  }
  const canvas = { clientWidth: 1200, clientHeight: 700, getContext: () => ctx }
  for (const model of [undefined, estimate('long assembly plant', [])]) {
    for (let view = 0; view < views.length; view++) {
      const study = { ...first, form: 6, style: 3, seed: 51042, view, model }
      const pose = { ...home(view), zoom: 1.35, x: 40, y: -18 }
      draft.draw(canvas, study, pose, false, true)
      const start = camera.projectionMatrix.clone(),
        position = camera.position.clone()
      for (const tilt of [0.09, 1.25]) {
        draft.draw(canvas, study, { ...pose, angle: pose.angle + Math.PI / 2, tilt }, false, true)
        assert.deepEqual(camera.projectionMatrix, start)
        assert.ok(camera.position.distanceTo(position) > 0.01)
      }
      if (!model) {
        const pivot = camera.position.clone()
        draft.draw(
          canvas,
          { ...study, spread: 100 },
          { ...pose, angle: pose.angle + Math.PI / 2, tilt: 1.25 },
          false,
          true,
        )
        assert.deepEqual(camera.projectionMatrix, start)
        assert.deepEqual(camera.position, pivot)
      }
      draft.draw(canvas, study, { ...pose, zoom: pose.zoom * 2 }, false, true)
      assert.ok(Math.abs(camera.projectionMatrix.elements[0] / start.elements[0] - 2) < 1e-8)
    }
  }
  draft.clear()
})

test('The landscape stays behind all footings and the cast shadow at phone and desktop sizes', async () => {
  const { Vector3 } = await import('three')
  let camera
  const draft = Object.assign(Object.create(Draft.prototype), {
    scene: new Scene(),
    renderer: {
      domElement: {},
      setSize() {},
      render(scene, cam) {
        camera = cam
        scene.updateMatrixWorld()
        camera.updateMatrixWorld()
      },
    },
  })
  let edge
  const ctx = new Proxy(
    {
      createLinearGradient() {
        return { addColorStop() {} }
      },
      // The final clip begins at the far edge of the plaza or landscape grid.
      rect(x, y, w, h) {
        edge = y
      },
    },
    {
      get(obj, key) {
        return obj[key] ?? (() => {})
      },
    },
  )
  for (const [clientWidth, clientHeight] of [
    [393, 396],
    [1440, 700],
  ]) {
    const canvas = { clientWidth, clientHeight, getContext: () => ctx }
    for (const [form, seed, style] of [
      [1, 527539298, 6],
      [5, 88, 6],
      [6, 171, 6],
      [2, 313816708, 12],
      [1, 527539298, 12],
    ]) {
      for (const view of [0, 1]) {
        const s = { ...first, form, seed, style, view, spread: 42 }
        const pose = home(view)
        for (const p of [
          pose,
          { ...pose, angle: -0.86, tilt: 0.046, zoom: 1.15 },
          { ...pose, angle: 1.65, tilt: 0.28, zoom: 1.45, x: 30, y: -18 },
        ]) {
          edge = undefined
          draft.draw(canvas, s, p, false, true)
          const v = new Vector3()
          const pos = draft.model.face.geometry.attributes.position
          let highest = Infinity
          for (let i = 0; i < pos.count; i++) {
            v.fromBufferAttribute(pos, i).applyMatrix4(draft.shadow.matrix).project(camera)
            highest = Math.min(highest, ((1 - v.y) * clientHeight) / 2)
            if (pos.getZ(i) <= 0.01) {
              v.fromBufferAttribute(pos, i).project(camera)
              highest = Math.min(highest, ((1 - v.y) * clientHeight) / 2)
            }
          }
          assert.equal(draft.shadow.visible, true)
          assert.ok(edge < highest, seed + ' view ' + view + ' edge ' + edge + ' vs ' + highest)
        }
      }
    }
  }
  draft.clear()
})

test('Both print resolutions keep the fitted camera after a phone orbit, pan, zoom and ongoing Deploy', () => {
  let camera
  const draft = Object.assign(Object.create(Draft.prototype), {
    scene: new Scene(),
    renderer: {
      domElement: {},
      setSize() {},
      render(scene, cam) {
        camera = cam
      },
    },
  })
  const ctx = new Proxy(
    {},
    {
      get(obj, key) {
        return obj[key] ?? (() => {})
      },
    },
  )
  const source = { clientWidth: 393, clientHeight: 363, getContext: () => ctx }
  const output = { clientWidth: 0, clientHeight: 0, getContext: () => ctx }
  for (const view of [0, 1, 3]) {
    const s = { ...first, form: 1, style: 3, seed: 208, view, spread: 25 }
    const pose = { ...home(view), angle: -0.91, tilt: 0.23, x: 20, y: -13, zoom: 1.42 }
    draft.draw(source, s, pose, false, true)
    const original = camera.projectionMatrix.clone()
    const position = camera.position.clone()
    const rotation = camera.quaternion.clone()
    const captures = [3, 2.5].map((ratio) => draft.capture(source, ratio))
    draft.draw(source, { ...s, seed: 51046 }, home(view), false, true)
    for (const print of captures) {
      draft.draw(output, { ...s, spread: 100 }, pose, false, print)
      assert.equal(output.width, Math.round(393 * print.ratio))
      assert.equal(output.height, Math.round(363 * print.ratio))
      assert.deepEqual(camera.position, position)
      assert.ok(camera.quaternion.equals(rotation))
      assert.ok(camera.projectionMatrix.elements.every((v, i) => v === original.elements[i]))
    }
  }
  draft.clear()
})
