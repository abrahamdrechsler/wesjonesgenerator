// Each assembly is built in its host bay's coordinates. Motion only changes
// transforms, never the number or order of its selectable solids.
import { Quaternion, Vector3 } from 'three'
import type { Kit, Point, Finish } from './kit.ts'
import type { Role } from './catalog.ts'
import { dice, type factoryLine, type Wing } from './grammar.ts'

const sides = [-1, 1]
const aroundZ = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), angle)
const aroundX = (angle: number) => new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), angle)
const tau = Math.PI * 2
const sample = (n: number, fn: (t: number, i: number) => void) => {
  for (let i = 0; i <= n; i++) fn(i / n, i)
}
type Anchor = { name: string; point: Point }
function anchor(name: string, ...point: Point): Anchor {
  return { name, point }
}

// Pick independently of the plan stream. Keep a common cladding rhythm across
// most wings, and give the primary bay first choice of the larger mechanisms.
export function systems(a: Wing, seed: number, index: number) {
  const r = dice(a.seed ^ 0x41ba25)
  const primary = index === 0
  const foundation = r.pick(['fork', 'blade', 'jack', 'scissors'] as const)
  const roof = r.pick(['vault', 'butterfly', 'suspension', 'accordion', 'vents'] as const)
  const device = r.pick(['bifold', 'fins', 'pantograph', 'lift', 'shutters'] as const)
  const cladding = dice((r.yes(0.72) ? seed : a.seed) ^ 0x22447).int(0, 7)
  return {
    base: r.yes(0.54) ? foundation : undefined,
    roof: r.yes(primary ? 0.6 : 0.38) ? roof : undefined,
    device: r.yes(primary ? 0.58 : 0.4) ? device : undefined,
    skin: cladding > 4 ? cladding : a.skin,
    side: r.yes(0.38) ? r.int(5, 7) : undefined,
    service: r.yes(0.48) ? r.pick(['coil', 'stair'] as const) : undefined,
    entrance: r.yes(0.38),
  }
}
type Systems = ReturnType<typeof systems>

export function substructure(
  k: Kit,
  type: Systems['base'],
  w: number,
  d: number,
  b: number,
): Anchor | undefined {
  if (!type) return
  const bays = Math.max(1, Math.ceil(w / 5.8)),
    pitch = (w * 0.91) / bays,
    y = d * 0.408
  // Shallow foundations become continuous skids instead of compressed trusses.
  if (b < 1.28) {
    for (const j of sides) {
      const half = w * 0.49
      k.fold(
        'Skid runner',
        [
          [-half, 0.02],
          [half, 0.02],
          [half + 0.18, b - 0.1],
          [-half - 0.18, b - 0.1],
        ],
        j * y - 0.13,
        j * y + 0.13,
        'trim',
      )
      sample(bays * 2, (t) =>
        k.box('Bearing shoe', (t - 0.5) * w * 0.92, j * y, b - 0.11, 0.44, 0.46, 0.16, 'accent'),
      )
    }
    return anchor('Skid foundation', 0, -y - 0.13, b * 0.4)
  }
  for (const j of sides) {
    const yy = j * y
    k.box('Floor girder', 0, yy, b - 0.19, w + 0.17, 0.25, 0.31, 'trim')
    if (type === 'scissors') {
      k.box('Sole rail', 0, yy, 0.15, w, 0.34, 0.27, 'steel')
      for (let i = 0; i < bays; i++) {
        const x = (i - (bays - 1) / 2) * pitch
        for (const v of sides) {
          k.beam(
            'Scissor arm',
            [x - v * pitch * 0.47, yy + v * 0.09, 0.23],
            [x + v * pitch * 0.47, yy + v * 0.09, b - 0.26],
            0.16,
            'paint',
            0.19,
          )
          k.box('Slide block', x + v * pitch * 0.47, yy, b - 0.31, 0.4, 0.45, 0.22, 'steel')
        }
        k.tube('Scissor pin', [x, yy - 0.27, b / 2 - 0.015], [x, yy + 0.27, b / 2 - 0.015], 0.17, 'accent')
      }
      continue
    }
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * pitch
      const arm = pitch * 0.35
      k.box('Pad footing', x, yy, 0.12, Math.min(1.45, pitch * 0.6), 0.83, 0.24, 'steel')
      if (type === 'fork') {
        k.box('Fork stem', x, yy, b * 0.31, 0.36, 0.41, b * 0.53, 'paint')
        for (const v of sides)
          k.beam('Fork branch', [x, yy, b * 0.46], [x + v * arm, yy, b - 0.25], 0.23, 'paint', 0.31)
        k.tube('Fork knuckle', [x, yy - 0.24, b * 0.49], [x, yy + 0.24, b * 0.49], 0.23, 'accent')
      } else if (type === 'blade') {
        k.fold(
          'Tapered blade',
          [
            [x - 0.43, 0.19],
            [x + 0.43, 0.19],
            [x + arm, b - 0.24],
            [x - arm, b - 0.24],
          ],
          yy - 0.16,
          yy + 0.16,
          'paint',
        )
        k.box('Bearing strip', x, yy, b - 0.33, arm * 1.98, 0.43, 0.12, 'accent')
        for (const v of sides)
          k.beam(
            'Blade stiffener',
            [x + v * 0.34, yy + j * 0.17, 0.25],
            [x + v * arm * 0.92, yy + j * 0.17, b - 0.28],
            0.086,
            'trim',
          )
      } else {
        k.tube('Jack barrel', [x, yy, 0.2], [x, yy, b * 0.61], 0.29, 'accent', true, 8)
        k.tube('Jack piston', [x, yy, b * 0.58], [x, yy, b - 0.19], 0.185, 'steel')
        k.tube('Gland ring', [x, yy, b * 0.6], [x, yy, b * 0.6 + 0.13], 0.35, 'trim')
        k.box('Jack saddle', x, yy, b - 0.32, arm * 1.34, 0.52, 0.19, 'paint')
      }
    }
  }
  const x = (1 - bays) * pitch * 0.5
  return anchor(
    { fork: 'Forked pier', blade: 'Blade pier', jack: 'Hydraulic jack', scissors: 'Scissor frame' }[type],
    x,
    -y,
    b * 0.5,
  )
}

// A profiled strip spans two data points without treating an inclined panel as a flat box.
function strip(
  k: Kit,
  role: Role,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  width: number,
  t: number,
  finish: Finish,
) {
  k.beam(role, [x0, y, z0], [x1, y, z1], t, finish, width)
}
export function roofAssembly(
  k: Kit,
  kind: NonNullable<Systems['roof']>,
  w: number,
  d: number,
  z: number,
  h: number,
  open: number,
): Anchor {
  const W = w + 0.5,
    D = d + 0.5,
    base = z + 0.14
  if (kind === 'vault') {
    const bays = Math.max(1, Math.round(W / 8.5)),
      span = W / bays,
      rise = Math.min(h * 0.74, span * 0.29)
    for (let i = 0; i < bays; i++) {
      const mid = (i + 0.5) * span - W * 0.5
      const x = (t: number) => mid + span * (t - 0.5),
        height = (t: number) => base + rise * 4 * t * (1 - t)
      for (let j = 0; j < 10; j++) {
        const a = j / 10,
          b = (j + 1) / 10
        strip(
          k,
          j === 4 || j === 5 ? 'Crown skylight' : 'Vault sheet',
          x(a),
          height(a),
          x(b),
          height(b),
          0,
          D,
          0.115,
          j === 4 || j === 5 ? 'glass' : 'paint',
        )
        for (const side of sides)
          strip(k, 'Arch rib', x(a), height(a), x(b), height(b), side * D * 0.5, 0.14, 0.18, 'trim')
      }
      for (const side of sides) {
        const y = side * (D / 2 - 0.13)
        sample(3, (t) => {
          const u = 0.17 + t * 0.66
          k.box('Lunette mullion', x(u), y, (height(u) + base) / 2, 0.073, 0.09, height(u) - base, 'accent')
        })
        k.box('Vault tie', mid, y, base, span, 0.14, 0.15, 'trim')
      }
    }
    return anchor('Barrel vault', -W / 2 + span / 2, -D / 2, base + rise)
  }
  if (kind === 'butterfly') {
    const rise = Math.min(h * 0.68, W * 0.19)
    k.box('Valley gutter', 0, 0, base + 0.09, 0.38, D + 0.6, 0.26, 'trim')
    for (const v of sides) {
      strip(
        k,
        'Butterfly wing',
        0,
        base + 0.21,
        v * (W * 0.5 + 0.38),
        base + rise,
        0,
        D + 0.3,
        0.14,
        v < 0 ? 'accent' : 'paint',
      )
      for (const j of sides) {
        const y = j * (D * 0.5 - 0.2)
        k.beam('Roof prop', [v * W * 0.2, y, base], [v * W * 0.44, y, base + rise * 0.79], 0.12, 'trim')
        strip(
          k,
          'Wing fascia',
          0,
          base + 0.17,
          v * (W * 0.5 + 0.38),
          base + rise,
          y + j * 0.33,
          0.09,
          0.25,
          'steel',
        )
      }
    }
    return anchor('Butterfly roof', -0.4 * W, -D / 2, base + rise * 0.84)
  }
  if (kind === 'suspension') {
    const rise = Math.min(3.8, h * 0.95, W * 0.42)
    const height = (t: number) => base + rise * (0.11 + 0.47 * (2 * t - 1) ** 2)
    for (let i = 0; i < 12; i++)
      strip(
        k,
        'Suspended panel',
        W * (i / 12 - 0.5),
        height(i / 12),
        W * ((i + 1) / 12 - 0.5),
        height((i + 1) / 12),
        0,
        D,
        0.1,
        'paint',
      )
    for (const j of sides)
      for (const v of sides) {
        const y = j * D * 0.46
        const mast: Point = [v * W * 0.42, y, base + rise]
        k.beam('Roof pylon', [v * W * 0.36, y, base], mast, 0.16, 'accent')
        for (const t of [0, 0.1667, 0.25, 0.3333, 0.5]) {
          k.beam('Fan stay', mast, [v * W * (0.5 - t), y, height(t)], 0.036, 'trim')
        }
      }
    return anchor('Cable canopy', -0.42 * W, -0.46 * D, base + rise)
  }
  if (kind === 'accordion') {
    const pairs = Math.max(2, Math.ceil(W / 3.7)),
      leaf = W / (pairs * 2),
      pitch = leaf * (0.22 + 0.76 * open)
    const rise = Math.sqrt(leaf ** 2 - pitch ** 2)
    for (const j of sides)
      k.box('Folding roof track', 0, j * (D * 0.5 - 0.1), base + 0.07, W, 0.16, 0.14, 'trim')
    for (let i = 0; i < pairs * 2; i++) {
      const x = -W * 0.5 + pitch * i,
        Z = base + 0.22
      strip(
        k,
        'Folding roof leaf',
        x,
        Z + rise * (i % 2),
        x + pitch,
        Z + rise * (1 - (i % 2)),
        0,
        D,
        0.09,
        i % 2 ? 'paint' : 'accent',
      )
      k.box('Roof hinge', x, 0, Z + rise * (i % 2), 0.09, D + 0.17, 0.095, 'trim')
    }
    const x = -W * 0.5 + pitch * pairs * 2
    k.box('Draw bar', x, 0, base + 0.19, 0.15, D + 0.28, 0.25, 'trim')
    return anchor('Folding roof', x, -D / 2, base + 0.19)
  }
  const n = Math.min(5, Math.max(2, Math.floor(W / 3.2))),
    r = Math.min((W / n) * 0.32, D * 0.23, 0.97)
  for (let i = 0; i < n; i++) {
    const x = W * ((i + 0.5) / n - 0.5),
      y = ((i % 2) - 0.5) * D * 0.31,
      Z = base + r * (1.55 + 0.62 * (i % 2))
    k.tube('Vent throat', [x, y, base - 0.1], [x, y, Z], r * 0.79, 'steel', true, 12)
    k.tube('Cowl rim', [x, y, Z - 0.1], [x, y, Z + 0.05], r, 'trim')
    const angle = open * Math.PI + i * 0.48
    const q = aroundZ(angle)
    k.box('Wind scoop', x, y, Z + r * 0.53, r * 2, r * 1.65, r, 'accent', true, q)
    k.box(
      'Scoop intake',
      x + Math.sin(angle) * r * 0.84,
      y - Math.cos(angle) * r * 0.84,
      Z + r * 0.54,
      r * 1.76,
      0.045,
      r * 0.74,
      'ink',
      true,
      q,
    )
  }
  return anchor('Rotating cowls', W * (0.5 / n - 0.5), -D * 0.155, base + 2 * r)
}

// Different bay sections change the depth, rhythm and perforation of an elevation.
export function wallSystem(
  k: Kit,
  skin: number,
  w: number,
  y: number,
  z: number,
  h: number,
  side: number,
  paint: Finish,
) {
  const n = Math.max(2, Math.ceil(w / (skin === 5 ? 2.9 : 1.87))),
    span = w / n
  k.box('Spandrel rail', 0, y, z + 0.15, w, 0.19, 0.28, 'trim')
  k.box('Spandrel rail', 0, y, z + h - 0.14, w, 0.19, 0.24, 'trim')
  for (let i = 0; i < n; i++) {
    const x = span * (i + 0.5) - w / 2
    const mid = z + h / 2
    if (skin === 5) {
      const tip = y + side * Math.min(span * 0.28, 0.57)
      for (const v of sides) {
        const a: Point = [x + (v * span) / 2, y, mid],
          b: Point = [x, tip, mid]
        const angle = Math.atan2(tip - y, (-v * span) / 2)
        k.box(
          'Prismatic window',
          (a[0] + x) * 0.5,
          (tip + y) * 0.5,
          mid,
          Math.hypot(span / 2, tip - y),
          0.077,
          h - 0.38,
          v === 1 ? 'glass' : 'steel',
          true,
          aroundZ(angle),
        )
        for (const j of sides)
          k.beam(
            'Bay flashing',
            [a[0], a[1], mid + j * (h / 2 - 0.19)],
            [x, tip, mid + j * (h / 2 - 0.19)],
            0.16,
            'paint',
          )
      }
      k.box('Nose mullion', x, tip, mid, 0.093, 0.12, h - 0.29, 'accent')
    } else if (skin === 6) {
      k.box('Porthole panel', x, y, mid, span - 0.025, 0.18, h - 0.37, paint)
      const r = Math.min(span * 0.384, h * 0.26),
        Z = mid + h * 0.055
      k.tube('Window bezel', [x, y + side * 0.08, Z], [x, y + side * 0.22, Z], r, 'trim')
      k.tube('Round light', [x, y + side * 0.212, Z], [x, y + side * 0.24, Z], r * 0.83, 'glass')
      k.box('Kick strip', x, y + side * 0.123, z + 0.42, span * 0.74, 0.06, 0.095, 'accent')
    } else {
      const filled = i % 3 !== 1
      k.box(
        filled ? 'Insulated cassette' : 'Glazing pane',
        x,
        y,
        mid,
        span - 0.03,
        0.13,
        h - 0.38,
        filled ? paint : 'glass',
      )
      if (filled)
        for (const v of sides)
          k.beam(
            'Pressed diagonal',
            [x - v * span * 0.39, y + side * 0.091, z + 0.38],
            [x + v * span * 0.39, y + side * 0.091, z + h - 0.38],
            0.065,
            'steel',
          )
      k.box('Clamping batten', x - span / 2 + 0.04, y + side * 0.104, mid, 0.086, 0.15, h - 0.31, 'trim')
    }
  }
}

export function mechanism(
  k: Kit,
  type: NonNullable<Systems['device']>,
  w: number,
  d: number,
  top: number,
  h: number,
  open: number,
  skin: number,
): Anchor {
  const y = -d * 0.5 - (skin === 5 ? 0.74 : 0.42),
    Z = top - 0.18
  const count = Math.max(2, Math.ceil(w / 3.4)),
    bay = w / count
  const link = (x: number, z: number) =>
    k.box('Mounting cleat', x, (y - d * 0.5) * 0.5, z, 0.15, -y - d * 0.5 + 0.19, 0.17, 'trim')
  for (const v of sides) link(v * w * 0.45, Z)
  k.box('Drive rail', 0, y, Z, w + 0.21, 0.16, 0.19, 'trim')
  if (type === 'bifold') {
    const leaf = (h - 0.62) * 0.5,
      angle = 0.06 + open * 1.34
    const reach = leaf * Math.sin(angle),
      drop = leaf * Math.cos(angle)
    for (let i = 0; i < count; i++) {
      const x = bay * (i + 0.5) - w * 0.5
      for (let j = 0; j < 2; j++) {
        k.box(
          'Bifold leaf',
          x,
          y - reach / 2,
          Z - (j + 0.5) * drop,
          bay - 0.04,
          0.092,
          leaf,
          j ? 'paint' : 'accent',
          true,
          aroundX(j ? angle : -angle),
        )
      }
      k.tube(
        'Folding knuckle',
        [x - bay * 0.49, y - reach, Z - drop],
        [x + bay * 0.49, y - reach, Z - drop],
        0.089,
        'trim',
        false,
      )
      k.box('Door guide', x - bay * 0.5, y, Z - h * 0.46, 0.079, 0.13, h * 0.92, 'steel')
    }
    k.box('Bottom seal', 0, y, Z - 2 * drop, w, 0.16, 0.11, 'trim')
    return anchor('Bifold doors', 0, y - reach, Z - drop)
  }
  if (type === 'fins') {
    const n = Math.ceil(w / 0.95),
      pitch = w / n,
      angle = 0.05 + open * 1.44,
      yy = y - pitch / 2
    for (let j of sides) {
      for (const v of sides)
        k.box(
          'Fin carrier',
          v * w * 0.45,
          (yy - d * 0.5) * 0.5,
          Z + (j - 1) * (h - 0.5) * 0.5,
          0.12,
          -yy - d * 0.5 + 0.1,
          0.12,
          'trim',
        )
      k.box('Pivot rail', 0, yy, Z + (j - 1) * (h - 0.5) * 0.5, w + 0.18, 0.13, 0.16, 'trim')
    }
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * pitch - w / 2
      k.box(
        'Pivot fin',
        x,
        yy,
        Z - h * 0.5 + 0.25,
        pitch * 0.94,
        0.084,
        h - 0.61,
        i % 4 === 0 ? 'accent' : 'paint',
        true,
        aroundZ(angle),
      )
      k.box(
        'Fin edge',
        x - pitch * 0.45 * Math.cos(angle),
        yy - pitch * 0.45 * Math.sin(angle),
        Z - h * 0.5 + 0.25,
        0.057,
        0.1,
        h - 0.58,
        'trim',
        false,
        aroundZ(angle),
      )
    }
    return anchor('Pivot fins', pitch * (0.5 + Math.floor(n / 2)) - w / 2, yy, Z - h * 0.5)
  }
  if (type === 'pantograph') {
    const len = Math.min(1.04, h * 0.31),
      pitch = len * (0.28 + 0.68 * open),
      drop = Math.sqrt(len ** 2 - pitch ** 2)
    const steps = 3
    for (const j of sides) {
      const x = j * w * 0.46
      for (let i = 0; i < steps; i++) {
        for (let v = 0; v < 2; v++) {
          const xx = x + j * v * 0.062
          k.beam(
            'Pantograph link',
            [xx, y - i * pitch, Z - v * drop],
            [xx, y - (i + 1) * pitch, Z - (1 - v) * drop],
            0.083,
            'trim',
          )
        }
        const yy = y - (i + 0.5) * pitch
        k.tube(
          'Awning pivot',
          [x - 0.14, yy, Z - drop / 2],
          [x + 0.14, yy, Z - drop / 2],
          0.109,
          'accent',
          false,
        )
      }
      k.box('Awning guide', x, y, Z - len * 0.5, 0.15, 0.14, len, 'trim')
    }
    for (let i = 0; i < steps; i++) {
      k.box('Shade roller', 0, y - i * pitch, Z, w, 0.14, 0.15, 'steel')
      k.box('Awning fabric', 0, y - (i + 0.5) * pitch, Z + 0.07, w, pitch, 0.043, i % 2 ? 'light' : 'accent')
    }
    k.box('Awning valance', 0, y - steps * pitch, Z - 0.09, w + 0.08, 0.11, 0.32, 'accent')
    return anchor('Pantograph awning', -w * 0.46, y - 2.5 * pitch, Z - drop * 0.5)
  }
  if (type === 'lift') {
    const width = Math.min(3.5, w * 0.67),
      rise = (h - 1.58) * open,
      base = top - h + 0.27 + rise
    for (const j of sides) {
      const x = j * width * 0.5
      link(x, Z)
      link(x, top - h + 0.25)
      k.box('Hoist guide', x, y, top - h / 2, 0.16, 0.2, h, 'trim')
      k.tube('Head sheave', [x - 0.11, y, Z], [x + 0.11, y, Z], 0.23, 'accent')
      k.beam('Lift rope', [x, y - 0.205, Z], [x, y - 0.205, base + 0.17], 0.04, 'ink')
      k.box('Guide carriage', x, y - 0.18, base + 0.33, 0.24, 0.28, 0.8, 'steel')
      k.beam('Cage tie', [x, y - 0.18, base + 0.65], [x, y - 1.46, base], 0.1, 'trim')
      k.box('Cage post', x, y - 1.49, base + 0.52, 0.084, 0.084, 1.07, 'trim')
    }
    k.box('Lift tray', 0, y - 0.85, base, width + 0.23, 1.58, 0.18, 'accent')
    k.box('Cage apron', 0, y - 1.55, base + 0.36, width, 0.085, 0.56, 'paint')
    k.box('Cage rail', 0, y - 1.49, base + 1.04, width, 0.09, 0.09, 'trim')
    return anchor('Goods lift', 0, y - 1.56, base + 0.34)
  }
  // A pair of rigid leaves folds sideways in each bay. Both ends stay on the track.
  const angle = 0.04 + open * 1.4,
    reach = bay * 0.49 * Math.sin(angle),
    dx = bay * 0.49 * Math.cos(angle)
  for (let i = 0; i < count; i++) {
    const start = bay * i - w / 2
    for (const v of sides) {
      const x = start + (1 + 0.5 * v) * dx,
        yy = y - reach / 2
      const q = aroundZ(v * angle)
      k.box(
        'Shutter leaf',
        x,
        yy,
        Z - h * 0.43,
        (bay * 0.98) / 2,
        0.085,
        h * 0.82,
        i % 2 ? 'steel' : 'accent',
        true,
        q,
      )
      for (let j = 0; j < 3; j++)
        k.box(
          'Shutter slot',
          x + 0.054 * v * Math.sin(angle),
          yy - 0.054 * Math.cos(angle),
          Z - h * (0.23 + j * 0.078),
          bay * 0.33,
          0.022,
          0.057,
          'ink',
          false,
          q,
        )
    }
    k.box('Shutter hinge', start + dx, y - reach, Z - h * 0.43, 0.085, 0.09, h * 0.85, 'trim')
    k.box('Shutter trolley', start + dx * 2, y, Z, 0.17, 0.22, 0.18, 'steel')
  }
  return anchor('Folding shutters', -w / 2 + dx, y - reach, Z - h * 0.4)
}

export function gallery(k: Kit, kind: 'bow' | 'tube', len: number, z: number): Anchor {
  if (kind === 'bow') {
    for (const side of sides) {
      const y = side * 0.875
      let last: Point = [-len / 2, y, z + 0.12]
      sample(10, (t, i) => {
        const x = len * (t - 0.5),
          h = 0.12 + Math.min(len * 0.37, 2.8) * 4 * t * (1 - t)
        const next: Point = [x, y, z + h]
        if (i) k.beam('Bowstring rib', last, next, 0.16, 'accent')
        if (i > 0 && i < 10) k.beam('Bridge hanger', [x, y, z + 0.1], next, 0.045, 'trim')
        last = next
      })
      k.box('Bridge handrail', 0, y, z + 1.08, len, 0.08, 0.09, 'trim')
    }
    return anchor('Bowstring bridge', 0, -0.875, z + 0.12 + Math.min(len * 0.37, 2.8))
  }
  const count = Math.ceil(len / 1.4)
  k.tube('Transfer tube', [-len * 0.5, 0, z + 1.23], [len * 0.5, 0, z + 1.23], 1.32, 'glass', true, 12)
  sample(count, (t) => {
    const x = len * (t - 0.5)
    k.tube('Tunnel hoop', [x - 0.06, 0, z + 1.23], [x + 0.06, 0, z + 1.23], 1.395, 'paint')
  })
  for (const v of sides) k.box('Tunnel sill', 0, v * 1.31, z + 1.06, len, 0.14, 0.22, 'accent')
  return anchor('Transfer tube', 0, -1.33, z + 1.23)
}

export function serviceTower(
  k: Kit,
  type: NonNullable<Systems['service']>,
  w: number,
  d: number,
  b: number,
  h: number,
  floors: number,
  peel: number,
) {
  const r = Math.min(1.34, d * 0.43),
    x = -w / 2 - r - 0.39 - peel * 2,
    top = b + h * floors
  if (type === 'stair') {
    k.tube('Stair mast', [x, 0, 0], [x, 0, top + 1.27], 0.146, 'trim', true, 6)
    for (let i = 0; i <= floors; i++) {
      const z = b + h * i
      k.box('Stair bridge', x + r + 0.15, 0, z, 0.94, r * 0.82, 0.15, 'accent')
      const rise = i === 0 ? b : h
      const steps = Math.ceil(rise / 0.19),
        dt = tau / Math.ceil(h / 0.19)
      const edge = (j: number): Point => [
        x + r * Math.cos(j * dt),
        -r * Math.sin(j * dt),
        z - (j * rise) / steps,
      ]
      for (let j = 0; j < steps; j++) {
        const [a, c, Z] = edge(j),
          [u, v, V] = edge(j + 1)
        k.box('Spiral tread', (a + x) / 2, c / 2, Z, r, 0.32 * r, 0.072, 'steel', true, aroundZ(-j * dt))
        if (j % 2 === 0) k.box('Baluster', a, c, Z + 0.49, 0.05, 0.05, 0.98, 'ink', false)
        k.beam('Helical rail', [a, c, Z + 1], [u, v, V + 1], 0.061, 'accent', 0.061, false)
        k.beam('Helical stringer', [a, c, Z - 0.08], [u, v, V - 0.08], 0.12, 'trim', 0.095)
      }
    }
    return anchor('Spiral stair', x, -r, top - h * 0.25)
  }
  const R = r * 0.85
  k.box('Cooler plinth', x, 0, b / 2, R * 1.85, R * 2, b, 'steel')
  for (const j of sides) {
    const y = j * R * 0.72
    k.tube('Coolant header', [x, y, b], [x, y, top + 0.65], 0.145, 'accent', true, 5)
    for (const z of [b + 0.38, top + 0.37]) k.tube('Feed coupling', [x, y, z], [-w / 2, y, z], 0.13, 'trim')
  }
  const n = Math.ceil((top - b) / 0.32)
  sample(n, (t, i) => {
    const z = b + 0.17 + t * (top - b)
    k.box('Cooling fin', x, 0, z, 1.61 * R, R * 1.87, 0.095, i % 5 ? 'paint' : 'steel')
  })
  for (const j of sides)
    k.box('Fin clamp', x - 0.81 * R, j * 0.56 * R, (top + b) / 2 + 0.17, 0.085, 0.093, top - b + 0.36, 'trim')
  return anchor('Cooling bank', x - 0.8 * R, 0, top - 0.38)
}

// A delivery ramp has a separate landing and edge members, in place of the front stair.
export function ramp(k: Kit, w: number, d: number, b: number) {
  const y = -d / 2 - 1.13,
    run = w * 0.91
  k.box('Dock landing', w * 0.43, y, b - 0.055, 1.45, 2.51, 0.18, 'steel')
  const start = -run * 0.58,
    end = run * 0.36
  strip(k, 'Ramp slab', start, 0.09, end, b, y, 1.84, 0.17, 'paint')
  for (const v of sides) {
    const yy = y + v * 0.88
    strip(k, 'Ramp channel', start, 0.14, end, b + 0.06, yy, 0.09, 0.19, 'accent')
    const n = Math.ceil(run / 1.43)
    sample(n, (t) =>
      k.box(
        'Guardrail post',
        start + (end - start) * t,
        yy,
        0.62 + t * (b - 0.09),
        0.054,
        0.054,
        1.04,
        'trim',
        false,
      ),
    )
    strip(k, 'Ramp rail', start, 1.13, end, b + 1.04, yy, 0.069, 0.069, 'trim')
    k.box('Dock leg', w * 0.46, yy, b / 2, 0.14, 0.17, b, 'steel')
  }
  return anchor('Loading ramp', (start + end) / 2, y, b * 0.5)
}

type Line = Exclude<ReturnType<typeof factoryLine>['type'], 'press'>
export function factoryCell(k: Kit, type: Line, w: number, d: number, h: number, open: number, e: number) {
  const R = Math.min(d * 0.405, w * 0.19),
    length = w * 0.45
  if (type === 'drum') {
    const n = Math.max(6, Math.round(R * 3))
    const z = 1.02 + e * 1.65
    k.tube('Index pedestal', [0, 0, 0], [0, 0, 0.91], R * 0.59, 'trim', true, 12)
    k.tube('Index table', [0, 0, z - 0.16], [0, 0, z + 0.09], R, 'accent', true, 24)
    k.tube('Rotary hub', [0, 0, z + 0.08], [0, 0, z + 0.38], 0.51, 'steel')
    for (let i = 0; i < n; i++) {
      const t = ((i + open) * tau) / n,
        x = R * 0.77 * Math.cos(t),
        y = R * 0.77 * Math.sin(t)
      k.box('Pallet fixture', x, y, z + 0.21, 0.88, 0.78, 0.24, 'paint', true, aroundZ(t))
      k.tube('Billet', [x, y, z + 0.32], [x, y, z + 0.81], 0.26, 'steel', true, 6)
    }
    for (const j of sides) {
      const x = j * (R + 0.93),
        tip = j * R * 0.77,
        Z = h * 0.75 + e * 2.55
      k.box('Drill tower', x, 0, h * 0.38, 0.97, 1.52, h * 0.76, 'paint')
      k.box('Drill traverse', (tip + x) / 2, 0, Z, Math.abs(tip - x) + 0.86, 1.02, 0.72, 'trim')
      const end = z + 1.4 - 0.57 * Math.cos(open * tau)
      k.tube('Spindle housing', [tip, 0, Z - 0.22], [tip, 0, Z + 0.94], 0.39, 'accent', true, 12)
      k.tube('Drill spindle', [tip, 0, end], [tip, 0, Z - 0.22], 0.144, 'steel')
      k.guide([x, 0, h * 0.75], [x, 0, Z])
    }
    k.note('Index table', [0, -R, z], -1)
    k.note('Drill spindle', [-R * 0.77, 0, h * 0.75 + e * 2.55 + 0.62])
    return
  }
  if (type === 'hopper') {
    const x0 = -length,
      x1 = length * 0.49,
      Z = h * 0.89
    const y0 = 0.69 + e * 1.44,
      y1 = Z + e * 1.44
    const point = (t: number, y: number): Point => [x0 + (x1 - x0) * t, y, y0 + (y1 - y0) * t]
    for (const j of sides) {
      const y = j * 1.08
      k.beam('Elevator stringer', point(0, y), point(1, y), 0.23, 'trim')
      const n = Math.ceil((x1 - x0) / 4.5)
      sample(n, (t) => {
        const [x, , z] = point(t, y)
        k.box('Trestle leg', x, y, (z - e * 1.44) / 2, 0.19, 0.19, z - e * 1.44, 'steel')
        if (t > 0)
          k.beam('Trestle diagonal', [x - (x1 - x0) / n, y, 0.14], [x, y, z - e * 1.44], 0.108, 'accent')
      })
    }
    const angle = Math.atan2(y1 - y0, x1 - x0)
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -angle)
    const len = Math.hypot(y1 - y0, x1 - x0)
    k.box('Elevator belt', ...point(0.5, 0), len, 1.92, 0.15, 'trim', true, q)
    const count = Math.ceil(len / 1.15)
    for (let i = 0; i < count; i++) {
      const [x, , z] = point((i + 0.13 + open * 0.74) / count, 0)
      k.box('Belt cleat', x, 0, z + 0.21, 0.1, 1.81, 0.39, 'accent', true, q)
    }
    for (const t of [0, 1]) k.tube('Belt drum', point(t, -1.25), point(t, 1.25), 0.34, 'paint', true, 8)
    const width = Math.min(3.47, w * 0.22),
      x = x1 + width * 0.52,
      zz = Z - 0.48 + e * 2.5
    k.fold(
      'Receiving hopper',
      [
        [x - 0.42, zz - 2],
        [x + 0.42, zz - 2],
        [x + width / 2, zz],
        [x - width / 2, zz],
      ],
      -1.37,
      1.37,
      'accent',
    )
    k.box('Hopper rim', x, 0, zz, width + 0.23, 2.94, 0.21, 'trim')
    k.box('Hopper mouth', x, 0, zz + 0.11, width - 0.16, 2.59, 0.025, 'void')
    for (const j of sides)
      for (const v of sides)
        k.box('Hopper leg', x + j * width * 0.39, v * 1.24, (Z - 0.48) * 0.5, 0.164, 0.164, Z - 0.48, 'steel')
    k.box('Slide gate', x + 0.77 * open, 0, zz - 2, 0.97, 2.86, 0.12, 'trim')
    k.note('Belt elevator', point(0.32, -1.08), -1)
    k.note('Receiving hopper', [x, -1.37, zz - 0.53])
    return
  }
  // Paired mobile A-frames share tracks and a service table.
  for (const j of sides) k.box('Portal track', 0, j * d * 0.38, 0.13, w + 0.38, 0.27, 0.26, 'trim')
  k.box('Assembly jig', 0, 0, 0.45, w * 0.89, d * 0.42, 0.85, 'steel')
  sample(Math.ceil(w / 1.56), (t) =>
    k.box('Jig rib', (t - 0.5) * w * 0.89, 0, 0.96, 0.16, d * 0.48, 0.27, 'trim'),
  )
  for (const j of sides) {
    const x = j * w * (0.34 - open * 0.195),
      Z = h * 0.89 + e * 1.87
    const y = (open - 0.5) * d * 0.55 * j
    for (const v of sides) {
      for (const a of sides) {
        const px = x + a * 1.21
        k.box('Wheel truck', px, v * d * 0.38, 0.51, 0.98, 0.54, 0.51, 'trim')
        k.tube(
          'Flanged wheel',
          [px, v * d * 0.38 - 0.34, 0.46],
          [px, v * d * 0.38 + 0.34, 0.46],
          0.28,
          'steel',
          true,
          8,
        )
        k.beam('Portal leg', [px, v * d * 0.38, 0.62], [x, v * d * 0.35, h * 0.89], 0.32, 'accent', 0.37)
      }
    }
    k.box('Portal crosshead', x, 0, Z, 0.91, d * 0.89, 0.7, 'paint')
    k.box('Tool trolley', x, y, Z + 0.21, 1.21, 1, 1.07, 'accent')
    k.tube('Quill', [x, y, 1.42 + e * 1.87], [x, y, Z], 0.178, 'trim')
    k.box('Welding head', x, y, 1.42 + e * 1.87, 0.54, 0.53, 0.41, 'accent')
    if (j === -1) k.note('Mobile portal', [x, -d * 0.35, Z])
    else k.note('Welding head', [x, y, 1.42 + e * 1.87], -1)
  }
}
