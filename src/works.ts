import {
  systems,
  substructure,
  wallSystem,
  roofAssembly,
  mechanism,
  serviceTower,
  ramp,
  gallery,
  factoryCell,
} from './assemblies.ts'
import { Quaternion, Vector3 } from 'three'
import { dice, factoryLine, layout, type Wing } from './grammar.ts'
import { Kit, type Finish, type Point } from './kit.ts'
import { darkPaper, type Study } from './studies.ts'

const signs = [-1, 1]
const X = new Vector3(1, 0, 0)
const along = (n: number, fn: (x: number, i: number) => void) => {
  for (let i = 0; i <= n; i++) fn(i / n, i)
}

// Geometry is resolved from the span graph, in each span's own coordinate system.
// Storeys are hollow. Wall panels, service cores and deck edges survive horizontal
// and vertical cuts and generate the plan and section from the same geometry.
export function buildWorks(k: Kit, s: Study) {
  const plan = layout(s.seed, s.form)
  const open = s.spread / 100
  const e = s.explode / 100
  const spacing = 1 + e * 0.56
  // Lifting an assembly always moves the original rigid parts and their leaders.
  // The dashed registration line spans the actual displacement in bay coordinates.
  function guide(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    if (e) k.guide([x, y, z], [x + dx, y + dy, z + dz])
  }
  const { program, wings } = plan
  const machine = program === 3,
    domestic = program <= 2
  const box = k.box.bind(k),
    line = k.line.bind(k),
    beam = k.beam.bind(k),
    tube = k.tube.bind(k)
  const note = k.note.bind(k)
  const truss = (length: number, y: number, b: number, h: number, c: Finish = 'paint') => {
    const cells = Math.max(2, Math.round(length / (1.15 * h)))
    for (const v of [b, b + h]) {
      box('Truss chord', 0, y, v, length + 0.16, 0.19, 0.16, c)
      box('Chord flange', 0, y, v - 0.09, length + 0.17, 0.24, 0.042, 'trim', false)
    }
    for (let i = 0; i < cells; i++) {
      const x = -length / 2 + (length * i) / cells
      beam(
        'Truss diagonal',
        [x, y, b + h * (i % 2)],
        [x + length / cells, y, b + h * ((i + 1) % 2)],
        0.11,
        c,
        0.135,
      )
      box('Truss vertical', x, y, b + h / 2, 0.054, 0.08, h, 'trim', false)
    }
  }
  const rail = (x: number, y: number, z: number, len: number) => {
    along(Math.ceil(len / 1.43), (t) =>
      box('Guardrail post', x + len * t, y, z + 0.48, 0.045, 0.045, 0.97, 'ink', false),
    )
    for (let a of [0.46, 0.95]) box('Guardrail', x + len / 2, y, z + a, len, 0.053, 0.05, 'trim', false)
  }
  function stair(x: number, y: number, b: number, h: number, run: number, width = 1.27) {
    const steps = Math.ceil(h / 0.176)
    for (let j = 0; j < steps; j++)
      box(
        'Stair tread',
        x + (run * (j + 0.5)) / steps,
        y,
        b + ((j + 1) * h) / steps,
        Math.abs(run) / steps + 0.02,
        width,
        0.065,
        'steel',
      )
    for (const a of signs) {
      const yy = y + width * 0.48 * a
      beam('Stair stringer', [x, yy, b], [x + run, yy, b + h - 0.12], 0.16, 'trim', 0.08)
      along(Math.ceil(Math.abs(run) / 1.27), (t) =>
        box('Handrail post', x + t * run, yy, b + t * h + 0.46, 0.043, 0.043, 0.94, 'ink', false),
      )
      for (const v of [0.48, 0.94])
        beam('Stair rail', [x, yy, b + v], [x + run, yy, b + v + h], 0.047, 'ink', 0.045, false)
    }
  }
  function porch(w: number, d: number, b: number) {
    const run = Math.min(b * 1.63, w - 0.46)
    box('Porch deck', 0, -d / 2 - 0.82, b - 0.06, w + 0.2, 1.78, 0.18, 'steel')
    box('Porch edge beam', 0, -d / 2 - 1.67, b - 0.13, w + 0.32, 0.11, 0.29, 'trim')
    rail(-w / 2, -d / 2 - 1.68, b, w)
    stair(w / 2 - 0.23 - run, -d / 2 - 2.4, 0, b, run)
    box('Stair landing', w / 2 + 0.55, -d / 2 - 1.91, b - 0.065, 1.6, 2.43, 0.19)
    rail(w / 2 - 0.23, -d / 2 - 3.1, b, 1.59)
    // A scale figure stands on the access landing.
    k.local(w / 2 + 0.53, -d / 2 - 2.04, b + 0.04, false, () => {
      const tint: Finish = darkPaper(s.style) ? 'light' : 'ink'
      for (const j of signs) {
        beam('Figure leg', [j * 0.13, j * 0.08, 0.01], [j * 0.077, 0, 0.84], 0.125, tint, 0.135, false)
        beam('Figure arm', [j * 0.166, 0, 1.37], [j * 0.225, -0.06, 0.86], 0.088, tint, 0.094, false)
      }
      tube('Figure torso', [0, 0, 0.8], [0, 0, 1.39], 0.186, tint, false)
      tube('Figure head', [0, 0, 1.39], [0, -0.02, 1.66], 0.113, tint, false)
      tube('Hard hat', [0, -0.027, 1.62], [0, -0.027, 1.721], 0.149, 'accent', false)
    })
    for (const x of [-w * 0.46, w * 0.46])
      beam('Porch brace', [x, -d / 2 + 0.24, b * 0.24], [x, -d / 2 - 1.54, b - 0.16], 0.12, 'trim')
  }
  function support(w: number, d: number, b: number, a: Wing) {
    const custom = substructure(k, systems(a, s.seed, 0).base, w, d, b)
    if (custom) return custom
    const count = Math.ceil(w / (a.frame === 1 ? 8 : 5))
    const wi = w * (a.frame === 1 ? 0.69 : 0.91)
    for (let j of signs) {
      const y = j * d * 0.416
      if (b > 1.9 && a.frame === 1) truss(w, y, b - 0.96, 0.81, 'steel')
      else box('Floor girder', 0, y, b - 0.19, w + 0.24, 0.21, 0.32, 'trim')
      along(count, (t, i) => {
        const x = (t - 0.5) * wi
        box('Pad footing', x, y, 0.12, 0.77, 0.82, 0.26, 'steel')
        if (a.frame === 2 && b > 1.7) {
          for (let dir of signs)
            beam('Raking strut', [x, y, 0.2], [x + ((dir * wi) / count) * 0.34, y, b - 0.16], 0.25, 'steel')
        } else if (a.frame === 3 && b > 2.3) {
          box('Support pier', x, y, b / 2, 0.75, 0.76, b, 'paint')
          box('Pier plate', x, y - 0.39, b * 0.57, 0.44, 0.032, 0.18, 'ink')
        } else {
          box('Column web', x, y, b * 0.5, 0.18, 0.24, b, 'steel')
          for (const dx of signs)
            box('Column flange', x + dx * 0.112, y, b * 0.5, 0.04, 0.31, b, 'trim', false)
          box('Base plate', x, y, 0.32, 0.39, 0.44, 0.14, 'ink')
          if (i < count && b > 1.6 && (i === 0 || j === 1))
            for (const v of signs)
              beam(
                'Cross brace',
                [x, y, b * 0.5 + v * (b * 0.5 - 0.26)],
                [x + wi / count, y, b * 0.5 - v * (b * 0.5 - 0.26)],
                0.058,
                'trim',
              )
        }
      })
    }
  }
  // Each facade is panelized against the actual bay dimensions. Long and short
  // faces can take different infill, with an exposed diagonal and a hinged shade.
  function wall(
    w: number,
    y: number,
    z: number,
    h: number,
    skin: number,
    side: number,
    paint: Finish,
    shade: boolean,
  ) {
    const n = Math.max(2, Math.round(w / (skin === 0 ? 1.15 : 2.18)))
    const band = skin === 1 || skin === 3
    const lower = band ? h * 0.52 : 0.17,
      upper = skin === 1 ? 0.36 : skin === 3 ? h * 0.16 : 0.21
    const gh = h - upper - lower
    if (skin > 4) wallSystem(k, skin, w, y, z, h, side, paint)
    else if (skin === 4) {
      const dx = Math.min(w * 0.19, h * 0.63)
      k.fold(
        'Folded wall panel',
        [
          [-w / 2, z],
          [w / 2 - dx, z],
          [w / 2, z + h * 0.7],
          [w / 2, z + h],
          [-w / 2, z + h],
        ],
        y - 0.078,
        y + 0.078,
        paint,
      )
      box('Slot window', -w * 0.18, y + 0.09 * side, z + h * 0.59, w * 0.47, 0.08, h * 0.15, 'ink')
      along(Math.round(w / 1.35), (t) =>
        line(
          [-w * 0.415 + w * 0.47 * t, y + 0.134 * side, z + h * 0.516],
          [-w * 0.415 + w * 0.47 * t, y + 0.134 * side, z + h * 0.665],
          'paint',
        ),
      )
      beam('Raking edge trim', [w / 2 - dx, y, z], [w / 2, y, z + h * 0.7], 0.125, 'trim')
    } else {
      box('Sill panel', 0, y, z + lower / 2, w, 0.14, lower, paint)
      box('Head panel', 0, y, z + h - upper / 2, w, 0.16, upper, paint)
      for (let bay = 0; bay < n; bay++)
        box(
          'Glazing pane',
          w * ((bay + 0.5) / n - 0.5),
          y - side * 0.04,
          z + lower + gh / 2,
          w / n,
          0.055,
          gh,
          'glass',
        )
      const yy = y + 0.105 * side
      along(n, (t, i) => {
        const x = w * (t - 0.5)
        box('Window mullion', x, yy, z + h / 2, 0.084, 0.135, h, 'trim', false)
        line([x, yy + 0.07 * side, z], [x, yy + 0.07 * side, z + h], 'light')
        if (i < n) {
          const xx = x + (w / n) * 0.5
          if (skin === 2 && i % 3 !== 1) {
            box('Infill panel', xx, yy, z + h / 2, w / n - 0.065, 0.12, h - 0.15, paint)
            along(12, (v) =>
              line(
                [x + (v * w) / n, yy + side * 0.061, z + 0.1],
                [x + (v * w) / n, yy + side * 0.061, z + h - 0.1],
                'gray',
              ),
            )
          } else {
            line([xx, y, z + lower], [xx, y, z + h - upper], 'steel')
            box('Window transom', xx, y, z + h - upper - gh * 0.21, w / n, 0.104, 0.048, 'ink', false)
          }
        }
      })
      if (band)
        along(Math.ceil(w / 0.119), (t) => {
          const x = w * (t - 0.5)
          line([x, y + 0.071 * side, z + 0.1], [x, y + 0.071 * side, z + lower], 'gray')
        })
      if (skin === 0 && w > 4.2)
        for (let j of signs)
          beam(
            'Façade brace',
            [j * (w * 0.5 - 0.07), yy, z + 0.09],
            [-j * (w * 0.5 - 0.07), yy, z + h - 0.09],
            0.057,
            'steel',
          )
    }
    if (shade) {
      const len = Math.min(h * 0.67, 2.52),
        angle = 0.11 + open * 1.58
      const yd = y + side * (skin === 5 ? 0.78 : 0.26),
        zd = z + h - 0.18
      const q = new Quaternion().setFromAxisAngle(X, side * angle)
      const at = (t: number): Point => [
        0,
        yd + side * len * Math.sin(angle) * t,
        zd - len * Math.cos(angle) * t,
      ]
      const [_, cy, cz] = at(0.5)
      const cnt = Math.ceil(w / 3.5)
      for (let i = 0; i < cnt; i++) {
        const xx = ((i + 0.5) / cnt - 0.5) * w
        box(
          'Hinged screen',
          xx,
          cy,
          cz,
          w / cnt - 0.066,
          0.105,
          len,
          paint === 'accent' ? 'steel' : 'accent',
          true,
          q,
        )
        for (let j of signs) {
          const x = xx + j * ((w / cnt) * 0.5 - 0.125),
            [, ty, tz] = at(0.72)
          beam('Screen actuator', [x, y, z + h - len], [x, ty, tz], 0.057, 'trim')
          box('Hinge bracket', x, yd, zd, 0.132, 0.25, 0.23, 'trim')
        }
      }
    }
  }
  function cap(a: Wing, w: number, d: number, z: number, c: Finish, idx = 0, clearance = false) {
    const r = dice(a.seed + 3)
    box('Roof deck', 0, 0, z, w + 0.28, d + 0.28, 0.18, 'light')
    const W = w + 0.6,
      D = d + 0.65
    const kind = systems(a, s.seed, idx).roof
    if (kind && !clearance) return roofAssembly(k, kind, w, d, z, a.storey, open)
    if (a.roof === 0 || a.roof === 4) {
      const count = a.roof === 4 ? 1 : Math.max(2, Math.ceil(w / 4.3))
      const rise = Math.min(a.storey * 0.71, (W / count) * r.range(0.19, 0.49))
      const step = W / count
      for (let i = 0; i < count; i++) {
        const x = i * step - W * 0.5
        k.fold(
          'Roof wedge',
          [
            [x, z + 0.11],
            [x + step, z + 0.11],
            [x + step, z + 0.11 + rise],
          ],
          -D / 2,
          D / 2,
          'steel',
        )
        k.fold(
          'Sloping roof panel',
          [
            [x - 0.12, z + 0.09],
            [x + step + 0.11, z + 0.09 + rise],
            [x + step + 0.11, z + 0.21 + rise],
            [x - 0.12, z + 0.21],
          ],
          -D / 2 - 0.15,
          D / 2 + 0.15,
          'paint',
        )
        box('Clerestory', x + step, D * 0, z + 0.15 + rise / 2, 0.06, D * 0.91, rise * 0.72, 'glass')
        along(7, (t) =>
          line(
            [x + step + 0.032, (t - 0.5) * D * 0.91, z + 0.18],
            [x + step + 0.032, (t - 0.5) * D * 0.91, z + rise],
            'paint',
          ),
        )
      }
    } else if (a.roof === 1) {
      for (let yy of signs) truss(W, yy * d * 0.43, z + 0.16, 1.17, 'trim')
      for (let yy of signs) box('Gantry rail', 0, yy * d * 0.43, z + 1.44, W + 1.39, 0.33, 0.19, 'accent')
      const x = (open - 0.5) * W * 0.68
      box('Travelling beam', x, 0, z + 1.68, 1, d + 0.38, 0.25, 'trim')
      box('Drive housing', x, 0, z + 2, 0.62, 0.84, 0.46, 'accent')
      for (let i = 0; i < 4; i++) {
        const l = (x + W * 0.5) / 4,
          xx = -W * 0.5 + i * l
        along(9, (t) => {
          if (t < 1)
            line(
              [xx + l * t, -d * 0.43 - 0.21, z + 1.46 - 0.44 * Math.sin(Math.PI * t)],
              [xx + l * (t + 1 / 9), -d * 0.43 - 0.21, z + 1.46 - 0.44 * Math.sin(Math.PI * (t + 1 / 9))],
            )
        })
      }
    } else {
      along(Math.ceil(W / 0.21), (t) =>
        line([W * (t - 0.5), -d / 2, z + 0.091], [W * (t - 0.5), d / 2, z + 0.091], 'gray'),
      )
      for (let j of signs) box('Roof edge trim', 0, j * d * 0.5, z + 0.16, w + 0.3, 0.11, 0.23, 'paint')
      if (a.roof === 2) {
        const len = w * 0.67,
          xx = -w * 0.08
        box('Roof monitor', xx, 0, z + 0.63, len, d * 0.56, 1.12, 'glass')
        box('Monitor cap', xx, 0, z + 1.24, len + 0.56, d * 0.63, 0.18, c)
        along(Math.ceil(len / 0.85), (t) =>
          box(
            'Monitor mullion',
            xx + (t - 0.5) * len,
            -d * 0.282,
            z + 0.65,
            0.067,
            0.08,
            1.15,
            'paint',
            false,
          ),
        )
      }
      if (a.roof === 5) {
        for (const j of signs)
          for (const m of signs)
            box('Canopy post', j * w * 0.41, m * d * 0.37, z + 0.68, 0.1, 0.1, 1.33, 'ink')
        const q = new Quaternion().setFromAxisAngle(X, 0.16)
        box('Canopy panel', 0, 0, z + 1.38, W + 0.9, D + 1.4, 0.12, c, true, q)
        for (const j of signs)
          box('Canopy beam', 0, j * d * 0.37, z + 1.26 + j * d * 0.059, w + 0.86, 0.19, 0.16, 'trim')
      }
    }
  }
  function plantRoom(a: Wing, w: number, d: number, b: number, top: number, idx: number) {
    const r = dice(a.seed),
      cnt = r.int(1, 3),
      rad = Math.min((w / cnt) * 0.46, d * 0.42)
    const low = b + 2.09
    support(w, d, low, a)
    box('Plant platform', 0, 0, low, w + 0.47, d + 0.52, 0.24, 'trim')
    for (let i = 0; i < cnt; i++) {
      const x = ((i + 0.5) / cnt - 0.5) * w,
        z = top * r.range(0.84, 1.15)
      const out = x * e * 0.52
      guide(x, 0, low, out, 0, e * 3)
      k.local(out, 0, e * 3, false, () => {
        tube('Process vessel', [x, 0, low], [x, 0, z], rad, i === 0 ? 'accent' : 'paint', true, 32)
        for (let hh of [low + 0.24, z - 0.22, (low + z) / 2])
          tube('Vessel collar', [x, 0, hh], [x, 0, hh + 0.11], rad + 0.064, 'trim')
        tube('Vessel shoulder', [x, 0, z], [x, 0, z + 0.25], rad * 0.84, 'steel')
        tube('Vessel neck', [x, 0, z + 0.22], [x, 0, z + 1.16], rad * 0.24, 'trim')
        tube('Vessel cap', [x, 0, z + 1.12], [x, 0, z + 1.23], rad * 0.41, 'paint')
        box('Gauge strip', x, -rad - 0.22, (z + low) / 2, 0.06, 0.06, z - low, 'trim')
        if (i === 0 && idx < 2) note('Process vessel', [x, -rad, z - 0.44])
      })
    }
    const y = -d / 2 - 0.18
    for (const j of signs) box('Ladder stile', j * 0.29, y, top / 2, 0.048, 0.07, top, 'trim')
    along(Math.ceil(top / 0.31), (t) => box('Ladder rung', 0, y, top * t, 0.57, 0.056, 0.035, 'ink', false))
    rail(-w / 2, y, low, w)
  }
  // A counterweighted cab, suspended from a pair of projecting beams.
  function shuttle(w: number, d: number, top: number, h: number, accent: Finish) {
    const reach = Math.min(3.8, d * 0.61)
    const width = w * 0.52,
      tip = -d / 2 - 0.37 - reach * open
    const base = top - h + 0.32
    for (const v of signs) {
      const x = v * width * 0.42
      const len = reach + 1.25 + d * 0.78
      box('Outrigger beam', x, -d / 2 - reach - 1.25 + len / 2, top + 0.29, 0.24, len, 0.26, 'trim')
      box('Outrigger flange', x, -d / 2 - reach - 1.25 + len / 2, top + 0.46, 0.32, len, 0.08, 'paint')
      beam('Front stay', [x, -d / 2, top + 1.72], [x, -d / 2 - reach - 1.18, top + 0.46], 0.047, 'ink')
      beam('Backstay', [x, -d / 2, top + 1.72], [x, d * 0.23, top + 0.46], 0.055, 'trim')
      box('Support mast', x, -d / 2, top + 0.94, 0.105, 0.13, 1.62, 'trim')
      box('Cab trolley', x, tip, top + 0.22, 0.4, 0.53, 0.6, 'accent')
      box('Cab hanger', x, tip, top - 0.51, 0.12, 0.14, 1.24, 'ink')
    }
    k.local(0, tip, base, true, () => {
      const half = width / 2,
        H = h - 0.47
      k.fold(
        'Travelling cab',
        [
          [-1.11, 0],
          [0.69, 0],
          [1.28, H * 0.65],
          [1.28, H],
          [-1.11, H],
        ],
        -half,
        half,
        accent,
      )
      box('Cab windshield', 1.29, 0, H * 0.8, 0.08, width * 0.93, H * 0.275, 'glass')
      along(Math.ceil(width / 1.32), (t) =>
        box('Cab mullion', 1.34, width * (t - 0.5) * 0.92, H * 0.8, 0.06, 0.065, H * 0.29, 'steel'),
      )
      box('Cab roof', 0.25, 0, H, 0.01 + 2.91, width + 0.18, 0.092, 'paint')
      for (let a of signs) {
        box('Cab side window', 0.04, a * half, H * 0.58, 1.03, 0.055, H * 0.48, 'glass')
        box('Cab vent', -0.42, a * half, H * 0.21, 0.69, 0.1, 0.27, 'trim')
      }
    })
    return [0, tip - 1, base + 0.65] as Point
  }
  function louvers(w: number, d: number, top: number, h: number) {
    const y = -d * 0.5 - 0.46
    const slats = Math.ceil(h / 0.41),
      th = h / slats
    for (let i = 0; i < slats; i++) {
      const z = top - th * (i + 0.5)
      const q = new Quaternion().setFromAxisAngle(X, open * 1.52)
      box('Louver blade', 0, y, z, w + 0.32, 0.074, th * 0.975, 'steel', true, q)
    }
    along(Math.ceil(w / 3.75), (t) => {
      const x = w * (t - 0.5)
      box('Louver upright', x, y + 0.085, top - h / 2, 0.115, 0.085, h + 0.35, 'ink')
      for (let hh of [top, top - h]) box('Louver bracket', x, y + 0.18, hh, 0.142, 0.64, 0.11, 'trim')
    })
  }
  function lineEquipment(w: number, d: number, b: number, h: number) {
    const len = w * 1.22,
      shift = Math.min(2, w * 0.12) * open
    box('Conveyor bed', 0, 0, b + 0.68, len, 1.84, 0.28, 'trim')
    for (let v of signs) {
      box('Conveyor rail', 0, v * 0.94, b + 0.76, len + 0.25, 0.12, 0.34, 'accent')
      along(Math.ceil(len / 2.8), (t) =>
        box('Conveyor leg', len * (t - 0.5), v * 0.78, b + 0.31, 0.104, 0.12, 0.62, 'trim'),
      )
    }
    along(Math.ceil(len / 0.36), (t) =>
      box('Conveyor roller', len * (t - 0.5), 0, b + 0.88, 0.22, 1.78, 0.11, 'steel'),
    )
    for (let v of signs) {
      const x = v * w * 0.29
      for (let j of signs) box('Press column', x, j * 1.22, b + h / 2, 0.29, 0.29, h, 'steel')
      box('Press housing', x, 0, b + h - 0.62, 1.56, 2.8, 1.03, 'accent')
      for (let j of signs) box('Guide rod', x + j * 0.37, 0, b + h * 0.52, 0.17, 0.19, h * 0.44, 'trim')
      box('Press platen', x, 0, b + 1.39 + open * 0.73, 1.57, 1.67, 0.23, 'paint')
      box('Workpiece', x + shift - 0.97, 0, b + 1.17, 1.06, 0.78, 0.48, 'steel')
    }
  }
  // The production path sets the footprint. The crane, carriage and operator's
  // bridge each span the actual conveyor width, with an optional second line.
  function factory(a: Wing) {
    const r = dice(a.seed),
      { w, d, lift: b, storey: h } = a
    const cell = factoryLine(s.seed).type
    const { entrance } = systems(a, s.seed, 0)
    const double = d >= 8.4
    const H = h + b,
      span = Math.ceil(w / r.range(4.7, 7.3))
    const cellWidth = cell === 'drum' ? Math.min(w, 1.55 * d) : w
    const fb = support(cellWidth, d, b, a)
    const lift = e * h * 0.36,
      travel = e * h * 0.6
    for (const j of signs)
      for (const v of signs) guide((j * cellWidth) / 2, v * (d / 2 - 0.18), b, 0, 0, lift)
    k.local(0, 0, lift, false, () => {
      box('Factory floor', 0, 0, b, cellWidth, d, 0.25, 'steel')
      if (cell !== 'press') {
        k.local(0, 0, b + 0.13, false, () => factoryCell(k, cell, w, d, h, open, e))
        return
      }
      for (const j of signs) {
        const y = j * (d / 2 - 0.18)
        along(span, (t) => {
          const x = w * (t - 0.5)
          box('Gantry column', x, y, b + h / 2, 0.24, 0.26, h, 'trim')
          for (const u of signs) box('Gantry flange', x + u * 0.143, y, b + h / 2, 0.06, 0.38, h, 'paint')
          box('Gantry pedestal', x, y, b + 0.24, 0.54, 0.62, 0.43, 'steel')
          if (t > 0) beam('Knee brace', [x, y, H - 1.43], [x - 1.21, y, H], 0.14, 'steel')
        })
        truss(w + 0.84, y, H, 0.88, j === 1 ? 'steel' : 'accent')
        box('Runway rail', 0, y, H + 0.94, w + 1.51, 0.31, 0.15, 'trim')
        rail(-w / 2, y, b + 0.14, w)
      }
      for (const y of double ? [-d * 0.225, d * 0.225] : [0]) {
        const offset = (double ? Math.sign(y) : 1) * e * d * 0.43
        for (const j of signs) guide(j * w * 0.43, y, b + 0.14, 0, offset, e * 0.83)
        k.local(0, y + offset, b + 0.14 + e * 0.83, false, () => lineEquipment(w * 0.95, 3.7, 0, h * 0.74))
      }
      const x = (open - 0.5) * (w - 3.8)
      const cabY = -d * 0.5 - 0.98
      for (const j of signs)
        for (const v of signs) guide(x + j * 1.2, v * (d / 2 - 0.18), H + 1, 0, 0, travel)
      k.local(0, 0, travel, false, () => {
        for (const j of signs) {
          box('Crane girder', x + j * 1.2, -0.73, H + 1.36, 0.28, d + 3.22, 0.61, 'accent')
          for (const u of signs)
            box('Crane end truck', x + j * 1.2, u * (d / 2 - 0.18), H + 1.15, 0.87, 0.44, 0.32, 'steel')
          box('Cab suspension rod', x + j * 1.2, cabY, H + 0.12, 0.17, 0.23, 2.12, 'trim')
        }
        box('Hoist platform', x, 0, H + 1.76, 3.16, 1.66, 0.3, 'trim')
        tube('Hoist drum', [x - 0.88, 0, H + 2.24], [x + 0.88, 0, H + 2.24], 0.41, 'accent', true, 12)
        const hook = H - 0.38 - 1.31 * open
        for (const j of signs)
          beam('Hoist cable', [x + j * 0.69, 0, H + 1.95], [x + j * 0.48, 0, hook], 0.045, 'ink')
        box('Lifting block', x, 0, hook, 1.47, 0.38, 0.28, 'accent')
        guide(x, cabY, H - 1.1, 0, -e * 3, 0)
        k.local(x, cabY - e * 3, H - 2.31, false, () => {
          k.fold(
            'Operator cab',
            [
              [-1.17, 0],
              [0.81, 0],
              [1.26, 0.81],
              [1.26, 2.21],
              [-1.17, 2.21],
            ],
            -0.91,
            0.91,
            'paint',
          )
          box('Cab windshield', 0, -0.92, 1.38, 2.28, 0.056, 1.29, 'glass')
          for (let j of signs) box('Cab side window', j * 1.23, 0, 1.53, 0.068, 1.67, 1.16, 'glass')
          box('Cab roof', 0, -0.09, 2.25, 2.87, 2.27, 0.14, 'accent')
          for (let i = 0; i < 4; i++)
            box('Cab mullion', -1.07 + i * 0.71, -0.96, 1.4, 0.05, 0.065, 1.39, 'steel')
        })
        note('Bridge crane', [x, 0, H + 2.41])
        note('Operator cab', [x, cabY - e * 3 - 0.94, H - 1.17])
      })
      const canopy = r.int(1, span - 1)
      const roofWidth = (canopy * w) / span
      const hood = a.roof === 1 ? 0 : a.roof
      for (const j of signs)
        for (const v of signs)
          guide((w - roofWidth) / 2 + j * roofWidth * 0.49, v * (d / 2 - 0.18), H + 1, 0, 0, travel * 1.69)
      k.local((w - roofWidth) / 2, 0, H + 2.98 + travel * 1.69, false, () => {
        cap({ ...a, roof: hood }, roofWidth, d + 0.28, 0, 'paint')
        for (const j of signs)
          for (const u of signs)
            box('Roof stanchion', j * roofWidth * 0.49, u * (d / 2 - 0.18), -1, 0.19, 0.19, 2.12, 'steel')
      })
      if (!double) {
        // A pair of articulated pick arms swings in the plane of each station.
        for (const j of signs) {
          const X = w * 0.123 * j,
            y = d * 0.33
          tube('Robot pedestal', [X, y, b], [X, y, b + 1.06], 0.54, 'trim')
          const base: Point = [X, y, b + 1.17],
            axis = 0.52 + open * 0.74
          const wrist: Point = [X, y + 1.62 * Math.cos(axis), base[2] + 1.62 * Math.sin(axis)]
          const tool: Point = [X, wrist[1] - 2.05, wrist[2] + 0.38 - open * 0.67]
          beam('Robot upper arm', base, wrist, 0.48, 'accent', 0.47)
          beam('Robot forearm', wrist, tool, 0.38, 'accent', 0.32)
          for (const [x, y, z] of [base, wrist, tool]) {
            tube('Pivot housing', [x - 0.34, y, z], [x + 0.34, y, z], 0.34, 'steel')
            tube('Pivot pin', [x - 0.37, y, z], [x + 0.37, y, z], 0.21, 'trim')
          }
          for (const u of signs)
            box('Gripper jaw', X + u * 0.21, tool[1], tool[2] - 0.32, 0.073, 0.32, 0.7, 'ink')
        }
      }
      const dy = (double ? -1 : 1) * e * d * 0.43

      note('Roller bed', [-w * 0.54, (double ? -d * 0.225 : 0) + dy, b + 0.97 + e * 0.83], -1)
      note('Hydraulic press', [w * 0.276, (double ? -d * 0.225 : 0) + dy, b + h * 0.74 + e * 0.83], -1)
    })
    if (cell === 'press' || !entrance) porch(cellWidth, d, b)
    else {
      const entry = ramp(k, cellWidth, d, b)
      note(entry.name, entry.point, -1)
      if (fb) note(fb.name, fb.point, -1)
    }
  }
  function build(a: Wing, idx: number) {
    k.assembly =
      program === 6 ? 'Factory line' : (a.service ? 'Plant' : 'Wing') + ' ' + String(idx + 1).padStart(2, '0')
    if (program === 6) return factory(a)
    const r = dice(a.seed)
    const { lift: b, storey: h, floors, across } = a
    const w = across ? a.d : a.w,
      d = across ? a.w : a.d,
      top = b + h * floors
    const accent: Finish = idx === 0 || r.yes(0.33) ? 'accent' : 'paint'
    if (a.service) return plantRoom(a, w, d, b, top, idx)
    const dx = r.pick([0, 0, 1, -1]) * Math.min(2.65, w * 0.21)
    const motion = r.int(0, 4),
      layout = r.int(0, 3)
    const shift = (i: number) =>
      layout === 0
        ? (dx * i) / Math.max(1, floors - 1)
        : layout === 1
          ? dx * (Math.floor(i / 2) % 2)
          : dx * (i % 2)
    const width = (i: number) =>
      w * (layout === 0 && floors > 2 ? 1 - (0.38 * i) / floors : layout === 2 && i === 0 ? 0.78 : 1)
    const bare = (i: number) =>
      floors > 1 && ((i === 0 && machine) || (layout === 3 && i === floors - 2 && floors > 2))
    const choices = systems(a, s.seed, idx)
    const device = choices.device
    const slide = !device && motion === 1 && w > 5
    const deck = !device && (motion === 2 || motion === 4)
    const closed = !device && motion === 3
    const hinge = !device && !slide && !deck && !closed
    const foundation = support(w, d, b, a)
    const side = choices.side ?? r.pick([0, 1, 2, 4])
    const lift = h * e * 0.55,
      gap = h * e * (floors > 5 ? 0.4 : 0.67)
    const peel = Math.min(2.35, d * 0.42) * e
    const up = (i: number) => lift + gap * i
    const wing = k.assembly
    for (let i = 0; i < floors; i++) {
      k.assembly = wing + ' · L' + String(i + 1).padStart(2, '0')
      const x = shift(i),
        z = b + i * h + up(i)
      for (const j of signs)
        for (const v of signs) {
          const delta = i === 0 ? lift : gap
          guide(x + j * width(i) * 0.5, v * d * 0.5, z - delta, 0, 0, delta)
        }
      k.local(x, 0, z, false, () => {
        const w = width(i)
        box('Floor plate', 0, 0, 0, w + 0.29, d + 0.32, 0.2, 'light')
        if (bare(i)) {
          for (const j of signs) {
            const yy = j * d * 0.48
            truss(w, yy, h - 0.72, 0.6, 'trim')
            along(Math.ceil(w / 6), (t) =>
              box('Frame column', w * (t - 0.5), yy, h / 2, 0.21, 0.23, h, 'steel'),
            )
            if (!machine) rail(-w * 0.5, yy, 0.12, w)
          }
          if (machine) lineEquipment(w, d, 0, h)
          else box('Service core', w * 0.23, 0, h * 0.5, w * 0.2, d * 0.73, h, 'accent')
          return
        }
        const shade = hinge && (i === floors - 1 || i % 3 === 1)
        for (let v of signs) {
          if (i === 0 || i === floors - 1)
            for (const j of signs) {
              guide(j * w * 0.46, (v * d) / 2, 0.17, 0, v * peel, 0)
              guide((v * w) / 2, j * d * 0.46, 0.17, v * peel, 0, 0)
            }
          wall(
            w,
            v * (d / 2 + peel),
            0,
            h,
            choices.skin,
            v,
            v === 1 ? 'paint' : idx === 0 && i === 0 && a.skin === 4 ? 'accent' : 'paint',
            v === -1 && shade,
          )
          k.local(-v * (w / 2 + peel), 0, 0, true, () =>
            wall(d, 0, 0, h, side, v, side === 4 ? accent : 'paint', false),
          )
          box('Edge beam', 0, v * d * 0.5, h - 0.09, w + 0.31, 0.24, 0.18, 'trim')
          for (let j of signs) box('Corner post', (j * w) / 2, (v * d) / 2, h / 2, 0.185, 0.185, h, 'steel')
        }
        // Internal rail and equipment island remain visible in plan and sections.
        const coreW = Math.min(w * 0.24, 2.53)
        box('Service core', w * 0.21, 0.12 * d, h * 0.5, coreW, d * 0.37, h, 'steel')
        box('Access panel', w * 0.21, -0.068 * d, h * 0.37, coreW * 0.46, 0.06, h * 0.72, 'trim')
        if (w > 6) {
          box('Equipment cabinet', -w * 0.2, 0, 0.46, w * 0.24, 0.85, 0.79, 'paint')
          box('Worktop', -w * 0.2, 0, 0.9, w * 0.25, 1.01, 0.09, 'trim')
          along(Math.ceil(w / 3), (t) =>
            box('Ceiling beam', w * (t - 0.5), 0, h - 0.21, 0.135, d, 0.29, 'trim'),
          )
        }
        if (w > 6 && d > 3.5) {
          const partition = w * 0.055
          box('Partition', partition, d * 0.245, h * 0.47, 0.095, d * 0.49, h * 0.94, 'paint')
          box('Partition', partition, -d * 0.38, h * 0.47, 0.095, d * 0.22, h * 0.94, 'paint')
          box('Partition', -w * 0.26, d * 0.21, h * 0.47, w * 0.46, 0.09, h * 0.94, 'paint')
          along(Math.max(1, Math.round(w / 6)), (t) => {
            const x = w * (0.13 + t * 0.24)
            box('Workstation base', x, -d * 0.28, 0.47, 1.02, 0.57, 0.77, 'steel')
            box('Work surface', x, -d * 0.28, 0.88, 1.12, 0.61, 0.074, 'light')
            box('Seat', x, -d * 0.28 + 0.55, 0.36, 0.44, 0.43, 0.54, 'paint')
          })
        }
        if (i > 0 && a.frame === 0 && !closed && !(device && i === floors - 1)) {
          box('Balcony deck', 0, -d / 2 - 0.51, 0, w + 0.39, 1.18, 0.14, 'paint')
          rail(-w / 2, -d / 2 - 1.06, 0.04, w)
        }
      })
    }
    k.assembly = wing
    const tx = shift(floors - 1),
      tw = width(floors - 1)
    let feature: Point = [tx, -d / 2 - 0.26 - Math.sin(0.11 + open * 1.58) * 0.67, top - 0.36]
    const roofLift = up(floors - 1) + h * e * 1.12
    for (const j of signs)
      for (const v of signs) guide(tx + (j * tw) / 2, (v * d) / 2, top + up(floors - 1), 0, 0, h * e * 1.12)
    let roof: ReturnType<typeof roofAssembly> | undefined
    k.local(tx, 0, roofLift, false, () => {
      roof = cap(a, tw, d, top, accent, idx, slide || (motion === 4 && !device))
    })
    let deviceName = ''
    const dy = !device && motion === 4 ? peel : -peel
    const dz = up(floors - 1)
    k.local(tx, dy, dz, false, () => {
      if (device) {
        const item = mechanism(k, device, tw, d, top, h, open, choices.skin)
        deviceName = item.name
        feature = item.point
        feature[0] += tx
      } else if (slide) {
        feature = shuttle(tw, d, top, h, accent)
        feature[0] += tx
      } else if (closed) {
        louvers(tw, d, top, h)
        feature = [tx, -d / 2 - 0.46, top - h / 2]
      } else if (deck) {
        const len = 1.1 + open * Math.min(d, 3.3)
        const z = top - h + 0.04
        if (motion === 2) {
          box('Sliding deck', 0, -d / 2 - len * 0.5, z, tw, len, 0.17, 'accent')
          rail(-tw / 2, -d / 2 - len, z, tw)
          for (let j of signs) {
            box('Deck runner', j * tw * 0.47, -d / 2 - len * 0.5, z - 0.14, 0.14, len + 0.24, 0.25, 'trim')
            beam('Deck stay', [j * tw * 0.47, -d / 2, top], [j * tw * 0.47, -d / 2 - len, z], 0.064, 'trim')
          }
          feature = [tx, -d / 2 - len, z]
        } else {
          const angle = 0.23 + open * 1.07
          const size = Math.min(2.8, d * 0.8)
          const endY = d / 2 + Math.sin(angle) * size,
            endZ = top + Math.cos(angle) * size
          box(
            'Folding reflector',
            0,
            (d * 0.5 + endY) / 2,
            (endZ + top) / 2,
            tw + 0.56,
            0.14,
            size,
            'accent',
            true,
            new Quaternion().setFromAxisAngle(X, -angle),
          )
          for (let j of signs)
            beam('Reflector stay', [j * tw * 0.45, 0, top], [j * tw * 0.45, endY, endZ], 0.073, 'trim')
          feature = [tx, endY, endZ]
        }
      }
    })
    feature[1] += dy
    feature[2] += dz
    if (idx === 0) {
      note(
        deviceName ||
          (slide
            ? 'Travelling cab'
            : closed
              ? 'Louver bank'
              : motion === 2
                ? 'Sliding deck'
                : motion === 4
                  ? 'Folding reflector'
                  : 'Hinged screen'),
        feature,
      )
      if (foundation) note(foundation.name, foundation.point, -1)
      else
        note(
          a.frame === 2 && b > 1.7 ? 'V pier' : a.frame === 3 && b > 2.3 ? 'Support pier' : 'Primary frame',
          [-w * 0.45, -d * 0.416, b - 0.17],
          -1,
        )
      if (roof) note(roof.name, [tx + roof.point[0], roof.point[1], roof.point[2] + roofLift])
      if (choices.entrance && b < 2.6 && w > b * 2.6) {
        const entry = ramp(k, w, d, b)
        note(entry.name, entry.point, -1)
      } else {
        porch(w, d, b)
        note('Access stair', [w / 2 - 0.49, -d / 2 - 2.4, b - 0.12], -1)
      }
    }
    if ((idx === 0 || a.frame === 3) && !slide) {
      const x = -w / 2 - 0.35 - peel * 2,
        hh = top + r.range(0.9, 2.72)
      const radius = Math.min(d * 0.094, 0.53)
      const sideClear = plan.links.every((link) => {
        if (link.from !== idx && link.to !== idx) return true
        const along = link.axis === (a.across ? 'y' : 'x')
        return !along || link.start >= (a.across ? a.y : a.x)
      })
      if (choices.service && sideClear) {
        const tower = serviceTower(k, choices.service, w, d, b, h, floors, peel)
        if (idx === 0 && k.notes.length < 4) note(tower.name, tower.point)
      } else if (machine || a.frame === 3) {
        for (let i = 0; i < (machine ? 2 : 1); i++) {
          const y = d * 0.22 - i * radius * 2.6,
            H = hh + i * 0.88
          tube('Service stack', [x, y, b], [x, y, H], radius, 'steel', true, 8)
          for (let h1 of [b + 0.33, top, H - 0.36])
            tube('Stack collar', [x, y, h1], [x, y, h1 + 0.14], radius + 0.058, 'trim')
          tube('Stack terminal', [x, y, H], [x, y, H + 0.03], radius * 0.87, 'ink', false)
          k.duct(
            'Return duct',
            [
              [x, y, b + 1.33],
              [x - 1.18, y, b + 1.33],
              [x - 1.18, y, top + 0.48],
              [x + 0.94, y, top + 0.48],
              [x + 0.94, y, top],
            ],
            radius * 0.48,
          )
        }
      } else {
        // A folded, opaque service cheek against the open framed rooms.
        const w1 = Math.min(d * 0.75, 3.4)
        k.local(x, 0, b, true, () => {
          k.fold(
            'Service enclosure',
            [
              [-w1 * 0.39, 0],
              [w1 * 0.5, 0],
              [w1 * 0.5, top - b + 0.55],
              [-w1 * 0.58, top - b + 0.55],
              [-w1 * 0.58, h * 0.58],
            ],
            -0.33,
            0.41,
            accent,
          )
          for (let i = 0; i < floors; i++)
            for (let j = 0; j < 6; j++)
              box('Vent blade', 0, 0.45, h * (i + 0.68) + j * 0.084, w1 * 0.59, 0.06, 0.035, 'ink', false)
        })
      }
    }
    if ((machine || !domestic) && a.frame === 1) {
      truss(w + 0.36, -d / 2 - 0.28, b + 0.15, h - 0.26, 'steel')
      truss(w + 0.36, d / 2 + 0.28, b + 0.15, h - 0.26, 'steel')
    }
  }
  wings.forEach((a, i) => k.local(a.x * spacing, a.y * spacing, 0, a.across, () => build(a, i)))
  plan.links.forEach(({ axis, at, start, end, z, type, from, to }, i) => {
    k.assembly = 'Bridge ' + String(i + 1).padStart(2, '0')
    const mid = (start + end) * 0.5
    k.local((axis === 'x' ? mid : at) * spacing, (axis === 'y' ? mid : at) * spacing, 0, axis === 'y', () => {
      const len = end - start + 0.37
      box('Bridge deck', 0, 0, z, len, 1.75, 0.19, 'steel')
      const style = dice(s.seed ^ ((i + 1) * 793)).pick(['bow', 'tube', null, null] as const)
      let bridge: ReturnType<typeof gallery> | undefined
      if (style && len > 2.3) {
        bridge = gallery(k, style, len, z)
      } else {
        if (type === 1 && len > 1.6) box('Glazed link', 0, 0, z + 1.18, len, 1.51, 2.19, 'glass')
        for (let j of signs) {
          if (type === 0 || len < 1.6) rail(-len / 2, j * 0.84, z, len)
          else truss(len, j * 0.84, z + 0.15, 2.24, type === 1 ? 'paint' : 'accent')
        }
        if (type > 0 && len > 1.6) box('Bridge roof', 0, 0, z + 2.49, len, 1.91, 0.18, 'paint')
      }
      // Transfer masts connect mismatched floors rather than ending a bridge in air.
      for (const id of [from, to]) {
        const a = wings[id],
          sign = (axis === 'x' ? a.x : a.y) < mid ? -1 : 1
        if (Math.abs(a.lift - z) > 0.5)
          box('Transfer mast', sign * (len / 2 - 0.15), 0, z / 2, 0.56, 1.67, z, 'steel')
      }
      if (i === 0 && k.notes.length < 5)
        note(bridge?.name ?? 'Transfer bridge', bridge?.point ?? [0, 0, z], -1)
    })
  })
}
