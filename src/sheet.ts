import type { Note } from './kit.ts'
import { identity } from './grammar.ts'
import { darkPaper, styles, views, type Study } from './studies.ts'

// Work in logical pixels. The same layout applies at PNG and GIF resolutions.
// Keep the entire camera frame, with the paper outside it reserved for type.
export function sheetLayout(w: number, h: number, labels: boolean) {
  const narrow = w < 730
  const unit = narrow ? Math.min(w / 480, h / 520) : Math.min(w / 1000, h / 660, 1.6)
  const top = (narrow ? (labels ? 100 : 54) : 78) * unit
  const bottom = h - (narrow ? 38 : 54) * unit
  const scale = (bottom - top) / h
  return { w, h, narrow, unit, top, bottom, scale, left: (w * (1 - scale)) / 2 }
}

export function drawCaptions(
  ctx: CanvasRenderingContext2D,
  sheet: ReturnType<typeof sheetLayout>,
  s: Study,
  notes: Note[],
) {
  const { w, h, narrow, unit: u, top, bottom } = sheet
  const inset = (narrow ? 18 : 34) * u
  const inner = w - 2 * inset
  const ink = darkPaper(s.style) ? '#faf9f5' : styles[s.style].dark
  ctx.save()
  ctx.fillStyle = ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold ' + (narrow ? 25 : 30) * u + 'px "Inter Variable", Arial'
  const keyStart = narrow ? inset : inset + inner * 0.36
  const keyWidth = w - inset - keyStart
  const titleWidth = narrow || !notes.length ? inner : keyStart - inset - 18 * u
  ctx.fillText(
    s.model?.title || identity(s.seed, s.form).title,
    inset,
    narrow ? 27 * u : top * 0.5,
    titleWidth,
  )
  const columns = Math.min(notes.length, narrow ? 2 : 3)
  const pitch = keyWidth / Math.max(1, columns)
  const row = (narrow ? 17 : 21) * u
  ctx.font = (narrow ? 12 : 13) * u + 'px "IBM Plex Mono", monospace'
  notes.forEach(({ name }, i) => {
    const y =
      (narrow ? 48 * u : top / 2 - ((Math.ceil(notes.length / columns) - 1) * row) / 2) +
      Math.floor(i / columns) * row
    ctx.fillText(i + 1 + '. ' + name, keyStart + (i % columns) * pitch, y, pitch - 9 * u)
  })
  ctx.font = (narrow ? 11 : 14) * u + 'px "IBM Plex Mono", monospace'
  const line = (bottom + h) / 2
  const textWidth = inner * 0.48
  ctx.fillText(
    views[s.view].toUpperCase() + '   /   ' + styles[s.style].name.toUpperCase(),
    inset,
    line,
    textWidth,
  )
  ctx.textAlign = 'right'
  ctx.fillText('WJA GENERATOR' + (!s.model ? '   /   ' + s.seed : ''), w - inset, line, textWidth)
  ctx.restore()
}
