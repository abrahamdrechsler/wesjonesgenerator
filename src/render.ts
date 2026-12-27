import { pickPart, silhouette, outline, type Selection, type Inspection } from './inspect.ts'
import { site } from './site.ts'
import { layout } from './grammar.ts'
import { drawCaptions, sheetLayout } from './sheet.ts'
import * as T from 'three'
import { construct } from './models.ts'
import { clamp, darkPaper, isDiagram, styles, type Study } from './studies.ts'
import { v, type Point } from './kit.ts'

export type Pose = { angle: number; tilt: number; zoom: number; x: number; y: number }
export const home = (view: number): Pose => ({
  angle: [-0.59, -0.65, 0, 0, 0, -0.63][view],
  tilt: [0.38, 0.13, 0, 0.078, Math.PI / 2, -0.54][view],
  zoom: 1,
  x: 0,
  y: 0,
})
function projection(s: Study, pose: Pose, center: T.Vector3, dist: number, perspective: boolean) {
  const section = s.view === 3,
    plan = s.view === 4
  const dir = new T.Vector3(
    Math.sin(pose.angle) * Math.cos(pose.tilt),
    -Math.cos(pose.angle) * Math.cos(pose.tilt),
    Math.sin(pose.tilt),
  )
  const right = new T.Vector3(Math.cos(pose.angle), Math.sin(pose.angle), 0)
  const up = new T.Vector3().crossVectors(dir, right)
  const pt = new T.Vector3()
  const cameraVec = new T.Vector3()
  const point = (a: T.Vector3) => {
    cameraVec.copy(a).sub(center)
    const depth = cameraVec.dot(dir)
    const scale = perspective ? dist / (dist - depth) : 1
    return pt.set(cameraVec.dot(right) * scale, cameraVec.dot(up) * scale, depth)
  }
  const clip: T.Plane[] = []
  if (section) {
    const normal = new T.Vector3(-Math.sin(pose.angle), Math.cos(pose.angle), 0)
    let cut = normal.dot(center)
    if (!s.model) {
      // Choose a plane through a room. Favour cuts that expose multiple
      // interiors and avoid slicing along a facade or through an empty yard.
      const spans = layout(s.seed, s.form)
        .wings.filter((a) => !a.service)
        .map((a) => ({
          depth: (normal.x * a.x + normal.y * a.y) * (1 + s.explode * 0.0056),
          half: (Math.abs(normal.x) * a.w + Math.abs(normal.y) * a.d) / 2,
          mass: (Math.abs(right.x) * a.w + Math.abs(right.y) * a.d) * Math.sqrt(a.floors),
        }))
      let best = -1
      for (const { depth } of spans) {
        const score = spans.reduce(
          (sum, a) => sum + a.mass * Math.max(0, 1 - Math.abs(depth - a.depth) / a.half),
          0,
        )
        if (score > best) {
          cut = depth
          best = score
        }
      }
    }
    clip.push(new T.Plane(normal, -cut))
  } else if (!s.model && plan) {
    const root = layout(s.seed, s.form).wings[0]
    clip.push(
      new T.Plane(
        new T.Vector3(0, 0, -1),
        root.lift +
          root.storey * (0.63 + ((layout(s.seed, s.form).program === 6 ? 0.36 : 0.55) * s.explode) / 100),
      ),
    )
  }
  return { dir, up, point, clip }
}

// Keep a preset's scale, center offset and background dimensions independent
// of the live orbit. A rotating section still needs a live clipping plane.
function fitDrawing(s: Study, geometry: T.BufferGeometry, perspective: boolean) {
  const obj = geometry.attributes.position
  const bounds = new T.Box3()
  geometry.computeBoundingBox()
  const center = geometry.boundingBox!.getCenter(new T.Vector3())
  const dist = geometry.boundingBox!.getSize(new T.Vector3()).length() * (perspective ? 1.47 : 3)
  const { clip, point } = projection(s, home(s.view), center, dist, perspective)
  const sample = new T.Vector3()
  for (let i = 0; i < obj.count; i++) {
    sample.fromBufferAttribute(obj, i)
    if (!s.model && clip.length && clip[0].distanceToPoint(sample) < -0.025) continue
    bounds.expandByPoint(point(sample))
  }
  const dim = bounds.getSize(new T.Vector3()),
    mid = bounds.getCenter(new T.Vector3())
  return { view: s.view, center, dist, mid, dim }
}
// Use the same shear for the cast shadow and the site's rear edge.
const shadowX = 0.45,
  shadowY = 0.44
function siteLimits(geometry: T.BufferGeometry, center: T.Vector3, pose: Pose, shadow: boolean) {
  const vertices = geometry.attributes.position
  const dx = Math.sin(pose.angle),
    dy = -Math.cos(pose.angle)
  const cast = shadow ? shadowX * dx + shadowY * dy : 0
  let back = 0,
    front = 0
  for (let i = 0; i < vertices.count; i++) {
    const depth = dx * (vertices.getX(i) - center.x) + dy * (vertices.getY(i) - center.y)
    const end = depth + cast * vertices.getZ(i)
    back = Math.min(back, depth, end)
    front = Math.max(front, depth, end)
  }
  return { back, front }
}
export class Draft {
  private frame?: ReturnType<typeof fitDrawing>
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  key = ''
  private spread?: number
  model?: ReturnType<typeof construct>
  shadow?: T.Mesh
  private camera?: T.Camera
  private clip: T.Plane[] = []
  private mask?: HTMLCanvasElement
  info?: Inspection
  pick(x: number, y: number, prev?: Selection) {
    if (!this.camera || !this.model) return
    return pickPart(this.model.face, this.model.parts, this.camera, this.clip, x, y, prev)
  }
  constructor(renderer?: T.WebGLRenderer) {
    this.renderer =
      renderer ?? new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true })
    this.renderer.localClippingEnabled = true
  }
  clear() {
    this.scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line) {
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    this.scene.clear()
    this.frame = undefined
  }
  destroy() {
    this.clear()
    this.renderer.dispose()
  }
  capture(canvas: HTMLCanvasElement, ratio: number) {
    if (!this.frame) throw new Error('The drawing is still loading')
    return { width: canvas.clientWidth, height: canvas.clientHeight, ratio, frame: this.frame }
  }
  draw(
    canvas: HTMLCanvasElement,
    s: Study,
    pose: Pose,
    labels: boolean,
    exported: boolean | ReturnType<Draft['capture']> = false,
    selected?: Selection,
  ) {
    const key = JSON.stringify([s.form, s.seed, s.explode, s.style, s.model])
    if (key !== this.key || this.spread !== s.spread) {
      // A moving crane, shutter or deck must not move the camera along with it.
      const frame = key === this.key ? this.frame : undefined
      this.clear()
      this.frame = frame
      this.spread = s.spread
      this.model = construct(s)
      this.scene.add(this.model.group)
      const sh = new T.Mesh(
        this.model.face.geometry,
        new T.MeshBasicMaterial({ color: styles[s.style].dark, side: T.DoubleSide }),
      )
      sh.matrixAutoUpdate = false
      sh.matrix.set(1, 0, shadowX, 0, 0, 1, shadowY, 0, 0, 0, 0, -0.03, 0, 0, 0, 1)
      sh.frustumCulled = false
      this.scene.add(sh)
      this.shadow = sh
      this.key = key
    }
    const { face, group } = this.model!
    const pen = canvas.getContext('2d')!
    const print = typeof exported === 'object' ? exported : undefined
    const W = print?.width ?? canvas.clientWidth,
      H = print?.height ?? canvas.clientHeight
    if (W < 5 || H < 5) return
    const small = W < 730,
      ratio = print?.ratio ?? (exported ? 3 : Math.min(2.5, Math.max(1.5, devicePixelRatio)))
    const w = Math.round(W * ratio),
      h = Math.round(H * ratio)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    if (this.renderer.domElement.width !== w || this.renderer.domElement.height !== h)
      this.renderer.setSize(w, h, false)
    pen.setTransform(ratio, 0, 0, ratio, 0, 0)
    const p = styles[s.style]
    pen.fillStyle = p.paper
    pen.fillRect(0, 0, W, H)
    const sheet = exported ? sheetLayout(W, H, labels) : undefined
    if (sheet) {
      pen.save()
      pen.translate(sheet.left, sheet.top)
      pen.scale(sheet.scale, sheet.scale)
      // Even off-screen targets and overlong leaders stay inside the plate.
      pen.beginPath()
      pen.rect(0, 0, W, H)
      pen.clip()
    }
    const section = s.view === 3
    const perspective = s.view === 1 || (!s.model && section)
    const plan = s.view === 4
    const showShadow = !section && !plan && pose.tilt > 0.045 && ![9, 11, 15].includes(s.style) && !s.explode
    this.shadow!.visible = showShadow
    if (!print && (!this.frame || this.frame.view !== s.view))
      this.frame = fitDrawing(s, face.geometry, perspective)
    const { center, dist, dim, mid } = print?.frame ?? this.frame!
    const { dir, up, point, clip } = projection(s, pose, center, dist, perspective)
    const activeH = H - (small ? 115 : 0)
    const f =
      Math.min(
        (W * (small ? 0.89 : !s.model ? 0.726 : 0.66)) / dim.x,
        (activeH * (labels ? 0.694 : !s.model ? 0.807 : 0.78)) / dim.y,
      ) * pose.zoom
    const cx = W / 2 + pose.x,
      cy = H * 0.5 + pose.y + (small ? 15 : 0)
    const px = cx - mid.x * f,
      py = cy + mid.y * f
    const half = W / (2 * f),
      alt = H / (2 * f)
    const camera = perspective
      ? new T.PerspectiveCamera((2 * Math.atan(alt / dist) * 180) / Math.PI, W / H, dist * 0.04, dist * 3)
      : new T.OrthographicCamera(-half, half, alt, -alt, 0.01, dist * 3)
    camera.up.copy(up)
    camera.position.copy(center).addScaledVector(dir, dist)
    camera.lookAt(center)
    camera.setViewOffset(W, H, W / 2 - px, H / 2 - py, W, H)
    camera.updateProjectionMatrix()
    group.children.forEach((o) => {
      ;(o as T.Mesh<T.BufferGeometry, T.Material>).material.clippingPlanes = clip
    })
    const notes =
      clip.length > 0
        ? this.model!.notes.filter((n) => clip[0].distanceToPoint(v(n.point)) > -0.4)
        : this.model!.notes
    const width = f * dim.x,
      height = f * dim.y
    const rx = Math.min(Math.max(width * 0.644, height * 0.67), W * 0.436 * pose.zoom),
      ry = Math.min(Math.max(height * 0.575, width * 0.22), activeH * 0.386 * pose.zoom)
    if (!isDiagram(s.style)) {
      const { back, front } = siteLimits(face.geometry, center, pose, showShadow)
      const dx = Math.sin(pose.angle),
        dy = -Math.cos(pose.angle)
      // Camera-aligned distances along the ground, in model units.
      const floor = (across: number, depth: number) =>
        project([center.x + dx * depth - dy * across, center.y + dy * depth + dx * across, 0])
      const extent = Math.max(dim.x, dim.y)
      const rear = floor(0, back - extent * 0.14).y
      const ground = { floor, rear, back, front, extent, perspective, center }
      site(pen, s, W, H, cx, cy, width, height, f, project, pose.tilt, ground)
    } else {
      pen.save()
      pen.translate(cx, cy + height * 0.031)
      pen.rotate(s.style === 4 ? 0.23 : s.style === 1 ? 0 : -0.245)
      pen.fillStyle = p.field
      if (s.style === 2) {
        pen.beginPath()
        pen.moveTo(-rx, -ry)
        pen.lineTo(rx, -ry * 0.5)
        pen.lineTo(rx * 0.91, ry * 0.51)
        pen.lineTo(rx * 0.18, ry * 0.41)
        pen.lineTo(rx * 0.22, ry)
        pen.lineTo(-rx, ry)
        pen.fill()
      } else if (s.style === 1 || s.style === 5) {
        pen.fillRect(-rx, -ry, rx * 2, ry * 1.69)
        if (s.style === 5) {
          pen.strokeStyle = '#92aaaf'
          pen.lineWidth = 0.5
          for (let i = 1; i < 20; i++) {
            pen.beginPath()
            pen.moveTo(-rx + (rx * i) / 10, -ry)
            pen.lineTo(-rx + (rx * i) / 10, ry * 0.69)
            pen.stroke()
          }
        }
      } else if (s.style !== 3) {
        pen.beginPath()
        pen.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
        pen.fill()
      }
      pen.restore()
    }
    this.renderer.render(this.scene, camera)
    pen.drawImage(this.renderer.domElement, 0, 0, W, H)
    function project(a: Point) {
      const q = point(v(a))
      return { x: px + q.x * f, y: py - q.y * f }
    }
    const accent = darkPaper(s.style) ? '#5be3ff' : '#124ff5'
    let activePin: { x: number; y: number; id: number; side: number } | undefined
    if (!exported) {
      this.camera = camera
      this.clip = clip
      this.info = undefined
      const part = selected && this.model!.parts[selected.index]
      if (selected && part && selected.vertex + 2 < part.count) {
        const shape = silhouette(face.geometry, part, selected, clip, project)
        this.info = { part, area: shape.area, index: selected.index, number: selected.number }
        this.mask ??= document.createElement('canvas')
        if (outline(pen, this.mask, shape, accent, W, H, ratio)) {
          const { x, y } = shape.anchor
          activePin = { x, y, id: selected.number, side: y < cy ? 1 : -1 }
        }
      }
    }
    pen.strokeStyle = darkPaper(s.style) ? '#faf9f5' : p.dark
    pen.fillStyle = darkPaper(s.style) ? '#faf9f5' : p.dark
    if (labels || activePin) {
      const pins = (labels ? notes : []).map((a, i) => ({ ...project(a.point), id: i + 1, side: a.side }))
      if (section || plan || Math.abs(pose.angle - home(s.view).angle) > 0.3) {
        for (const pin of pins) pin.side = pin.y < cy ? 1 : -1
      }
      if (activePin) pins.push(activePin)
      const radius = small ? 10 : 13
      const markers: { id: number; endX: number; endY: number }[] = []
      for (const side of [1, -1]) {
        const row = pins.filter((p) => p.side === side).sort((a, b) => a.x - b.x)
        let last = -99
        row.forEach(({ x, y, id }, i) => {
          const dx = (x - cx) / width
          const inset = sheet ? radius + 7 : side === 1 && !small ? Math.min(W * 0.24, 248) : 23
          const endX = clamp(
            x + (dx > 0.1 ? 1 : dx < -0.1 ? -1 : side) * Math.min(width * 0.11, 90),
            Math.max(last + radius * 2.5, inset),
            W - inset - (row.length - i - 1) * radius * 2.5,
          )
          const endY = sheet
            ? side === 1
              ? radius + 7
              : H - radius - 7
            : clamp(
                cy -
                  side * (height * 0.48 + clamp(activeH * 0.066, 25, 65)) +
                  clamp(-dx * height * 0.24, -34, 34),
                small ? 89 : H * 0.067,
                H - (small ? (selected ? 96 : 37) : H * 0.063),
              )
          last = endX
          markers.push({ id, endX, endY })
          const active = id === activePin?.id
          pen.save()
          if (active) pen.strokeStyle = pen.fillStyle = accent
          pen.lineWidth = small ? 1 : 1.25
          pen.beginPath()
          pen.moveTo(x, y)
          pen.lineTo(endX, endY)
          pen.stroke()
          pen.beginPath()
          pen.arc(x, y, small ? 1.65 : 2.15, 0, Math.PI * 2)
          pen.fill()
          pen.restore()
        })
      }
      // Draw all marker faces last so a crossing leader cannot strike out a number.
      for (const { id, endX, endY } of markers) {
        const active = id === activePin?.id
        pen.save()
        if (active) {
          pen.fillStyle = accent
          pen.beginPath()
          pen.arc(endX, endY, radius + 2, 0, Math.PI * 2)
          pen.fill()
          pen.strokeStyle = p.paper
          pen.lineWidth = 1.5
          pen.stroke()
        } else if (s.style !== 3) {
          pen.lineWidth = s.style === 2 ? 1 : 2.05
          pen.fillStyle = p.paper
          pen.beginPath()
          pen.arc(endX, endY, radius, 0, Math.PI * 2)
          pen.fill()
          pen.stroke()
        } else {
          pen.fillStyle = p.paper
          pen.fillRect(endX - 9, endY - 10, 18, 20)
        }
        pen.fillStyle = active
          ? darkPaper(s.style)
            ? '#102134'
            : '#fff'
          : darkPaper(s.style)
            ? '#faf9f5'
            : p.dark
        pen.font = 'bold ' + (small ? 12 : 15) + 'px Arial'
        pen.textAlign = 'center'
        pen.textBaseline = 'middle'
        pen.fillText(String(id), endX, endY + 0.85)
        pen.restore()
      }
    }
    if (sheet) {
      pen.restore()
      drawCaptions(pen, sheet, s, labels ? notes : [])
    }
    return notes
  }
}
