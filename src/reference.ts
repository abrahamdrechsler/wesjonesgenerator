import { clamp, type Block, type Model } from './studies.ts'
export type Sample = { url: string; aspect: number; roof: number; bands: number }
export async function sample(src: Blob): Promise<Sample> {
  const image = await createImageBitmap(src)
  const canvas = document.createElement('canvas')
  const f = Math.min(1, 1200 / Math.max(image.width, image.height))
  canvas.width = Math.round(image.width * f)
  canvas.height = Math.round(image.height * f)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  const url = canvas.toDataURL('image/jpeg', 0.82)
  // Estimate a silhouette against the top corners, then look for strong floor lines.
  const size = 100
  canvas.width = canvas.height = size
  ctx.drawImage(image, 0, 0, size, size)
  image.close()
  const pixels = ctx.getImageData(0, 0, size, size).data
  function diff(a: number, b: number) {
    return (
      (Math.abs(pixels[a] - pixels[b]) +
        Math.abs(pixels[a + 1] - pixels[b + 1]) +
        Math.abs(pixels[a + 2] - pixels[b + 2])) /
      3
    )
  }
  const rows: number[] = [],
    heights: number[] = []
  let x0 = 99,
    x1 = 0,
    y0 = 99
  for (let x = 0; x < 100; x++) {
    let first = 92
    for (let y = 1; y < 92; y++) {
      const i = (y * size + x) * 4
      if ((diff(i, x < 50 ? 0 : 396) > 49 && diff(i, i + 400) > 0) || diff(i, x < 50 ? 0 : 396) > 75)
        first = Math.min(first, y)
      rows[y] = (rows[y] || 0) + diff(i, i - 400) / 100
    }
    if (first < 68) {
      x0 = Math.min(x, x0)
      x1 = Math.max(x, x1)
      y0 = Math.min(first, y0)
    }
    heights.push(first)
  }
  if (x1 - x0 < 12) {
    x0 = 0
    x1 = 99
    y0 = 8
  }
  let bands = 0,
    last = 0
  for (let i = y0 + 5; i < 86; i++)
    if (rows[i] > 13 && rows[i] > rows[i - 1] && rows[i] > rows[i + 1] && i - last > 8) {
      last = i
      bands++
    }
  const at = (t: number) => heights[Math.round(x0 + (x1 - x0) * t)]
  return {
    url,
    aspect: (((x1 - x0) / (92 - y0)) * image.width) / image.height,
    roof: Math.min(at(0.22), at(0.78)) - at(0.5),
    bands,
  }
}
export function estimate(brief: string, photos: Sample[]): Model {
  const text = brief.toLowerCase()
  const blocks: Block[] = []
  const add = (
    kind: Block['kind'],
    label: string,
    x: number,
    y: number,
    base: number,
    w: number,
    d: number,
    h: number,
    accent = false,
  ) => blocks.push({ kind, label, x, y, base, w, d, h, accent })
  const avg = (key: 'aspect' | 'roof' | 'bands', fallback: number) =>
    photos.length ? photos.reduce((a, b) => a + b[key], 0) / photos.length : fallback
  const names = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
  const height = text
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g, (v) => String(names.indexOf(v)))
    .match(/(\d+)[ -]*(?:stor(?:e?y|ies|eys)|floor|level)/)
  const tall = /tower|high.rise|skyscraper|tall/.test(text)
  const count = clamp(
    height
      ? Number(height[1])
      : tall
        ? 7
        : /cabin|bungalow|pavilion|house|barn|shed/.test(text)
          ? 1
          : Math.round(avg('bands', 4) * 0.53) || 1,
    1,
    12,
  )
  const raised = /stilt|pilotis|raised|elevated|farnsworth/.test(text)
  const pitched = !/flat/.test(text) && (/gabl|pitch|barn|cabin|a-frame/.test(text) || avg('roof', 0) > 12)
  const kind = /glass|glaz|window|farnsworth/.test(text)
    ? 'glazed'
    : /brick|concrete|solid/.test(text)
      ? 'solid'
      : /steel|metal|industrial|warehouse|shed/.test(text)
        ? 'ribbed'
        : 'glazed'
  const h = clamp(15 / count, 1.25, 3.3),
    w =
      clamp(avg('aspect', tall ? 0.46 : 2.4) * count * h, 4, 15) *
      (/wide|long|horizont/.test(text) ? 1.26 : 1)
  const d = clamp(w * 0.57, 3, 7),
    b = raised ? 1.4 : 0.18
  if (/farnsworth/.test(text)) {
    add('glazed', 'Glass enclosure', 1.4, 0, 1.31, 10.8, 5.4, 2.23)
    add('legs', 'Steel columns', 0, 0, 0, 11.78, 5.92, 3.7)
    add('deck', 'Roof plane', 0, 0, 3.54, 14.4, 5.96, 0.26)
    add('deck', 'Main platform', 0, 0, 1.05, 14.4, 5.96, 0.26, true)
    add('deck', 'Lower terrace', -2.1, -4.78, 0.49, 9.8, 3.59, 0.19)
    add('stair', 'Garden steps', -5.4, -7.25, 0, 2.35, 1.35, 0.68, true)
    add('stair', 'Porch steps', -5.4, -3.61, 0.68, 2.35, 1.26, 0.63, true)
    add('legs', 'Terrace columns', -2.1, -4.78, 0, 8.52, 3.28, 0.49)
  } else if (/fallingwater|falling water/.test(text)) {
    add('core', 'Stone chimney', -1, 1, 0, 2, 3, 9, true)
    for (let i = 0; i < 3; i++) {
      add('deck', 'Cantilever', i * 1.7 - 1.8, i * 0.9, i * 2.29 + 1, 13 - i * 2.3, 6, 0.43, true)
      add('glazed', 'Living floor', i * 0.9, i * 0.9 + 0.85, i * 2.29 + 1.43, 7.6 - i, 4.1, 1.86)
    }
    add('deck', 'Roof', 1.44, 2.6, 7.86, 7.6, 4.8, 0.33)
  } else {
    if (raised) add('legs', 'Pilotis', 0, 0, 0, w * 0.87, d * 0.87, b)
    for (let i = 0; i < count; i++) {
      const x = /cantilever|offset|stack/.test(text) ? (i % 2) * w * 0.22 : 0
      add('deck', 'Floor plate', x, 0, b + i * h - 0.17, w + 0.64, d + 0.72, 0.18, i === 0)
      add(
        /round|cylind|silo|circular/.test(text) ? 'drum' : kind,
        'Main volume',
        x,
        0,
        b + i * h,
        w,
        d,
        h - 0.18,
      )
    }
    add(
      pitched ? 'gable' : 'deck',
      'Roof',
      blocks.at(-1)!.x,
      0,
      b + count * h - 0.18,
      w + 0.66,
      d + 0.72,
      pitched ? h * 0.68 : 0.24,
      true,
    )
    if (/chimney|core|lift|service|vent|mechanical/.test(text))
      add('core', 'Service shaft', -w * 0.4, d * 0.39, 0, 1.28, 1.54, count * h + b + 1.1, true)
    if (/wing|l.shap/.test(text)) add('ribbed', 'Side wing', w * 0.38, -d * 0.93, 0, w * 0.29, d * 0.86, h)
    if (raised || /porch|terrace|deck|balcon/.test(text)) {
      add('deck', 'Terrace', 0, -d * 0.5 - 1, b - 0.18, w * 0.81, 2, 0.18, true)
      if (raised) add('stair', 'Entry stair', -w * 0.19, -d * 0.5 - 3.25, 0, Math.min(w * 0.36, 2.05), 2.5, b)
    }
  }
  const title = brief.split(/[.,\n]/)[0].trim()
  return {
    title: title.length > 32 ? title.slice(0, 30).replace(/\s+\S*$/, '') + '…' : title || 'Photo study',
    blocks,
  }
}
