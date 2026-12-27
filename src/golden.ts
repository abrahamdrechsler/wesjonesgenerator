import { dice } from './grammar.ts'

// Keep just one print of the current skyline. Orbit and Deploy can reuse
// the same fine dot screen across frames, including during a GIF export.
let panorama: CanvasRenderingContext2D | null = null
let printedSeed: number | undefined
export function waterfront(
  ctx: CanvasRenderingContext2D,
  seed: number,
  left: number,
  edge: number,
  span: number,
  height: number,
) {
  if (!panorama && typeof document !== 'undefined') {
    const layer = document.createElement('canvas')
    layer.width = 3000
    layer.height = 528
    panorama = layer.getContext('2d')
  }
  if (panorama) {
    const layer = panorama.canvas
    if (printedSeed !== seed) {
      panorama.clearRect(0, 0, layer.width, layer.height)
      printSkyline(panorama, seed, 0, layer.height, layer.width, layer.height)
      printedSeed = seed
    }
    ctx.drawImage(layer, left, edge - height, span, height)
  } else {
    printSkyline(ctx, seed, left, edge, span, height)
  }
}

function printSkyline(
  ctx: CanvasRenderingContext2D,
  seed: number,
  left: number,
  edge: number,
  span: number,
  height: number,
) {
  const r = dice(seed ^ 7281)
  ctx.save()
  ctx.translate(left, edge)
  ctx.scale(span / 1000, height / 176)
  ctx.beginPath()
  ctx.rect(0, -184, 1000, 184)
  ctx.clip()
  function box(x: number, y: number, w: number, h: number, ink: string) {
    ctx.fillStyle = ink
    ctx.fillRect(x, y, w, h)
  }
  function stroke(x: number, y: number, u: number, v: number, ink: string, width = 0.7) {
    ctx.strokeStyle = ink
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  // Fog banks between two layers of hills.
  for (let i = 0; i < 2; i++) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    let rough = 0
    for (let x = 0; x <= 1000; x += 2) {
      rough = rough * 0.93 + r.range(-1.3, 1.3)
      const ridge = 16 * Math.sin(x * 0.011 + i) + 7 * Math.sin(x * 0.033 + i * 4) + 3 * Math.cos(x * 0.062)
      ctx.lineTo(x, Math.min(-6, -56 + i * 24 + ridge + rough))
    }
    ctx.lineTo(1000, 0)
    ctx.fillStyle = i ? '#cfd1cd' : '#e6e7e3'
    ctx.fill()
  }
  // The financial district falls away to low pier sheds.
  function tower(x: number, w: number, h: number, far: boolean) {
    const light = far ? '#d9dbd8' : r.pick(['#d7d6cf', '#e8e7e1', '#bdbfbc'])
    const dark = far ? '#b9bfbe' : r.pick(['#848989', '#9a9e9c', '#707678'])
    const turn = r.range(0.54, 0.81) * w
    box(x + w * 0.18, -h - 4, w * 0.55, 5, dark)
    box(x, -h, w, h, light)
    box(x + turn, -h, w - turn, h, dark)
    if (far) return
    const vertical = r.yes(0.5)
    if (vertical) {
      for (let u = 1; u < turn - 1; u += 2.6) box(x + u, -h + 1, 1, h - 1, dark)
    } else {
      for (let j = 4; j < h; j += 3.3) box(x + 1, -h + j, turn - 2, 1.6, dark)
    }
    for (let j = 3; j < h; j += 5.4) box(x + turn, -h + j, w - turn, 0.65, light)
    if (r.yes(0.45)) stroke(x + turn, -h, x + turn, -h - r.range(6, 18), dark)
  }
  for (let i = 0; i < 2; i++) {
    for (let x = -6; x < 1000;) {
      const w = r.range(8, 29)
      const mass = Math.exp(-(((x - 146) / 131) ** 2))
      tower(x, w, r.range(16, 44) + mass * r.range(26, 91) - i * 12, !i)
      x += w * r.range(0.72, 1.4)
    }
  }
  // The sharply tapered landmark and its paired lift shafts.
  const tip = 124
  ctx.beginPath()
  ctx.moveTo(tip, -176)
  ctx.lineTo(tip - 21, 0)
  ctx.lineTo(tip + 21, 0)
  ctx.fillStyle = '#efefea'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(tip, -176)
  ctx.lineTo(tip + 3, 0)
  ctx.lineTo(tip + 21, 0)
  ctx.fillStyle = '#8a8f90'
  ctx.fill()
  for (let t = 31; t < 176; t += 2.8)
    stroke(tip - t * 0.116, t - 176, tip + t * 0.11, t - 176, '#75797a', 0.8)
  for (const side of [-1, 1]) box(tip + side * 9 - 1.5, -114, 3, 44, side === 1 ? '#767b7a' : '#b7b9b6')
  // Suspension span, with parabolic main cables and a trussed deck.
  const truss = '#717779'
  for (const x of [722, 915]) {
    for (const j of [-1, 1]) {
      stroke(x + j * 5, -139, x + j * 9, -3, truss, 3.6)
      stroke(x + j * 5 - 1, -139, x + j * 9 - 1, -3, '#dedfda', 0.8)
    }
    for (let j = 0; j < 5; j++) {
      const y = -134 + j * 23
      stroke(x - 5 - j * 0.5, y, x + 5 + j * 0.5, y, truss, 3)
      stroke(x - 5 - j * 0.5, y, x + 5 + j * 0.5, y + 23, truss, 1.2)
      stroke(x + 5 + j * 0.5, y, x - 5 - j * 0.5, y + 23, truss, 1.2)
    }
  }
  // Land the two shorter side spans at anchor blocks.
  for (const [start, end] of [
    [592, 722],
    [722, 915],
    [915, 1045],
  ]) {
    const cable = (t: number) =>
      start === 722 ? -137 + 4 * t * (1 - t) * 82 : -46 - 91 * (start === 592 ? t : 1 - t) ** 1.8
    const step = (end - start) / 40
    for (let i = 0; i < 40; i++) {
      const x = start + step * i
      stroke(x, cable(i / 40), x + step, cable((i + 1) / 40), truss, 1.5)
      stroke(x, cable(i / 40), x, -45, '#8a9091', 0.68)
      stroke(x, -41, x + step, -46, truss)
    }
  }
  for (const y of [-46, -41]) stroke(565, y, 1000, y, truss, 1.8)
  box(585, -49, 15, 48, truss)
  box(585, -49, 9, 48, '#a9adac')
  for (let x = 565; x < 722; x += 32) box(x, -41, 3, 41, truss)
  for (let x = 0; x < 1000; x += r.range(6, 15)) {
    const h = r.range(5, 18) + (x < 290 ? r.range(6, 28) : 0)
    box(x, -h, r.range(9, 23), h, r.pick(['#979d9c', '#707579', '#b2b3ae']))
    box(x, -h - 2, 6, 4, '#898e8f')
  }
  // Fine diagonal paper dots cut through all three tonal layers.
  ctx.setLineDash([0.22, 2.25])
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let j = 0; j < 105; j++) {
    ctx.moveTo(j % 2, -j * 1.8)
    ctx.lineTo(1000, -j * 1.8)
  }
  ctx.lineWidth = 1.22
  ctx.strokeStyle = '#faf9f6ab'
  ctx.stroke()
  ctx.restore()
}
