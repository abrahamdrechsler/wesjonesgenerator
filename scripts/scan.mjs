// Run the real assembly rules without building vertex buffers.
import { buildWorks } from '../src/works.ts'
import { initial, layout } from '../src/grammar.ts'
export function scan(seed, form) {
  const parts = new Map()
  function mark(role) {
    if (!parts.has(role)) parts.set(role, kit.assembly)
  }
  const kit = {
    box: mark,
    tube: mark,
    beam: mark,
    fold: mark,
    duct: mark,
    guide() {},
    line() {},
    local(x, y, z, t, fn) {
      fn()
    },
    notes: [],
    note(name) {
      this.notes.push(name)
    },
  }
  buildWorks(kit, { ...initial, seed, form })
  return { parts, notes: kit.notes, plan: layout(seed, form) }
}
