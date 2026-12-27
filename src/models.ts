import { buildWorks } from './works.ts'
import { Quaternion, Vector3 } from 'three'
import { Kit, type Finish, type Point } from './kit.ts'
import { clamp, type Study, type Model } from './studies.ts'

const n = (count: number, fn: (i: number, t: number) => void) => {
  count = Math.max(2, Math.round(count))
  for (let i = 0; i < count; i++) fn(i, i / (count - 1))
}
const signs = [-1, 1]
export function construct(s: Study) {
  const k = new Kit(s.style)
  const box = k.box.bind(k),
    line = k.line.bind(k),
    tube = k.tube.bind(k),
    beam = k.beam.bind(k),
    note = k.note.bind(k)
  const e = s.explode / 100
  function skin(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: Finish = 'paint',
    pitch = 0.105,
  ) {
    box('Ribbed enclosure', x, y, z, w, d, h, c)
    for (const j of signs) {
      n(w / pitch, (_, t) =>
        line(
          [x + w * (t - 0.5), y + (j * d) / 2, z - h / 2],
          [x + w * (t - 0.5), y + (j * d) / 2, z + h / 2],
          c === 'accent' ? 'trim' : 'gray',
        ),
      )
      n(d / pitch, (_, t) =>
        line(
          [x + (j * w) / 2, y + d * (t - 0.5), z - h / 2],
          [x + (j * w) / 2, y + d * (t - 0.5), z + h / 2],
          c === 'accent' ? 'trim' : 'gray',
        ),
      )
    }
  }
  function glass(x: number, y: number, z: number, w: number, d: number, h: number, c: Finish = 'glass') {
    box('Glazed volume', x, y, z, w, d, h, c)
    for (let j of signs) {
      const yy = y + (j * d) / 2,
        xx = x + (j * w) / 2
      for (const a of [0.26, 0.41]) box('Window transom', x, yy, z + h * a, w, 0.07, 0.045, 'ink', false)
      n(w / 0.68 + 1, (_, t) => {
        const px = x + w * (t - 0.5)
        box('Window mullion', px, yy, z, 0.065, 0.12, h, 'paint')
        line([px + 0.074, yy, z - h * 0.49], [px + 0.074, yy, z + h * 0.49], 'light')
      })
      n(d / 0.68 + 1, (_, t) => box('Window mullion', xx, y + d * (t - 0.5), z, 0.12, 0.064, h, 'steel'))
      box('Window transom', xx, y, z + h * 0.26, 0.07, d, 0.04, 'ink', false)
    }
  }
  function legs(
    x: number,
    y: number,
    base: number,
    w: number,
    d: number,
    h: number,
    count = 3,
    brace = true,
  ) {
    for (let j of signs) {
      const yy = y + (j * d) / 2
      box('Floor girder', x, yy, base + h - 0.14, w + 0.35, 0.19, 0.28, 'trim')
      box('Girder flange', x, yy, base + h - 0.29, w + 0.38, 0.25, 0.05, 'steel')
      n(count, (i, t) => {
        const xx = x + w * (t - 0.5)
        box('Pad footing', xx, yy, base + 0.1, 0.53, 0.51, 0.21, 'steel')
        box('Base plate', xx, yy, base + 0.25, 0.35, 0.32, 0.09, 'trim')
        box('Frame column', xx, yy, base + h / 2, 0.19, 0.23, h, 'steel')
        box('Column stiffener', xx, yy - 0.123, base + h / 2, 0.094, 0.02, h - 0.52, 'trim', false)
        if (brace && i < count - 1) {
          const l = w / (Math.round(count) - 1)
          for (let a of signs)
            beam(
              'Cross brace',
              [xx, yy, base + h / 2 + a * (h / 2 - 0.3)],
              [xx + l, yy, base + h / 2 - a * (h / 2 - 0.3)],
              0.055,
              'trim',
            )
        }
      })
    }
  }
  function truss(x: number, y: number, b: number, w: number, d: number, h: number, c: Finish = 'paint') {
    for (let j of signs) {
      const yy = y + (j * d) / 2
      for (let z of [b, b + h]) box('Truss chord', x, yy, z, w + 0.14, 0.14, 0.14, c)
      const m = Math.ceil(w / 1.05)
      for (let i = 0; i < m; i++)
        beam(
          'Truss diagonal',
          [x - w / 2 + (i * w) / m, yy, b + (i % 2) * h],
          [x - w / 2 + ((i + 1) * w) / m, yy, b + ((i + 1) % 2) * h],
          0.095,
          c,
        )
      n(m + 1, (_, t) => box('Cross member', x + w * (t - 0.5), y, b + h, 0.075, d, 0.08, 'steel'))
    }
  }
  function vent(x: number, y: number, z: number, w: number, d: number, h: number, c: Finish = 'paint') {
    box('Vent housing', x, y, z, w, d, h, c)
    box('Vent grille', x, y - d / 2 - 0.01, z, w * 0.82, 0.02, h * 0.74, 'ink')
    n(h / 0.084, (_, t) =>
      box('Vent blade', x, y - d / 2 - 0.03, z + (t - 0.5) * h * 0.68, w * 0.8, 0.055, 0.024, c, false),
    )
    box('Vent cap', x, y, z + h / 2, w + 0.085, d + 0.085, 0.059, 'steel')
  }
  function custom(m: Model) {
    const max = Math.max(...m.blocks.map((a) => a.base + a.h))
    m.blocks.forEach(({ x, y, base, w, d, h, kind, accent, label }, i) => {
      k.assembly = label
      const c = accent ? 'accent' : 'paint',
        b = base + base * e * 0.57,
        z = b + h / 2
      if (kind === 'glazed') {
        glass(x, y, z, w, d, h, accent ? 'accent' : 'glass')
        box('Roof deck', x, y, b + h - 0.06, w + 0.08, d + 0.08, 0.12)
      } else if (kind === 'ribbed') skin(x, y, z, w, d, h, c)
      else if (kind === 'core') {
        skin(x, y, z, w, d, h, c, 0.18)
        vent(x, y - d / 2, b + 0.77 * h, w * 0.75, 0.16, h * 0.24)
      } else if (kind === 'truss') truss(x, y, b, w, d, h, c)
      else if (kind === 'deck') box('Floor plate', x, y, z, w, d, h, c)
      else if (kind === 'drum')
        tube('Cylindrical shell', [x, y, b], [x, y, b + h], Math.min(w, d) / 2, c, true, 54)
      else if (kind === 'legs') legs(x, y, b, w, d, h, clamp(Math.round(w / 2), 2, 9), false)
      else if (kind === 'stair') {
        const steps = clamp(Math.ceil(h / 0.17), 2, 36)
        for (let j = 1; j <= steps; j++)
          box(
            'Stair tread',
            x,
            y - d / 2 + (d * (j - 0.5)) / steps,
            b + (h * (j - 0.5)) / steps,
            w,
            d / steps,
            h / steps,
            c,
          )
      } else if (kind === 'gable') {
        for (let j of signs)
          box(
            'Sloping roof panel',
            x,
            y + j * d * 0.25,
            z,
            w,
            Math.hypot(d * 0.5, h),
            0.12,
            c,
            true,
            new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -j * Math.atan2(h, d * 0.5)),
          )
        for (const j of signs) {
          const xx = x + j * w * 0.48
          n(d / 0.12, (_, t) => {
            const peak = b + h * (1 - Math.abs(t - 0.5) * 2)
            line([xx, y + (t - 0.5) * d, b], [xx, y + (t - 0.5) * d, peak], 'gray')
          })
          beam('Rafter', [xx, y - d * 0.5, b], [xx, y, b + h], 0.11)
          beam('Rafter', [xx, y + d * 0.5, b], [xx, y, b + h], 0.11)
          box('Tie beam', xx, y, b, 0.12, d, 0.12)
          const slope = Math.atan2(h, d * 0.5)
          const edgeY = 0.061 * j * Math.sin(slope),
            edgeZ = 0.061 * Math.cos(slope)
          n(w / 0.48, (_, t) =>
            line(
              [x + w * (t - 0.5), y + edgeY, b + h + edgeZ],
              [x + w * (t - 0.5), y + edgeY + (j * d) / 2, b + edgeZ],
              'trim',
            ),
          )
        }
        box('Ridge cap', x, y, b + h, w + 0.03, 0.13, 0.14, c)
      } else box('Enclosed volume', x, y, z, w, d, h, c)
      if (e > 0) k.guide([x - w / 2, y - d / 2, base], [x - w / 2, y - d / 2, b])
      if (k.notes.length < 5 && !k.notes.some((a) => a.name === label)) {
        const offset = kind === 'legs' ? -0.5 : kind === 'deck' ? 0.29 : kind === 'glazed' ? -0.23 : 0
        note(label, [x + w * offset, kind === 'gable' ? y - d * 0.25 : y - d / 2, z], z > max * 0.51 ? 1 : -1)
      }
    })
  }
  if (s.model) custom(s.model)
  else buildWorks(k, s)
  return k.build()
}
