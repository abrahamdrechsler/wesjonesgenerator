import type { Role } from './catalog.ts'
import * as T from 'three'
import { darkPaper, styles } from './studies.ts'

export type Point = [number, number, number]
export type Finish = 'paint' | 'steel' | 'ink' | 'glass' | 'trim' | 'accent' | 'gray' | 'void' | 'light'
export type Part = {
  role: Role
  assembly: string
  finish: Finish
  kind: 'box' | 'beam' | 'tube' | 'profile' | 'duct'
  size: Point
  start: number
  count: number
}
export type Note = { name: string; point: Point; side: number }
export const v = (a: Point) => new T.Vector3(...a)
const cube = new T.BoxGeometry()
const edges = new T.EdgesGeometry(cube)
const cylinder = new T.CylinderGeometry(1, 1, 1, 36)
const yAxis = new T.Vector3(0, 1, 0)
const zAxis = new T.Vector3(0, 0, 1)
function geometry(pos: number[], col: number[]) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  return g
}
export class Kit {
  // Each solid owns one contiguous range of vertices in the batched mesh.
  // The order survives local transforms, explosion and mechanism movement.
  parts: Part[] = []
  assembly = ''
  faces: number[] = []
  colors: number[] = []
  lines: number[] = []
  inks: number[] = []
  guides: number[] = []
  notes: Note[] = []
  palette: Record<Finish, T.Color>
  matrix = new T.Matrix4()
  style: number
  constructor(index: number) {
    this.style = index
    const p = styles[index]
    this.palette = {
      paint: new T.Color(p.white),
      steel: new T.Color(p.shade).lerp(new T.Color(p.white), 0.53),
      gray: new T.Color(p.shade),
      ink: new T.Color(p.dark),
      void: new T.Color('#080909'),
      light: new T.Color(p.white),
      glass: new T.Color(p.glass),
      trim: new T.Color(p.dark).lerp(new T.Color(p.shade), 0.23),
      accent: new T.Color(p.accent),
    }
  }
  // Local X runs along each bay. Detail geometry and its leaders turn together.
  local(x: number, y: number, z: number, turn: boolean, fn: () => void) {
    const marks = [this.faces.length, this.lines.length, this.guides.length, this.notes.length]
    fn()
    const transform = (a: number[], i: number) => {
      const u = a[i],
        v = a[i + 1]
      a[i] = x + (turn ? -v : u)
      a[i + 1] = y + (turn ? u : v)
      a[i + 2] += z
    }
    ;[this.faces, this.lines, this.guides].forEach((arr, j) => {
      for (let i = marks[j]; i < arr.length; i += 3) transform(arr, i)
    })
    for (let i = marks[3]; i < this.notes.length; i++) transform(this.notes[i].point, 0)
  }
  // Fold a convex section along local Y. Only the silhouette and fold lines are inked.
  fold(role: Role, profile: number[][], front: number, back: number, c: Finish) {
    const points = profile.map(([x, z]) => new T.Vector2(x, z))
    const g = new T.ExtrudeGeometry(new T.Shape(points), { depth: back - front, bevelEnabled: false })
    this.matrix.makeRotationX(-Math.PI / 2)
    this.matrix.setPosition(0, front, 0)
    g.scale(1, -1, 1)
    // Correct the reflected winding to keep section cuts opaque.
    const a = g.attributes.position
    for (let i = 0; i < a.count; i += 3) {
      const p = new T.Vector3().fromBufferAttribute(a, i)
      a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1))
      a.setXYZ(i + 1, p.x, p.y, p.z)
    }
    g.computeVertexNormals()
    g.computeBoundingBox()
    const { x, y } = g.boundingBox!.getSize(new T.Vector3())
    this.shape(g, c, false, role, 'profile', [Math.abs(back - front), x, y])
    g.dispose()
    profile.forEach(([x, z], i) => {
      const [u, h] = profile[(i + 1) % profile.length]
      for (const yy of [front, back]) this.line([x, yy, z], [u, yy, h])
      this.line([x, front, z], [x, back, z])
    })
  }
  note(name: string, point: Point, side = 1) {
    this.notes.push({ name, point, side })
  }
  guide(a: Point, b: Point) {
    this.guides.push(...a, ...b)
  }
  line(a: Point, b: Point, c: Finish = 'ink') {
    this.lines.push(...a, ...b)
    const col = this.palette[c]
    this.inks.push(col.r, col.g, col.b, col.r, col.g, col.b)
  }
  private shape(
    g: T.BufferGeometry,
    c: Finish,
    outline: boolean,
    role: Role,
    kind: Part['kind'],
    size: Point,
  ) {
    const pos = g.attributes.position,
      nor = g.attributes.normal,
      idx = g.index
    const p = new T.Vector3(),
      n = new T.Vector3(),
      base = this.palette[c]
    this.parts.push({
      role,
      assembly: this.assembly,
      kind,
      size,
      finish: c,
      start: this.faces.length / 3,
      count: idx ? idx.count : pos.count,
    })
    const norm = new T.Matrix3().getNormalMatrix(this.matrix)
    for (let i = 0; i < (idx ? idx.count : pos.count); i++) {
      const j = idx ? idx.getX(i) : i
      p.fromBufferAttribute(pos, j).applyMatrix4(this.matrix)
      n.fromBufferAttribute(nor, j).applyMatrix3(norm).normalize()
      this.faces.push(p.x, p.y, p.z)
      let s = 0.7 + 0.18 * -n.y + 0.32 * n.z + 0.17 * n.x
      if (this.style === 3) s = s > 0.7 ? 1 : 0.3
      if (this.style === 2) s = s > 0.7 ? 1 : 0.43
      if (this.style === 5) s = 0.44 + s * 0.55
      if (this.style >= 6) {
        s = Math.max(0.075, 0.57 - 0.34 * n.y + 0.46 * n.z + 0.32 * n.x)
        if (this.style === 10) s = s > 0.65 ? 1 : s > 0.22 ? 0.62 : 0.06
        if (this.style === 7) s = s > 0.66 ? 1 : s > 0.23 ? 0.51 : 0.08
        if (this.style === 9) s = Math.max(0.055, 0.28 - 0.39 * n.y + 0.72 * n.z - 0.09 * n.x)
      }
      if (this.style === 11) s = c === 'trim' ? 0.42 : c === 'steel' ? 0.99 : 1
      if (this.style === 12) s = Math.max(0.042, 0.41 - 0.43 * n.y + 0.57 * n.z + 0.4 * n.x)
      if (this.style === 14) s = c === 'accent' ? 1 : s > 0.49 ? 1 : 0.012
      if (this.style === 15) s = 0.92
      if (c === 'light') s = 1
      if (c === 'accent') s = 0.24 + 0.84 * s
      this.colors.push(base.r * s, base.g * s, base.b * s)
    }
    if (outline) {
      const ink = this.palette.ink
      for (let i = 0; i < edges.attributes.position.count; i++) {
        p.fromBufferAttribute(edges.attributes.position, i).applyMatrix4(this.matrix)
        this.lines.push(p.x, p.y, p.z)
        this.inks.push(ink.r, ink.g, ink.b)
      }
    }
  }
  box(
    role: Role,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: Finish = 'paint',
    outline = true,
    rot?: T.Quaternion,
  ) {
    this.matrix.compose(new T.Vector3(x, y, z), rot || new T.Quaternion(), new T.Vector3(w, d, h))
    this.shape(cube, c, outline, role, 'box', [Math.abs(w), Math.abs(d), Math.abs(h)])
  }
  beam(role: Role, a: Point, b: Point, t: number, c: Finish = 'paint', width = t, outline = true) {
    const vec = v(b).sub(v(a)),
      p = v(a).lerp(v(b), 0.5)
    const length = vec.length()
    this.matrix.compose(
      p,
      new T.Quaternion().setFromUnitVectors(zAxis, vec.normalize()),
      new T.Vector3(t, width, length),
    )
    this.shape(cube, c, outline, role, 'beam', [length, width, t])
  }
  tube(role: Role, a: Point, b: Point, r: number, c: Finish = 'paint', rings = true, ribs = 0) {
    const vec = v(b).sub(v(a)),
      p = v(a).lerp(v(b), 0.5),
      len = vec.length()
    const q = new T.Quaternion().setFromUnitVectors(yAxis, vec.normalize())
    this.matrix.compose(p, q, new T.Vector3(r, len, r))
    this.shape(cylinder, c, false, role, 'tube', [len, 2 * r, 2 * r])
    if (!rings && !ribs) return
    const at = (theta: number, end: number): Point =>
      new T.Vector3(Math.cos(theta), end * 0.5, Math.sin(theta)).applyMatrix4(this.matrix).toArray() as Point
    if (rings)
      for (let j = 0; j < 36; j++)
        for (let e of [-1, 1]) this.line(at((j * Math.PI) / 18, e), at(((j + 1) * Math.PI) / 18, e))
    for (let i = 0; i < ribs; i++)
      this.line(
        at((i * 2 * Math.PI) / ribs, -1),
        at((i * 2 * Math.PI) / ribs, 1),
        c === 'accent' ? 'trim' : 'gray',
      )
  }
  duct(role: Role, points: Point[], r: number) {
    const path = new T.CurvePath<T.Vector3>()
    let last = v(points[0])
    for (let i = 1; i < points.length - 1; i++) {
      const p = v(points[i]),
        a = v(points[i - 1]),
        b = v(points[i + 1])
      const bend = Math.min(r * 1.4, a.distanceTo(p) * 0.48, b.distanceTo(p) * 0.48)
      const start = p.clone().lerp(a, bend / p.distanceTo(a))
      const end = p.clone().lerp(b, bend / p.distanceTo(b))
      path.add(new T.LineCurve3(last, start))
      path.add(new T.QuadraticBezierCurve3(start, p, end))
      last = end
    }
    path.add(new T.LineCurve3(last, v(points.at(-1)!)))
    const pipe = new T.TubeGeometry(path, 96, r, 32, false)
    this.matrix.identity()
    this.shape(pipe, 'accent', false, role, 'duct', [path.getLength(), 2 * r, 2 * r])
    const at = (i: number) =>
      new T.Vector3().fromBufferAttribute(pipe.attributes.position, i).toArray() as Point
    for (let j = 0; j < 32; j += 4) for (let i = j; i < 96 * 33; i += 33) this.line(at(i), at(i + 33), 'trim')
    pipe.dispose()
  }
  build() {
    const group = new T.Group()
    const g = geometry(this.faces, this.colors)
    const face = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        vertexColors: true,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 2,
        side: T.DoubleSide,
      }),
    )
    // Printed halftone screens follow the shaded faces in the ink and elevation treatments.
    if ([1, 3, 5].includes(this.style)) {
      const ink = this.style === 3
      face.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float lum = dot(outgoingLight, vec3(0.299, 0.587, 0.114));
          vec2 grid = gl_FragCoord.xy * mat2(.8,-.6,.6,.8);
          float pattern = ${ink ? 'length(fract(grid/5.)-.5)' : 'abs(fract(grid.x/5.)-.5)'};
          if (lum > .02 && lum < .88 && pattern < (1.-lum)*${ink ? '.52' : '.26'}) outgoingLight *= ${ink ? '.09' : '.48'};
          #include <opaque_fragment>
        `,
        )
      }
    }
    if (this.style >= 6 && this.style <= 10) {
      const screen = this.style === 8 || this.style === 10
      face.material.customProgramCacheKey = () => String(this.style)
      face.material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float lum = dot(outgoingLight, vec3(.299,.587,.114));
          vec2 grid = gl_FragCoord.xy * mat2(.8,-.6,.6,.8);
          float patt = ${screen ? 'length(fract(grid/5.)-.5)' : 'abs(fract(grid.x/5.)-.5)'};
          if (lum < .8 && patt < (.81-lum)*.4) outgoingLight *= ${screen ? '.08' : '.65'};
          if (!gl_FrontFacing) outgoingLight=vec3(.003);
          #include <opaque_fragment>
        `,
        )
      }
    }
    if (this.style === 15) {
      // Faint faces leave the interior and far-side construction lines visible.
      face.material.transparent = true
      face.material.opacity = 0.105
      face.material.depthWrite = false
    }
    group.add(face)
    const wire = new T.LineSegments(
      geometry(this.lines, this.inks),
      new T.LineBasicMaterial({ vertexColors: true }),
    )
    const opacity = styles[this.style].wireOpacity
    if (opacity !== undefined) {
      wire.material.transparent = true
      wire.material.opacity = opacity
      if (this.style === 15) wire.material.depthWrite = false
    }
    wire.renderOrder = 1
    group.add(wire)
    const guide = new T.LineSegments(
      new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(this.guides, 3)),
      new T.LineDashedMaterial({
        color: darkPaper(this.style) ? 0xf0eee9 : 0x3d4040,
        dashSize: 0.07,
        gapSize: 0.07,
        transparent: true,
        opacity: 0.85,
      }),
    )
    guide.computeLineDistances()
    group.add(guide)
    return { group, notes: this.notes, face, parts: this.parts }
  }
}
