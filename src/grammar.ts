import { styles, type Study } from './studies.ts'

export const programs = [
  'Any program',
  'Shelter',
  'Residence',
  'Production',
  'Civic',
  'Vertical',
  'Factory line',
] as const
const titles = [
  ['Ridge lookout', 'Signal hut', 'Ranger post', 'Field laboratory', 'Survey shelter', 'Pump station'],
  ['Bridge house', 'Courtyard house', 'Workshop house', 'Ridge residence', 'Live-work units', 'Slope house'],
  ['Batch plant', 'Transfer works', 'Assembly yard', 'Heat exchange', 'Sorting station', 'Casting works'],
  [
    'Transit hall',
    'Repertory theater',
    'Port terminal',
    'Design institute',
    'Exhibition hall',
    'Civic archive',
  ],
  ['Lift tower', 'Stacked studios', 'Observation tower', 'Office tower', 'Habitat tower', 'Vertical depot'],
]
const lines = [
  { type: 'drum', titles: ['Rotary drill', 'Indexing station'] },
  { type: 'portal', titles: ['Welding gantry', 'Portal welder'] },
  { type: 'hopper', titles: ['Belt elevator', 'Hopper feed'] },
  { type: 'press', titles: ['Press line', 'Gantry works'] },
] as const
export function factoryLine(seed: number) {
  return dice(seed ^ 0x6ab4).pick(lines)
}
// An integer seed is the complete source of randomness. Layout, detailing and site
// use separate streams so changing the camera, palette, or hinges never rerolls a site.
export function dice(seed: number) {
  let state = seed | 0
  const unit = () => {
    state = (state + 0x6d2b79f5) | 0
    let x = Math.imul(state ^ (state >>> 15), 1 | state)
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  const int = (lo: number, hi: number) => Math.floor(unit() * (hi - lo + 1)) + lo
  const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)]
  return {
    unit,
    int,
    pick,
    yes: (chance = 0.5) => unit() < chance,
    range: (lo: number, hi: number) => lo + unit() * (hi - lo),
  }
}

export function identity(seed: number, filter: number) {
  const d = dice(seed)
  const roll = d.int(1, 5)
  const program = filter || (dice(seed ^ 1903).yes(1 / 7) ? 6 : roll)
  return { program, title: d.pick(program === 6 ? factoryLine(seed).titles : titles[program - 1]) }
}
export type Wing = {
  x: number
  y: number
  w: number
  d: number
  across: boolean
  lift: number
  floors: number
  storey: number
  skin: number
  roof: number
  frame: number
  service: boolean
  seed: number
}
export type Link = {
  from: number
  to: number
  axis: 'x' | 'y'
  at: number
  start: number
  end: number
  z: number
  type: number
}
export function layout(seed: number, filter = 0) {
  const { program: p, title } = identity(seed, filter)
  const r = dice(seed ^ 0x258606)
  const small = p === 1,
    home = p === 2,
    plant = p === 3,
    civic = p === 4,
    tall = p === 5
  const domestic = small || home
  const span = r.range(2.65, 4.2)
  const storey = small || home ? r.range(2.68, 3.34) : r.range(3.3, 4.6)
  const lifted = r.pick([0.48, 1.45, storey, storey * 2])
  const rhythm = r.int(0, 4),
    language = r.int(0, 4)
  const wings: Wing[] = [],
    links: Link[] = []
  if (p === 6) {
    wings.push({
      x: 0,
      y: 0,
      across: false,
      w: r.range(13, 31),
      d: r.range(5.6, 10.3),
      lift: r.range(0.44, 2.46),
      floors: 1,
      storey: r.range(4.2, 6.7),
      skin: language,
      roof: r.int(0, 5),
      frame: r.int(0, 3),
      service: false,
      seed: r.int(1, 1e9),
    })
    return { wings, links, title, program: p }
  }
  const count = small ? r.int(1, 3) : home ? r.int(2, 5) : tall ? r.int(2, 4) : r.int(3, 6)
  function grow(i: number) {
    const parent = i === 0 ? 0 : r.pick([i - 1, r.int(0, i - 1), 0])
    const root = wings[parent]
    const service = plant
      ? i > 0 && (i === 1 || r.yes(0.38))
      : i > 0 && r.yes(civic ? 0.15 : 0.07) && !domestic
    const across = i === 0 ? r.yes(0.18) : r.yes(0.54) ? !root.across : root.across
    const width = service
      ? r.range(3.6, 6.7)
      : span *
        (small ? r.range(1.5, 2.85) : home ? r.range(2.1, 4.1) : tall ? r.range(2.5, 4.6) : r.range(3.5, 7.8))
    const depth = service
      ? r.range(3, 5.2)
      : span * (small ? r.range(0.72, 1.28) : home ? r.range(0.89, 1.66) : r.range(1.35, 3.1))
    const w = across ? depth : width,
      d = across ? width : depth
    const floors = service
      ? r.int(2, 4)
      : small
        ? 1
        : home
          ? r.pick([1, 1, 1, 2])
          : tall
            ? i === 0
              ? r.int(6, 11)
              : r.int(1, 5)
            : civic
              ? r.int(1, 5)
              : r.int(1, 3)
    const lift = service
      ? 0.22
      : i > 0 && r.yes(0.38)
        ? root.lift
        : small
          ? r.range(0.65, 3.5)
          : r.pick([0.33, 0.5, lifted, storey, home ? 1.22 : storey * 2])
    let x = 0,
      y = 0
    if (i) {
      const along = r.yes(plant ? 0.68 : 0.49),
        sign = r.yes() ? 1 : -1
      const gap = r.pick([0.42, 1.4, r.range(2, small ? 3.8 : 9)])
      if (along) {
        x = root.x + sign * ((w + root.w) / 2 + gap)
        y = root.y + r.range(-0.95, 0.95) * ((d + root.d) / 2 - Math.min(d, root.d) * 0.64)
      } else {
        y = root.y + sign * ((d + root.d) / 2 + gap)
        x = root.x + r.range(-0.95, 0.95) * ((w + root.w) / 2 - Math.min(w, root.w) * 0.64)
      }
      // Reserve the primary stair and its landing on the approach side.
      const entry = wings[0]
      if (
        entry.across
          ? x - w / 2 < entry.w / 2 + 3.25 &&
            x + w / 2 > entry.w / 2 &&
            Math.abs(y) < (entry.d + d) / 2 + 1.55
          : y + d / 2 > -entry.d / 2 - 3.25 &&
            y - d / 2 < -entry.d / 2 &&
            Math.abs(x) < (entry.w + w) / 2 + 1.55
      )
        return
      if (
        wings.some(
          (a) => Math.abs(a.x - x) < (w + a.w) / 2 + 0.32 && Math.abs(a.y - y) < (d + a.d) / 2 + 0.32,
        )
      )
        return
      const at = along
        ? (Math.max(y - d / 2, root.y - root.d / 2) + Math.min(y + d / 2, root.y + root.d / 2)) / 2
        : (Math.max(x - w / 2, root.x - root.w / 2) + Math.min(x + w / 2, root.x + root.w / 2)) / 2
      const start = along
        ? sign > 0
          ? root.x + root.w / 2
          : x + w / 2
        : sign > 0
          ? root.y + root.d / 2
          : y + d / 2
      if (
        wings.some(
          (a, j) =>
            j !== parent &&
            (along
              ? Math.abs(a.y - at) < a.d / 2 + 0.85 && Math.abs(a.x - start - gap / 2) < (a.w + gap) / 2
              : Math.abs(a.x - at) < a.w / 2 + 0.85 && Math.abs(a.y - start - gap / 2) < (a.d + gap) / 2),
        )
      )
        return
      links.push({
        from: parent,
        to: i,
        axis: along ? 'x' : 'y',
        at,
        start,
        end: start + gap,
        z: Math.max(lift, root.lift),
        type: r.int(0, 2),
      })
    }
    wings.push({
      x,
      y,
      w,
      d,
      lift,
      floors,
      across,
      storey,
      service,
      frame: r.int(0, 3),
      skin: r.yes(0.5) ? language : r.int(0, 4),
      roof: r.yes(0.42) ? rhythm : r.int(0, 5),
      seed: r.int(1, 1e9),
    })
  }
  for (let tries = 0; tries < 100 && wings.length < count; tries++) grow(wings.length)
  return { wings, links, title, program: p }
}
export const initial: Study = { form: 0, style: 6, view: 0, seed: 51037, spread: 42, explode: 0 }
export function readStudy(search: string): Study {
  const q = new URLSearchParams(search)
  const number = (name: string, def: number, lo: number, hi: number) => {
    const v = Number(q.get(name))
    return q.has(name) && Number.isInteger(v) && v >= lo && v <= hi ? v : def
  }
  const ink = number('ink', -1, 0, Number.MAX_SAFE_INTEGER)
  return {
    ...initial,
    form: number('program', 0, 0, programs.length - 1),
    style: styles[ink] ? ink : q.has('diagrams') ? 0 : initial.style,
    explode: number('explode', 0, 0, 100),
    seed: number('seed', initial.seed, 1, 999999999),
    spread: number('open', initial.spread, 0, 100),
    view: number('view', 0, 0, 5),
  }
}
export function studySearch(s: Study) {
  return (
    '?seed=' +
    s.seed +
    '&program=' +
    s.form +
    '&view=' +
    s.view +
    '&ink=' +
    s.style +
    '&open=' +
    s.spread +
    '&explode=' +
    s.explode
  )
}
