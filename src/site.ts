import { waterfront } from './golden.ts'
import { plate } from './plates.ts'
import { dice } from './grammar.ts'
import { styles, type Study } from './studies.ts'
import type { Point } from './kit.ts'

type Project = (p: Point) => { x: number; y: number }
export function site(
  ctx: CanvasRenderingContext2D,
  s: Study,
  W: number,
  H: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  f: number,
  project: Project,
  tilt: number,
  sitePlane: {
    floor: (across: number, depth: number) => { x: number; y: number }
    rear: number
    back: number
    front: number
    center: { x: number; y: number }
    extent: number
    perspective: boolean
  },
) {
  const { floor, rear, back, front, extent, perspective } = sitePlane
  const edge = rear - Math.max(2, h * 0.025)
  const p = styles[s.style],
    ink = p.dark,
    r = dice(s.seed ^ 21990)
  const plan = s.view === 4,
    model = s.style === 9,
    sierra = s.style === 7,
    blue = s.style === 8,
    plot = s.style === 10
  const top = cy - h / 2,
    ground = floor(0, 0).y
  const step = (x: number, y: number, xx: number, yy: number, c = ink, weight = 0.6) => {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(xx, yy)
    ctx.strokeStyle = c
    ctx.lineWidth = weight
    ctx.stroke()
  }
  const groundLine = (x: number, y: number, u: number, v: number, weight = 0.44) => {
    const a = project([x, y, 0]),
      b = project([u, v, 0])
    step(a.x, a.y, b.x, b.y, ink, weight)
  }
  if (s.style === 12) {
    if (plan || s.view === 5 || tilt < 0) return
    const span = Math.min(W * 0.96, Math.max(W * 0.78, w * 1.35))
    const left = cx - span / 2,
      right = cx + span / 2
    const skyHeight = Math.min(span * 0.166, Math.max(0, edge - (W < 730 ? 80 : 122)))
    if (skyHeight > 0 && tilt < 0.86) {
      ctx.save()
      ctx.globalAlpha = Math.min(1, (0.86 - tilt) * 6, skyHeight / 34)
      waterfront(ctx, s.seed, left, edge, span, skyHeight)
      ctx.restore()
    }
    ctx.save()
    ctx.beginPath()
    ctx.rect(left, edge, span, Math.max(0, cy + H * 0.42 - edge))
    ctx.clip()
    const wash = ctx.createLinearGradient(0, edge, 0, edge + Math.max(h * 0.5, H * 0.17))
    wash.addColorStop(0, '#dcddda')
    wash.addColorStop(1, p.paper)
    ctx.fillStyle = wash
    ctx.fillRect(left, edge, span, H)
    step(left, edge, right, edge, '#656864', 1.25)
    if (tilt > 0.018) {
      // Project paving joints in the model's own axes so they stay fixed during orbit.
      const pitch = extent / 10
      const { center } = sitePlane
      const plaza = (x: number, y: number) => project([center.x + x * pitch, center.y + y * pitch, 0])
      const joint = (x: number, y: number, u: number, v: number, c: string, t: number) => {
        const a = plaza(x, y),
          b = plaza(u, v)
        step(a.x, a.y, b.x, b.y, c, t)
      }
      for (let i = -8; i <= 8; i++) {
        const length = Math.sqrt(81 - i * i)
        joint(i, -length, i, length, '#b8b9b6', 0.55)
        joint(-length, i, length, i, '#b8b9b6', 0.55)
        if (Math.abs(i) === 5) {
          joint(-length, i, length, i, '#949896', 1.1)
          joint(-length, i + 0.11, length, i + 0.11, '#949896', 0.65)
          for (let j = -6; j < 6; j++) joint(j, i + 0.055, j + 0.54, i + 0.055, '#898c8b', 1.5)
        }
      }
    }
    ctx.restore()
    return
  }
  if (s.style >= 11) return plate(ctx, s, W, H, cx, cy, w, h, edge)
  const left = Math.max(0, cx - Math.max(w * 0.72, W * 0.355)),
    right = W - left + 2 * (cx - W / 2)
  // The scenery is a finite backdrop beyond the model and its cast shadow.
  const horizon = Math.min(cy + h * (tilt < 0.18 ? 0.385 : 0.21), edge)
  const base = Math.max(Math.min(120, H * 0.32), Math.min(top + h * 0.13, H * 0.32))
  ctx.save()
  if (!plan && s.view !== 5 && !model) {
    ctx.beginPath()
    ctx.rect(left, base, right - left, Math.max(0, horizon - base))
    ctx.clip()
    if (!plot) {
      const grad = ctx.createLinearGradient(0, base, 0, horizon)
      grad.addColorStop(0, sierra ? '#eceae2' : p.field)
      grad.addColorStop(1, sierra ? '#f8f8f5' : blue ? '#daf4fc' : '#d3ded0')
      ctx.fillStyle = grad
      ctx.fillRect(left, base, right - left, horizon - base)
    }
    // Two offset, finely stippled ridges behind the drawing.
    for (let i = 0; i < 2; i++) {
      const phase = r.range(0, 8)
      let walk = 0
      const depth = h * (sierra ? 0.29 : plot ? 0.049 : 0.14)
      for (let x = left; x < right; x += 0.76) {
        walk = walk * 0.97 + r.range(-1.1, 1.1)
        const profile =
          0.55 +
          Math.sin(x / 130 + phase) * 0.22 +
          Math.sin(x / 54 + phase) * 0.15 +
          Math.sin(x / 19 + phase) * 0.065
        const len = Math.max(0, depth * (profile + 0.21 - i * 0.17) + walk + r.range(0, 2))
        ctx.fillStyle = i === 1 ? ink : p.glass
        ctx.globalAlpha = (sierra ? 0.47 : plot ? 0.24 : 0.27) * r.range(0.36, 1.1)
        ctx.fillRect(x, horizon - len, 0.83, len)
        if (!plot) {
          ctx.globalAlpha = 0.3
          ctx.fillRect(x, horizon - len, 0.95, 1)
          for (let j = 0; j < len * 0.15; j++) ctx.fillRect(x, horizon - r.unit() * len, 1, 0.76)
        }
      }
    }
    ctx.globalAlpha = 1
    if (sierra) {
      for (let i = 0; i < Math.floor(W * 0.055); i++) {
        const x = r.range(left, right),
          height = h * r.range(0.1, 0.57)
        const b = horizon + r.range(0, h * 0.05)
        ctx.fillStyle = ink
        ctx.globalAlpha = r.range(0.31, 0.72)
        ctx.fillRect(x, b - height, 0.84, height)
        for (let j = 0; j < height * 1.4; j++) {
          const t = r.unit(),
            dx = (r.unit() - 0.5) * height * t * 0.27
          step(
            x,
            b - height + t * height * 0.88,
            x + dx,
            b - height + t * height * 0.88 + Math.abs(dx) * 0.31 + r.range(-3, 4),
            ink,
            r.range(0.3, 1),
          )
        }
      }
    } else {
      for (let i = 0; i < (right - left) / 10; i++) {
        const x = r.range(left, right),
          dy = r.range(3, h * 0.088),
          width = r.range(7, 40)
        ctx.fillStyle = plot ? p.paper : ink
        ctx.globalAlpha = plot ? 0.75 : r.range(0.09, 0.32)
        ctx.fillRect(x, horizon - dy, width, dy)
        ctx.lineWidth = 0.48
        ctx.strokeStyle = ink
        ctx.strokeRect(x, horizon - dy, width, dy)
        if (r.yes(0.12)) ctx.fillRect(x + width * 0.48, horizon - dy - 16, 1.4, 16)
      }
    }
  }
  ctx.restore()
  if (s.view === 5 || model) return
  ctx.save()
  const margin = plan ? 0.13 : 0.07
  ctx.beginPath()
  ctx.rect(margin * W, plan ? 0 : horizon, W * (1 - 2 * margin), H * (plan ? 1 : 0.94) - (plan ? 0 : horizon))
  ctx.clip()
  if (!plan) {
    step(left, horizon, right, horizon, ink, 0.65)
    if (tilt < 0.12) step(left, ground, right, ground, ink, 1.5)
  }
  if (!plan && sierra) {
    ctx.fillStyle = p.field
    ctx.globalAlpha = 0.7
    ctx.beginPath()
    ctx.moveTo(left, horizon)
    ctx.lineTo(cx + w * 0.15, horizon)
    ctx.lineTo(right, ground + h * 0.05)
    ctx.lineTo(cx - w * 0.27, ground + h * 0.14)
    ctx.closePath()
    ctx.fill()
  }
  ctx.globalAlpha = plan ? 0.18 : 0.39
  if (perspective) {
    // Project a level grid with the same camera and vanishing point as the footings.
    const interval = extent / 14
    const start = back - extent * 0.28
    const end = front + extent * 0.25
    const line = (x: number, d: number, u: number, e: number) => {
      const a = floor(x, d),
        b = floor(u, e)
      step(a.x, a.y, b.x, b.y, ink, 0.49)
    }
    for (let i = Math.ceil(start / interval); i * interval <= end; i++)
      line(-extent, i * interval, extent, i * interval)
    for (let i = -14; i <= 14; i++) line(i * interval, start, i * interval, end)
  } else if (s.view === 3 || tilt < 0.1) {
    const pos = project([0, 0, 0])
    for (let i = 0; i < 16; i++) {
      const yy = pos.y + Math.pow(i / 16, 2) * h * 0.2
      step(left + r.unit() * w * 0.21, yy, right - r.unit() * w * 0.21, yy, ink, 0.6)
    }
    for (let i = -10; i <= 10; i++)
      step(cx + i * W * 0.026, horizon, cx + i * W * 0.086, cy + h * 0.73, ink, 0.45)
  } else {
    const size = Math.max(w, h) / f,
      interval = size / 13
    for (let i = -12; i <= 12; i++) {
      const d = interval * i,
        span = size * r.range(0.54, 0.84)
      if (i % 3 === 0 || plan) groundLine(-span, d, span, d)
      if (i % 4 === 0 || plan) groundLine(d, -span, d, span)
      if (i === -6 || i === -5 || i === 5) {
        groundLine(-span, d, span, d, 0.85)
        groundLine(-span, d + 0.18, span, d + 0.18, 0.8)
        for (let j = -26; j <= 25; j++) groundLine(j * interval * 0.37, d, (j + 0.72) * interval * 0.37, d)
      }
    }
  }
  ctx.restore()
  if (horizon > base && !plan && !model && !sierra && s.view !== 3 && s.view !== 2) {
    // Survey ticks on the edge of the printed field.
    ctx.save()
    ctx.fillStyle = ink
    ctx.textAlign = 'center'
    ctx.font = '10px "IBM Plex Mono", monospace'
    for (let i = 0; i <= 32; i++) {
      const x = left + ((right - left) * i) / 32
      step(x, base, x, base + (i % 4 ? 3 : 7), ink, 0.5)
      if (i % 4 === 0 && W > 880) ctx.fillText(String((i / 4) * 10).padStart(2, '0'), x, base - 5)
    }
    ctx.restore()
  }
}
