import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { Draft, home } from '../src/render.ts'
import { initial } from '../src/grammar.ts'
import { sheetLayout } from '../src/sheet.ts'

// Record the actual canvas calls, including the outer transform and clip.
// Only the WebGL scene itself is stubbed. Text and leaders use the real renderer.
function trace(w, h, ratio) {
  const pins = [],
    text = [],
    leaders = []
  let state = { scale: 1, top: 0, left: 0 }
  const stack = []
  const ctx = {
    setTransform() {},
    save() {
      stack.push({ ...state })
    },
    restore() {
      state = stack.pop()
    },
    scale(x) {
      state.scale *= x
    },
    translate(x, y) {
      state.left += state.scale * x
      state.top += state.scale * y
    },
    rect(x, y, width, height) {
      state.rect = [state.top + y * state.scale, state.top + (y + height) * state.scale]
    },
    clip() {
      state.clip = state.rect
    },
    drawImage() {
      assert.ok(state.clip, 'the scene is clipped to the drawing area')
    },
    lineTo() {
      assert.equal(pins.length, 0, 'leaders must render before numbers')
      leaders.push(state.clip)
    },
    fillText(value, x, y) {
      const center = state.top + y * state.scale
      if (/^\d+$/.test(value))
        pins.push({ x: state.left + x * state.scale, y: center, r: (w < 730 ? 12 : 15) * state.scale })
      else text.push({ value, y: center, height: parseFloat(this.font.match(/[\d.]+(?=px)/)[0]) * 1.3 })
    },
  }
  const context = new Proxy(ctx, {
    get(obj, key) {
      return obj[key] ?? (() => {})
    },
  })
  return {
    pins,
    text,
    leaders,
    canvas: {
      clientWidth: w,
      clientHeight: h,
      width: Math.round(w * ratio),
      height: Math.round(h * ratio),
      getContext: () => context,
    },
  }
}

test('Ridge lookout title, key and both footer labels stay clear of every callout and leader', () => {
  const draft = Object.assign(Object.create(Draft.prototype), {
    scene: new Scene(),
    renderer: { domElement: {}, setSize() {}, render() {} },
  })
  const s = { ...initial, seed: 430098724, form: 1, style: 1, explode: 100 }
  for (const [w, h] of [
    [1000, 710],
    [393, 363],
    [320, 280],
    [730, 212],
    [1440, 705],
  ]) {
    const { top, bottom } = sheetLayout(w, h, true)
    for (const pose of [
      { ...home(0), angle: 1.21, tilt: 0.32, zoom: 1.52 },
      { ...home(0), zoom: 4, x: -w * 0.6, y: h * 0.7 },
      { ...home(0), zoom: 3, x: w * 0.3, y: -h * 0.55 },
    ]) {
      for (const ratio of [3, Math.min(2.5, 1024 / Math.max(w, h))]) {
        const { pins, text, leaders, canvas } = trace(w, h, ratio)
        if (!draft.model) draft.draw(trace(w, h, ratio).canvas, s, pose, true, true)
        draft.draw(canvas, s, pose, true, draft.capture(canvas, ratio))
        assert.equal(pins.length, 5)
        assert.equal(text.length, 8)
        assert.equal(text[0].value, 'Ridge lookout')
        assert.match(text.at(-2).value, /AXONOMETRIC.*VERMILION/)
        assert.match(text.at(-1).value, /430098724/)
        for (const item of text.slice(0, -2)) assert.ok(item.y + item.height / 2 < top, item.value)
        for (const item of text.slice(-2)) assert.ok(item.y - item.height / 2 > bottom, item.value)
        for (const [i, pin] of pins.entries()) {
          assert.ok(pin.y - pin.r > top && pin.y + pin.r < bottom)
          for (const other of pins.slice(i + 1)) {
            assert.ok(Math.hypot(other.x - pin.x, other.y - pin.y) > pin.r + other.r)
          }
        }
        assert.equal(leaders.length, 5)
        for (const line of leaders) {
          assert.ok(line && line[0] >= top - 1e-6 && line[1] <= bottom + 1e-6)
        }
      }
    }
  }
  draft.clear()
})
