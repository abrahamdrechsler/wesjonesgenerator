import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { catalog, groups, type Role } from './catalog.ts'
import { examples } from './examples.ts'
import type { Part } from './kit.ts'

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('travelling', 'traveling')
    .replaceAll('louvers', 'louver')
    .replaceAll(/[- ]+/g, ' ')
const aliases: Partial<Record<Role, string>> = {
  'Raking strut': 'V pier V piers',
  'Louver blade': 'Louver bank',
}
const entries = Object.entries(groups).map(([group, items]) => ({
  group,
  rows: (Object.keys(items) as Role[]).map((role) => ({
    role,
    match: normalize([role, group, aliases[role], ...catalog[role]].join(' ')),
  })),
}))
export function Library({
  includeReference,
  parts,
  onChoose,
}: {
  includeReference: boolean
  parts: Part[]
  onChoose: (role: Role, here: boolean) => void
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const counts = new Map<Role, number>()
  for (const { role } of parts) counts.set(role, (counts.get(role) ?? 0) + 1)
  const query = normalize(search.trim())
  const results = entries
    .filter(({ group }) => includeReference || group !== 'Reference studies')
    .map(({ group, rows }) => ({
      group,
      rows: rows.filter(({ role, match }) => (filter === 'All' || counts.has(role)) && match.includes(query)),
    }))
    .filter((g) => g.rows.length)
  const total = results.reduce((n, g) => n + g.rows.length, 0)
  return (
    <>
      <h2>Component library</h2>
      <input
        type="search"
        aria-label="Search components"
        placeholder="Search parts, assemblies or materials"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="filters">
        {['All', 'In drawing'].map((label) => (
          <button key={label} aria-pressed={label === filter} onClick={() => setFilter(label)}>
            {label}
          </button>
        ))}
        <span aria-live="polite">
          {total} {total === 1 ? 'type' : 'types'}
        </span>
      </div>
      <div className="inventory" key={filter + query}>
        {!total && <p>No matching components. Try another search or choose All.</p>}
        {results.map(({ group, rows }) => (
          <section key={group}>
            <h3>{group}</h3>
            {rows.map(({ role }) => {
              const count = counts.get(role)
              const detail = (
                <span>
                  <strong>{role}</strong>
                  <small>{catalog[role][0]}</small>
                </span>
              )
              return count || examples[role] ? (
                <button key={role} onClick={() => onChoose(role, !!count)}>
                  {detail}
                  <em>
                    {count ? 'Inspect · ' + count : 'Example'}
                    <ArrowRight />
                  </em>
                </button>
              ) : (
                <div key={role}>
                  {detail}
                  <em>Reference</em>
                </div>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}
