import { dice } from './grammar.ts'
import type { Study } from './studies.ts'

// Scenic layers drawn at the resolution of the viewport or the export.
// Every mark comes from the study seed, independently of the model stream.
export function plate(
  ctx: CanvasRenderingContext2D,
  s: Study,
  W: number,
  H: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rearEdge: number,
) {
  const r = dice(s.seed ^ 781)
  const field = Math.min(W * 0.92, Math.max(h * 1.36, w * 1.32, W * 0.68))
  const left = cx - field / 2,
    right = cx + field / 2
  const depth = Math.min(H * 0.78, Math.max(h * 1.08, H * 0.57))
  const top = cy - depth / 2,
    bottom = top + depth,
    horizon = Math.min(cy + depth * 0.175, rearEdge)
  const line = (x: number, y: number, u: number, v: number, ink: string, t = 0.65) => {
    ctx.strokeStyle = ink
    ctx.lineWidth = t
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  const polygon = (ink: string, ...path: number[]) => {
    ctx.fillStyle = ink
    ctx.beginPath()
    for (let i = 0; i < path.length; i += 2) ctx.lineTo(path[i], path[i + 1])
    ctx.closePath()
    ctx.fill()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(left, top, field, depth)
  ctx.clip()
  if (s.style === 15) {
    // Dubois. A transparent structural study registered on a drawing grid.
    ctx.fillStyle = '#f0f4ee'
    ctx.fillRect(left, top, field, depth)
    const pitch = Math.max(12, field / 58)
    for (let i = -32; i <= 32; i++) {
      const offset = i * pitch
      const ink = i % 5 ? '#d7dfd9' : '#a8b6ad'
      line(cx + offset, top, cx + offset, bottom, ink, 0.46)
      line(left, cy + offset, right, cy + offset, ink, 0.46)
      if (i % 5 === 0)
        for (let j = -4; j <= 4; j++) {
          const x = cx + offset,
            y = cy + j * pitch * 5
          line(x - 3, y, x + 3, y, '#516859')
          line(x, y - 3, x, y + 3, '#516859')
        }
    }
    for (const a of [-1, 1]) {
      const x = cx + a * w * 0.5,
        y = cy + a * h * 0.5
      line(x, top, x, bottom, '#53675b')
      line(left, y, right, y, '#53675b')
    }
  } else if (s.view !== 4 && s.view !== 5) {
    if (s.style === 11) {
      // Queensland's continuous contour lines and screened, circular canopies.
      for (let j = 0; j < 10; j++) {
        const y = horizon + depth * 0.017 * j
        ctx.strokeStyle = j === 3 ? '#202021' : '#858585'
        ctx.lineWidth = j === 3 ? 1.35 : 0.51
        ctx.beginPath()
        ctx.moveTo(left, y)
        ctx.bezierCurveTo(
          cx - field * 0.19,
          y - depth * 0.136,
          cx + field * 0.21,
          y + depth * 0.17,
          right,
          y - depth * 0.063,
        )
        ctx.stroke()
      }
      for (let j = 0; j < 7; j++) {
        ctx.beginPath()
        ctx.strokeStyle = '#585958'
        ctx.lineWidth = 0.48
        ctx.moveTo(cx - field * (0.44 - j * 0.02), bottom)
        ctx.bezierCurveTo(
          cx - field * 0.1,
          horizon - depth * 0.18,
          cx + field * 0.06,
          bottom - depth * 0.05,
          right,
          horizon + j * 3,
        )
        ctx.stroke()
      }
      for (const side of [-1, 1])
        for (let j = 0; j < 9; j++) {
          const a = cx + side * field * r.range(0.27, 0.49),
            b = horizon + r.range(-0.035, 0.055) * depth
          const rad = r.range(0.016, 0.066) * depth
          line(a, b, a, b - rad * 1.75, '#333')
          ctx.save()
          ctx.beginPath()
          ctx.arc(a, b - rad * 1.76, rad, 0, Math.PI * 2)
          ctx.clip()
          ctx.fillStyle = '#fff'
          ctx.fillRect(a - rad, b - rad * 3, rad * 2, rad * 3)
          for (let i = -rad * 3; i < rad; i += 3.65)
            line(a + i, b - rad * 2.76, a + i + 2 * rad, b - rad * 0.76, '#333', 0.76)
          ctx.restore()
        }
    } else if (s.style === 14) {
      const pavement = '#eeeded'
      const base = Math.min(cy + depth * 0.24, rearEdge)
      polygon(pavement, left, base, right, base, right, bottom - depth * 0.12, left, bottom)
      for (let i = -10; i <= 10; i++)
        line(cx + field * i * 0.028, base, cx + field * i * 0.069, bottom, '#aaa', 0.6)
      for (let i = 0; i < 4; i++)
        line(left, base + i * depth * 0.043, right, base + i * depth * 0.026, '#fff', i === 2 ? 2 : 0.8)
      // Slabs and piers frame a white street canyon, with a sunken crosswalk
      // and graphic shadows taken from the street-level archive perspectives.
      for (const side of [-1, 1]) {
        const X = (u: number) => cx + side * field * u
        for (let j = 0; j < 6; j++) {
          const u = 0.178 + j * 0.057,
            v = u + r.range(0.04, 0.092)
          const x = X(u),
            xx = X(v)
          const y = base - depth * (0.18 + j * 0.061 + r.range(0.02, 0.19))
          const b = base + depth * (u - 0.25) * 0.16
          const dark = (j + (side > 0 ? 1 : 0)) % 3 === 0
          polygon(dark ? '#474547' : '#fff', x, y, xx, y - 12, xx, b + 6, x, b)
          polygon(
            j % 2 ? '#08080b' : '#d8d6d4',
            xx,
            y - 12,
            xx + field * side * 0.014,
            y - 8,
            xx + field * side * 0.014,
            b,
            xx,
            b + 6,
          )
          line(x, b, x, y, '#373537')
          line(x, y, xx, y - 12, '#373537')
          for (let c = 1; c < 4; c++) {
            const ax = x + ((xx - x) * c) / 4
            line(ax, b, ax, y - 3 * c, dark ? '#aaa' : '#c0bfbe', 0.45)
          }
          for (let c = 1; c < 5; c++) {
            line(x, b - c * depth * 0.038, xx, b - c * depth * 0.038 + 6, '#69686b', 0.52)
          }
        }
        const x = X(0.39)
        line(x, base + depth * 0.06, x, base - depth * 0.17, '#1d1d20', 2)
        line(x, base - depth * 0.17, X(0.36), base - depth * 0.205, '#1d1d20', 1.4)
        line(X(0.36), base - depth * 0.205, X(0.343), base - depth * 0.205, '#1d1d20', 3.3)
      }
      const y = base + depth * 0.046
      polygon(
        '#141316',
        left,
        y,
        cx - field * 0.24,
        y,
        cx - field * 0.12,
        bottom - depth * 0.03,
        left,
        bottom - depth * 0.112,
      )
      for (let i = 0; i < 3; i++) line(left, y - 4 - i * 5, cx - field * 0.24, y - 4 - i * 5, '#161619', 0.87)
      for (let i = 0; i < 13; i++)
        line(left + field * i * 0.02, y - 15, left + field * i * 0.02, y, '#161619', 1.1)
      const x = cx - field * 0.444
      ctx.fillStyle = '#ce0336'
      ctx.fillRect(x, cy - depth * 0.18, field * 0.205, depth * 0.128)
      for (let i = 0; i < 19; i++) {
        const x = r.range(left, right),
          y = base + r.range(2, depth * 0.13),
          size = r.range(0.025, 0.081) * depth
        const c = i % 6 ? '#111' : '#d00139'
        line(x, y - size * 0.75, x + size * 0.04, y - size * 0.39, c, size * 0.25)
        for (const j of [-1, 1]) line(x, y - size * 0.46, x + j * size * 0.15, y, c, size * 0.085)
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(x, y - size * 0.91, size * 0.097, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  ctx.restore()
}
