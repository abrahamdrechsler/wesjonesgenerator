// Load the encoder with the page. An open tab must still export after a new
// deployment replaces the previous build's hashed assets.
import { GIFEncoder, applyPalette, quantize } from 'gifenc'
import { Draft, type Pose } from './render.ts'
import type { Study } from './studies.ts'

export const cycleMs = 8000
export function deployAngle(spread: number, returning: boolean) {
  const angle = Math.acos(1 - spread / 50)
  return returning ? 2 * Math.PI - angle : angle
}
export function deployment(angle: number) {
  return Math.round(50 * (1 - Math.cos(angle)))
}

export function printPNG(
  engine: Draft,
  source: HTMLCanvasElement,
  study: Study,
  pose: Pose,
  labels: boolean,
) {
  const out = document.createElement('canvas')
  engine.draw(out, study, pose, labels, engine.capture(source, 3))
  return new Promise<Blob>((resolve, reject) =>
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'),
  )
}

export async function printGIF(
  engine: Draft,
  source: HTMLCanvasElement,
  study: Study,
  pose: Pose,
  labels: boolean,
  returning: boolean,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  // Snapshot before any asynchronous work. The active drawing can keep playing,
  // move or be resized without affecting the print or its fitted camera.
  const view = engine.capture(source, Math.min(2.5, 1024 / Math.max(source.clientWidth, source.clientHeight)))
  const start = deployAngle(study.spread, returning)
  const gif = GIFEncoder()
  const out = document.createElement('canvas')
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Could not create the GIF canvas. Reload this tab and retry.')
  // Keep the live camera and model separate without allocating another WebGL context.
  const printer = new Draft(engine.renderer)
  const steps = 100
  let palette: number[][] | undefined
  let previous: Uint8Array | undefined
  let firstFrame: Uint8Array | undefined
  let delta: Uint8Array | undefined
  let stage = 'draw the first frame'
  try {
    for (let i = 0; i <= steps; i++) {
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
      let frame: Uint8Array
      if (i === steps && firstFrame) {
        frame = firstFrame
      } else {
        const spread = deployment(start + (2 * Math.PI * i) / steps)
        stage = 'draw frame ' + (i + 1)
        if (engine.renderer.getContext().isContextLost()) throw new Error('Graphics context lost')
        printer.draw(out, { ...study, spread }, pose, labels, view)
        const pixels = ctx.getImageData(0, 0, out.width, out.height).data
        stage = 'encode frame ' + (i + 1)
        palette ??= quantize(pixels, 255)
        frame = applyPalette(pixels, palette)
        firstFrame ??= frame
      }
      if (!palette) throw new Error('No GIF palette')
      // One global palette keeps printed textures stable. Preserve unchanged
      // pixels from the preceding frame with a reserved transparent index.
      delta ??= new Uint8Array(frame.length)
      if (previous) {
        for (let j = 0; j < frame.length; j++) delta[j] = frame[j] === previous[j] ? palette.length : frame[j]
      }
      gif.writeFrame(previous ? delta : frame, out.width, out.height, {
        palette: i === 0 ? [...palette, [0, 0, 0]] : undefined,
        transparent: i > 0,
        transparentIndex: palette.length,
        dispose: 1,
        delay: (cycleMs / steps) * (i === 0 || i === steps ? 0.5 : 1),
        repeat: -1, // Play the encoded timeline once.
      })
      previous = frame
      progress(Math.round((i * 100) / steps))
      if (i < steps) await new Promise<void>((resolve) => setTimeout(resolve, 0))
    }
    stage = 'assemble the GIF file'
    gif.finish()
    // Store two complete cycles so viewers that ignore repeat counts also
    // play 16 seconds. Share the GIF header, global palette and trailer.
    const bytes = gif.bytesView()
    const colors = 2 << (bytes[10] & 7)
    const frames = bytes.subarray(13 + 3 * colors, bytes.length - 1)
    return new Blob([bytes.subarray(0, -1), frames, bytes.subarray(-1)], { type: 'image/gif' })
  } catch (error) {
    if (signal.aborted) throw error
    throw new Error('Could not ' + stage + '. Reload this tab and retry.', { cause: error })
  } finally {
    printer.clear()
    out.width = out.height = 0
  }
}
