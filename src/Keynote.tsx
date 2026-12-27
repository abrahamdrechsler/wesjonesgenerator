import { catalog } from './catalog.ts'
import type { Inspection } from './inspect.ts'

export function Keynote({ info }: { info: Inspection }) {
  const { part, area, index, number } = info
  const [description, material] = catalog[part.role]
  const materialName =
    material ?? (part.finish === 'glass' ? 'Glass' : part.finish === 'steel' ? 'Steel' : 'Painted steel')
  const round = part.kind === 'tube' || part.kind === 'duct'
  const feetPerMetre = 1 / 0.3048
  const length = (v: number) => (v * feetPerMetre).toFixed(2) + ' ft'
  const surface = (v: number) => {
    const a = v * feetPerMetre ** 2
    return (a < 0.01 ? '<0.01' : a.toFixed(2)) + ' ft²'
  }
  const size = part.size
  const labels = round
    ? [part.kind === 'duct' ? 'Centerline' : 'Length', 'Diameter']
    : part.kind === 'box'
      ? ['Width', 'Depth', 'Height']
      : ['Length', 'Width', part.kind === 'beam' ? 'Thickness' : 'Height']
  return (
    <li className="detail">
      <div className="partname">
        <b>{number}</b>
        <strong>{part.role}</strong>
        <span className="shortMaterial">Est. {materialName}</span>
      </div>
      <small>
        {part.assembly} / P{String(index + 1).padStart(4, '0')}
      </small>
      <p>{description}</p>
      <dl>
        {labels.map((label, i) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{length(size[i])}</dd>
          </div>
        ))}
        <div>
          <dt>Surface area</dt>
          <dd>{surface(area)}</dd>
        </div>
        <div>
          <dt>Est. material</dt>
          <dd>{materialName}</dd>
        </div>
      </dl>
    </li>
  )
}
