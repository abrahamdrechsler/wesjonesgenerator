// Build just the standalone project and its assets. The portfolio release
// merges these files into the existing public site.
import { build } from 'vite'
import { cp, mkdir, rename } from 'node:fs/promises'

const name = 'wesjonesgenerator'
const assets = name + '-assets'
const outDir = 'portfolio-dist'
await mkdir(outDir, { recursive: true })
await build({ base: '/' + assets + '/', build: { outDir: outDir + '/' + assets, emptyOutDir: true } })
await rename(outDir + '/' + assets + '/index.html', outDir + '/' + name + '.html')
await cp('portfolio', outDir, { recursive: true, filter: (src) => !src.endsWith('.DS_Store') })
