// These IDs are persistent in study links and reference JSON. Never renumber them.
export const palettes = [
  {
    id: 0,
    name: 'Powder blue',
    paper: '#faf9f5',
    field: '#a3cee2',
    accent: '#ffeb66',
    white: '#fffef8',
    dark: '#191b1b',
    shade: '#9c9fa1',
    glass: '#6d7d84',
  },
  {
    id: 1,
    name: 'Vermilion',
    paper: '#faf9f2',
    field: '#b2d2bb',
    accent: '#fc462b',
    white: '#fffdf4',
    dark: '#211e19',
    shade: '#a1998d',
    glass: '#817d76',
  },
  {
    id: 2,
    name: 'Ochre',
    paper: '#fffef9',
    field: '#ceaa80',
    accent: '#f5eee0',
    white: '#fffefa',
    dark: '#292621',
    shade: '#a18f7b',
    glass: '#887667',
  },
  {
    id: 3,
    name: 'Carbon ink',
    paper: '#fcfcfa',
    field: '#ffffff',
    accent: '#303030',
    white: '#ffffff',
    dark: '#080808',
    shade: '#8f8f8e',
    glass: '#535353',
  },
  {
    id: 4,
    name: 'Citron',
    paper: '#fffffb',
    field: '#dce294',
    accent: '#fefefe',
    white: '#f6f6f4',
    dark: '#101110',
    shade: '#95968c',
    glass: '#484839',
  },
  {
    id: 5,
    name: 'Ice blue',
    paper: '#f7fafb',
    field: '#d9e9ec',
    accent: '#71bcd9',
    white: '#fefefe',
    dark: '#142331',
    shade: '#93a5af',
    glass: '#486079',
  },
  {
    id: 6,
    name: 'Foundry',
    paper: '#f7f6f0',
    field: '#a7c7c1',
    accent: '#fa4828',
    white: '#fffefa',
    dark: '#111516',
    shade: '#898981',
    glass: '#475051',
  },
  {
    id: 7,
    name: 'High Sierra',
    paper: '#faf9f4',
    field: '#b5a16a',
    accent: '#c4a15d',
    white: '#fffffe',
    dark: '#111110',
    shade: '#8c8b85',
    glass: '#505151',
  },
  {
    id: 8,
    name: 'Alameda',
    paper: '#e2f3fc',
    field: '#64c6f4',
    accent: '#ffd230',
    white: '#e1f6ff',
    dark: '#091933',
    shade: '#3088b5',
    glass: '#16456b',
  },
  {
    id: 9,
    name: 'Model shop',
    paper: '#151515',
    field: '#282725',
    accent: '#ffbc33',
    white: '#fffefa',
    dark: '#040405',
    shade: '#878785',
    glass: '#323236',
  },
  {
    id: 10,
    name: 'Plotter',
    paper: '#ffffff',
    field: '#e2e2df',
    accent: '#f9dc21',
    white: '#ffffff',
    dark: '#070707',
    shade: '#939393',
    glass: '#363636',
  },
  {
    id: 11,
    wireOpacity: 0.76,
    name: 'Queensland',
    paper: '#ffffff',
    field: '#f1f1ef',
    accent: '#272728',
    white: '#ffffff',
    dark: '#141416',
    shade: '#e7e7e5',
    glass: '#eff0ee',
  },
  {
    id: 12,
    wireOpacity: 0.21,
    name: 'Golden Plate',
    paper: '#faf9f6',
    field: '#cfcecb',
    accent: '#eb7021',
    white: '#e4742e',
    dark: '#121011',
    shade: '#777475',
    glass: '#272324',
  },
  {
    id: 14,
    wireOpacity: 0.78,
    name: 'Time Square',
    paper: '#ffffff',
    field: '#dedede',
    accent: '#dc003b',
    white: '#ffffff',
    dark: '#08080c',
    shade: '#9c9c9c',
    glass: '#101015',
  },
  {
    id: 15,
    wireOpacity: 0.29,
    name: 'Dubois',
    paper: '#fffefa',
    field: '#edf2ed',
    accent: '#325345',
    white: '#f7faf7',
    dark: '#222c29',
    shade: '#a8b8ac',
    glass: '#90b4ac',
  },
]
export const styles = Object.fromEntries(palettes.map((p) => [p.id, p]))
export const isDiagram = (style: number) => style < 6
export const darkPaper = (style: number) => style === 9
export const views = ['Axonometric', 'Perspective', 'Elevation', 'Section', 'Plan', 'Worm’s eye'] as const
export const kinds = [
  'solid',
  'glazed',
  'ribbed',
  'truss',
  'drum',
  'deck',
  'core',
  'gable',
  'legs',
  'stair',
] as const
export type Block = {
  label: string
  kind: (typeof kinds)[number]
  x: number
  y: number
  base: number
  w: number
  d: number
  h: number
  accent: boolean
}
export type Model = { title: string; blocks: Block[]; source?: string; links?: string[] }
export type Study = {
  form: number
  style: number
  seed: number
  spread: number
  view: number
  model?: Model
  explode: number
}
export const first: Study = { form: 0, style: 0, seed: 1, spread: 0, explode: 0, view: 0 }
export function shuffle(study: Study, randomStyle = false): Study {
  const next = { ...study }
  if (!study.model) next.seed = 1 + ((study.seed + Math.floor(Math.random() * 999999998)) % 999999999)
  if (study.model || randomStyle) {
    const choices = palettes.filter((p) => p.id !== study.style)
    next.style = choices[Math.floor(Math.random() * choices.length)].id
  }
  return next
}
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export function validateModel(input: unknown): Model {
  const m = input as Model
  if (
    !m ||
    typeof m.title !== 'string' ||
    !m.title.trim() ||
    !Array.isArray(m.blocks) ||
    m.blocks.length < 1 ||
    m.blocks.length > 40
  )
    throw Error('Expected a title and 1–40 building parts.')
  const blocks = m.blocks.map((b) => {
    if (
      !b ||
      !kinds.includes(b.kind) ||
      typeof b.label !== 'string' ||
      typeof b.accent !== 'boolean' ||
      ![b.x, b.y, b.base, b.w, b.d, b.h].every((v) => Number.isFinite(v) && Math.abs(v) <= 100) ||
      Math.min(b.w, b.d, b.h) < 0.05 ||
      b.base < 0
    )
      throw Error('Invalid building part. Check dimensions and type.')
    return { ...b, label: b.label.slice(0, 40) }
  })
  const links = Array.isArray(m.links)
    ? m.links
        .filter(
          (link) =>
            typeof link === 'string' &&
            link.length < 1600 &&
            URL.canParse(link) &&
            new URL(link).protocol === 'https:',
        )
        .slice(0, 4)
    : []
  return { title: m.title.trim().slice(0, 60), blocks, links }
}
