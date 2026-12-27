import * as T from 'three'
import type { Part, Point } from './kit.ts'

export type Selection = { index: number; number: number; vertex: number; weights: T.Vector3 }
export type Inspection = { part: Part; area: number; index: number; number: number }

export function pickPart(
  face: T.Mesh,
  parts: Part[],
  camera: T.Camera,
  clip: T.Plane[],
  x: number,
  y: number,
  prev?: Selection,
): Selection | undefined {
  const ray = new T.Raycaster()
  ray.setFromCamera(new T.Vector2(2 * x - 1, 1 - 2 * y), camera)
  const hit = ray
    .intersectObject(face, false)
    .find((h) => clip.every((p) => p.distanceToPoint(h.point) >= -1e-6))
  if (hit?.faceIndex == null || !hit.barycoord) return
  const vertex = hit.faceIndex * 3
  const index = parts.findIndex((p) => vertex >= p.start && vertex < p.start + p.count)
  if (index < 0) return
  let number = 10 + Math.floor(Math.random() * 90)
  if (prev?.index === index) number = prev.number
  else if (number === prev?.number) number = number === 99 ? 10 : number + 1
  // A position on a particular triangle follows even a rotating or telescoping piece.
  return { index, number, vertex: vertex - parts[index].start, weights: hit.barycoord }
}
function section(vertices: T.Vector3[], plane: T.Plane) {
  const kept: T.Vector3[] = []
  let a = vertices.at(-1)!
  for (const b of vertices) {
    const da = plane.distanceToPoint(a),
      db = plane.distanceToPoint(b)
    if (da < 0 !== db < 0) kept.push(a.clone().lerp(b, da / (da - db)))
    if (db >= 0) kept.push(b)
    a = b
  }
  return kept
}
export function silhouette(
  geometry: T.BufferGeometry,
  part: Part,
  sel: Selection,
  clip: T.Plane[],
  project: (a: Point) => { x: number; y: number },
) {
  const pos = geometry.attributes.position
  const tri = new T.Triangle(),
    vertices = [tri.a, tri.b, tri.c]
  const anchor = new T.Vector3()
  for (let i = 0; i < 3; i++)
    anchor.addScaledVector(
      tri.a.fromBufferAttribute(pos, part.start + sel.vertex + i),
      sel.weights.getComponent(i),
    )
  const polygons: { x: number; y: number }[][] = []
  const bounds = new T.Box2()
  let area = 0
  for (let i = part.start; i < part.start + part.count; i += 3) {
    vertices.forEach((p, j) => p.fromBufferAttribute(pos, i + j))
    area += tri.getArea()
    const visible = clip.length ? section(vertices, clip[0]) : vertices
    if (!visible.length) continue
    if (clip.some((p) => p.distanceToPoint(anchor) < 0)) anchor.copy(visible[0])
    const pts = visible.map((p) => project(p.toArray()))
    for (const q of pts) bounds.expandByPoint(new T.Vector2(q.x, q.y))
    // Consistent winding gives a union when filling the path, including the back faces.
    const [a, b, c] = pts
    if ((b.x - a.x) * (c.y - a.y) < (b.y - a.y) * (c.x - a.x)) pts.reverse()
    polygons.push(pts)
  }
  return { bounds, polygons, area, anchor: project(anchor.toArray()) }
}
export function outline(
  pen: CanvasRenderingContext2D,
  mask: HTMLCanvasElement,
  shape: ReturnType<typeof silhouette>,
  color: string,
  W: number,
  H: number,
  ratio: number,
) {
  const { bounds, polygons } = shape
  if (bounds.isEmpty()) return false
  const x = Math.max(0, Math.floor(bounds.min.x) - 5),
    y = Math.max(0, Math.floor(bounds.min.y) - 5)
  const w = Math.min(W, Math.ceil(bounds.max.x) + 5) - x,
    h = Math.min(H, Math.ceil(bounds.max.y) + 5) - y
  if (w <= 0 || h <= 0) return false
  const path = new Path2D()
  for (const pts of polygons) {
    path.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) path.lineTo(pts[i].x, pts[i].y)
    path.closePath()
  }
  // Remove interior triangle seams from the stroke before applying the glow.
  mask.width = Math.ceil(w * ratio)
  mask.height = Math.ceil(h * ratio)
  const ctx = mask.getContext('2d')!
  ctx.setTransform(ratio, 0, 0, ratio, -x * ratio, -y * ratio)
  ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  ctx.strokeStyle = color
  ctx.stroke(path)
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fill(path)
  pen.save()
  pen.fillStyle = color + '35'
  pen.fill(path)
  pen.shadowColor = color
  pen.shadowBlur = 9 * ratio
  pen.drawImage(mask, x, y, mask.width / ratio, mask.height / ratio)
  pen.restore()
  return true
}

// A library selection follows the first triangle as the assembly deploys.
export function selectRole(parts: Part[], role: string): Selection | undefined {
  const index = parts.findIndex((p) => p.role === role)
  if (index < 0) return
  return {
    index,
    number: 10 + Math.floor(Math.random() * 90),
    vertex: 0,
    weights: new T.Vector3(1 / 3, 1 / 3, 1 / 3),
  }
}
