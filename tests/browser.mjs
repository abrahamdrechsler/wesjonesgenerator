import { testPhotos } from './photos.mjs'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { estimate } from '../src/reference.ts'

const dir = await mkdtemp(join(tmpdir(), 'assembly-test-'))
const shots = resolve('.test-output')
await mkdir(shots, { recursive: true })
// The test server sees only a stand-in executable and never calls a model.
await writeFile(
  join(dir, 'codex'),
  `#!/bin/sh
set -eu
test -s 0.jpg
test -s 1.jpg
test -s schema.json
printf '%s' '${JSON.stringify(estimate('Two-story test fixture', []))}'
`,
  { mode: 0o700 },
)
process.env.PATH = dir + ':' + process.env.PATH
const server = await createServer({ server: { host: '127.0.0.1', port: 5209 } })
await server.listen()
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (e) => errors.push(e.message))
  const client = await page.createCDPSession()
  await client.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dir })
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' })
  const delay = (t) => new Promise((r) => setTimeout(r, t))
  const title = () => page.$eval('h1', (el) => el.textContent)
  async function shot(name) {
    await delay(160)
    await page.screenshot({ path: join(shots, name + '.png') })
  }
  const click = async (sel) => {
    await page.waitForSelector(sel, { timeout: 2400 })
    await page.click(sel)
  }
  assert.match(await page.title(), /^WJA Generator/)
  assert.equal(await page.$eval('.brand', (el) => el.textContent.trim()), 'WJA Generator')
  const checkViewControls = async () => {
    assert.ok(await page.$('header .viewtools button.view'))
    assert.ok(await page.$('header .viewtools .tag'))
    const tools = await (await page.$('.viewtools')).boundingBox()
    const nav = await (await page.$('nav')).boundingBox()
    const drawing = await (await page.$('canvas')).boundingBox()
    assert.ok(tools.x >= nav.x + nav.width && tools.y + tools.height <= drawing.y)
  }
  await checkViewControls()
  await shot('desktop')
  await click('button[title="About WJA Generator and drawing controls"]')
  assert.match(await page.$eval('.about', (el) => el.innerText), /Wes Jones/)
  assert.deepEqual(await page.$$eval('.about a', (links) => links.map((a) => a.href)), [
    'https://jonespartners.com/text.html',
    'https://x.com/andrewheumann/status/2136877573623918783',
  ])
  assert.equal(await page.$$eval('.about .shortcut', (els) => els.length), 6)
  await shot('about')
  await click('.openLibrary')
  const rows = () => page.$$eval('.inventory strong', (els) => els.length)
  assert.equal(await rows(), 280)
  assert.deepEqual(await page.$$eval('.filters button', (els) => els.map((el) => el.textContent)), [
    'All',
    'In drawing',
  ])
  await shot('library')
  await click('.filters button:nth-child(2)')
  assert.ok((await rows()) > 0 && (await rows()) < 267)
  await click('.inventory button')
  await page.waitForSelector('.caption .detail')
  await page.mouse.click(1420, 460)
  await click('button[title="About WJA Generator and drawing controls"]')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.overlay', { hidden: true })
  const current = () => new URL(page.url()).searchParams
  const start = Number(current().get('seed'))
  const original = await title()
  await page.keyboard.press('Tab')
  await delay(150)
  assert.notEqual(Number(current().get('seed')), start)
  await page.keyboard.press('ArrowLeft')
  await delay(150)
  assert.equal(await title(), original)
  await click('.actions .export')
  await click('.popover.export button')
  for (let i = 0; i < 40 && !(await readdir(dir)).some((f) => f.endsWith('.png')); i++) await delay(100)
  const file = (await readdir(dir)).find((f) => f.endsWith('.png'))
  assert.ok(file)
  const png = await readFile(join(dir, file))
  assert.equal(png.readUInt32BE(16), 4320)
  await writeFile(join(shots, 'drawing.png'), png)
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' })
  const requests = []
  const onRequest = (request) => requests.push(request.url())
  page.on('request', onRequest)
  for (let i = 0; i < 18; i++) {
    if (i > 0) await page.keyboard.press('ArrowRight')
    await shot('gen' + String(i).padStart(2, '0'))
    assert.equal(Number(current().get('seed')), start + i)
  }
  page.off('request', onRequest)
  assert.deepEqual(requests, [])
  for (let i = 2; i <= 6; i++) {
    await click('.viewtools button.view')
    await click('.popover.view button:nth-child(' + i + ')')
    await click('.choice:nth-child(2)>button')
    await click('.inks button:nth-child(' + (i === 6 ? 1 : i) + ')')
    await shot('gview' + i)
    assert.equal(Number(current().get('view')), i - 1)
  }
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' })
  await click('.choice:first-child>button')
  await click('.forms button:nth-child(7)')
  for (let i = 0; i < 5; i++) {
    if (i > 0) await page.keyboard.press('ArrowRight')
    await click('.choice:nth-child(2)>button')
    await click('.inks button:nth-child(' + (1 + i) + ')')
    await shot('factory' + i)
    assert.equal(current().get('program'), '6')
    assert.equal(current().get('ink'), String(i + 6))
  }
  await click('.fig button')
  await page.waitForSelector('input[name=seed]:focus')
  await page.keyboard.type('51055')
  await page.keyboard.press('Enter')
  await page.waitForSelector('.overlay', { hidden: true, timeout: 4000 })
  assert.equal(current().get('seed'), '51055')
  await page.reload({ waitUntil: 'networkidle0' })
  assert.equal(current().get('program'), '6')
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle0' })
  const adjust = async (label, key) => {
    await page.focus('input[aria-label="' + label + '"]')
    await page.keyboard.press(key)
    await page.keyboard.press('Tab')
  }
  await adjust('Explode', 'End')
  await adjust('Deploy', 'Home')
  const play = 'button[aria-label="Play Deploy animation"]'
  const pause = 'button[aria-label="Pause Deploy animation"]'
  const deploy = 'input[aria-label="Deploy"]'
  const progress = () => page.$eval(deploy, (slider) => +slider.value)
  await click(play)
  await page.waitForFunction((sel) => +document.querySelector(sel).value > 5, {}, deploy)
  await click(pause)
  const held = await progress()
  await delay(220)
  assert.equal(await progress(), held)
  assert.equal(current().get('open'), String(held))
  await adjust('Deploy', 'End')
  await click(play)
  await page.waitForFunction((sel) => +document.querySelector(sel).value < 95, {}, deploy)
  await adjust('Deploy', 'Home')
  await page.waitForSelector(play)
  await delay(180)
  assert.equal(await progress(), 0)
  assert.equal(current().get('explode'), '100')
  const selectInk = async (i) => {
    await click('.choice:nth-child(2)>button')
    await click('.inks button[data-style="' + i + '"]')
    await shot('form' + i)
    assert.equal(current().get('ink'), String(i))
    assert.equal(current().get('explode'), '100')
    assert.equal(current().get('open'), '0')
    assert.equal(await title(), original)
  }
  for (const i of [11, 12, 14, 15]) await selectInk(i)
  await click('.choice:nth-child(2)>button')
  await click('.inks button[data-style="0"]')
  for (let i = 0; i < 6; i++) await selectInk(i)
  await page.keyboard.press('d')
  await delay(180)
  assert.equal(current().get('ink'), '15')
  await page.keyboard.press('d')
  await delay(180)
  assert.equal(current().get('ink'), '5')
  await page.reload({ waitUntil: 'networkidle0' })
  assert.equal(current().get('ink'), '5')
  assert.equal(current().get('explode'), '100')
  await click('nav button:nth-child(2)')
  await page.type('textarea', 'Glass cabin on stilts')
  await click('.options button:first-child')
  assert.equal(await title(), 'Glass cabin on stilts')
  await shot('instant')
  await page.keyboard.press('d')
  await shot('instantJones')
  assert.equal(await title(), 'Glass cabin on stilts')
  await click('.edit')
  const uploader = await page.$('input[type=file]')
  await uploader.uploadFile(join(shots, 'desktop.png'), join(shots, 'form2.png'))
  await page.waitForSelector('.photos button:nth-child(2)')
  await shot('reference')
  await click('.options button.primary')
  await page.waitForSelector('.overlay', { hidden: true, timeout: 4000 })
  assert.equal(await title(), 'Two-story test fixture')
  await click('nav button:first-child')
  assert.equal(await title(), original)
  await page.setViewport({ width: 390, height: 844, isMobile: true })
  await page.reload({ waitUntil: 'networkidle0' })
  await checkViewControls()
  await shot('mobile')
  await click('.choice:nth-child(2)>button')
  assert.equal(await page.$$eval('.inks button', (els) => els.length), 15)
  await shot('mobile-menu')
  await click('.inks button[data-style="15"]')
  await delay(200)
  assert.equal(current().get('ink'), '15')
  await page.setViewport({ width: 1024, height: 700 })
  await shot('small')
  await page.setViewport({ width: 1440, height: 900 })
  await page.goto(server.resolvedUrls.local[0] + '?seed=51046&program=0&view=0&ink=0&open=42&explode=77', {
    waitUntil: 'networkidle0',
  })
  const area = await (await page.$('canvas')).boundingBox()
  const y = area.y + area.height / 2
  const detail = '.caption .detail'
  const identity = () =>
    page.$eval(detail, (el) => [el.querySelector('b').textContent, el.querySelector('small').textContent])
  await page.mouse.click(area.width / 2, y)
  await page.waitForSelector(detail, { timeout: 2500 })
  const selected = await identity()
  assert.match(selected[0], /^[1-9][0-9]$/)
  await shot('inspection')
  await page.mouse.move(1400, y)
  await page.mouse.down()
  await page.mouse.move(1300, y + 50, { steps: 5 })
  await page.mouse.up()
  await page.mouse.wheel({ deltaY: -80 })
  await delay(180)
  assert.deepEqual(await identity(), selected)
  assert.equal(await page.$('.ideas'), null)
  assert.ok(
    await page.$$eval('.caption, .captionHead, .caption ol, .caption li', (els) =>
      els.every((el) => {
        const css = getComputedStyle(el)
        return (
          css.backgroundColor === 'rgba(0, 0, 0, 0)' &&
          css.backgroundImage === 'none' &&
          css.textShadow === 'none' &&
          getComputedStyle(el, '::before').content === 'none'
        )
      }),
    ),
  )
  await click(play)
  await delay(440)
  await click(pause)
  await adjust('Explode', 'End')
  await page.keyboard.press('d')
  await delay(120)
  assert.deepEqual(await identity(), selected)
  const measurements = await page.$eval(detail, (el) => el.innerText)
  assert.match(measurements, /ft²/)
  assert.doesNotMatch(measurements, /mm|m²/)
  assert.equal(await page.$('.partname button, .zoom, .explode output'), null)
  await page.mouse.click(1420, y)
  await page.waitForSelector(detail, { hidden: true, timeout: 2200 })
  const styleMenu = '.choice:nth-child(2)>button'
  await click(styleMenu)
  assert.deepEqual(await page.$$eval('.styles h3', (els) => els.map((e) => e.textContent)), [
    'Wes Jones',
    'Diagram',
  ])
  assert.equal(await page.$$eval('.inks button', (els) => els.length), 15)
  assert.equal(await page.$('.inks button[data-style="13"]'), null)
  await shot('styles')
  const before = current().get('ink')
  await click('.randomStyle')
  assert.equal(current().get('ink'), before)
  const newDraw = async (fn) => {
    const old = current()
    await fn()
    await delay(150)
    assert.notEqual(current().get('seed'), old.get('seed'))
    assert.notEqual(current().get('ink'), old.get('ink'))
    return current().get('ink')
  }
  const firstStyle = await newDraw(() => click('.shuffle'))
  await newDraw(() => page.keyboard.press('Space'))
  await click('.history button:first-child')
  await delay(150)
  assert.equal(current().get('ink'), firstStyle)
  await click(styleMenu)
  await click('.inks button[data-style="8"]')
  await click('.shuffle')
  await delay(150)
  assert.equal(current().get('ink'), '8')
  await page.goto(server.resolvedUrls.local[0] + '?library=1&program=1&seed=3&idea=C')
  await page.waitForSelector('.library')
  await page.type('.library input', 'index pedestal')
  assert.equal(await rows(), 1)
  await click('.inventory button')
  await page.waitForSelector('.caption .detail')
  assert.equal(await page.$eval('.caption .partname strong', (el) => el.innerText), 'Index pedestal')
  assert.equal(current().get('program'), '6')
  assert.equal(current().get('idea'), null)
  await shot('example')
  await page.setViewport({ width: 390, height: 844 })
  await page.goto(server.resolvedUrls.local[0] + '?library=1')
  await page.waitForSelector('.library')
  await shot('libraryMobile')
  assert.ok(await page.$eval('.inventory', (el) => el.scrollWidth === el.clientWidth))
  await page.goto(server.resolvedUrls.local[0] + '?program=1&seed=208&part=Vault%20sheet')
  await page.waitForSelector('.caption .detail')
  assert.equal(await page.$eval('.caption .partname strong', (el) => el.innerText), 'Vault sheet')
  const [vw, vh] = await page.$eval('canvas', (c) => [c.clientWidth, c.clientHeight])
  await click('button.export')
  await click('.popover.export button:nth-child(2)')
  await page.waitForSelector('.printStatus')
  await click('.printStatus button')
  await page.waitForSelector('.printStatus', { hidden: true })
  await click('button.export')
  await click('.popover.export button:nth-child(2)')
  await page.waitForSelector('.printStatus')
  await page.waitForSelector('.printStatus', { hidden: true, timeout: 60000 })
  for (let i = 0; i < 50 && !(await readdir(dir)).some((f) => f.endsWith('.gif')); i++) await delay(100)
  const gifName = (await readdir(dir)).find((f) => f.endsWith('.gif'))
  assert.ok(gifName)
  const gif = await readFile(join(dir, gifName))
  assert.equal(gif.toString('ascii', 0, 6), 'GIF89a')
  assert.ok(Math.abs(gif.readUInt16LE(6) / gif.readUInt16LE(8) - vw / vh) < 0.003)
  assert.equal(gif.at(-1), 0x3b)
  assert.equal(gif.indexOf('NETSCAPE2.0'), -1)
  const body = gif.subarray(13 + 3 * (2 << (gif[10] & 7)), -1)
  const cycle = body.subarray(0, body.length / 2)
  assert.ok(cycle.equals(body.subarray(cycle.length)))
  let elapsed = 0,
    offset = 0
  while (offset < cycle.length) {
    assert.equal(cycle.readUInt16BE(offset), 0x21f9)
    elapsed += cycle.readUInt16LE(offset + 4) * 10
    offset += 8
    assert.equal(cycle[offset], 0x2c)
    offset += 11
    while (cycle[offset]) offset += cycle[offset] + 1
    offset++
  }
  assert.equal(offset, cycle.length)
  assert.equal(elapsed, 8000)
  await writeFile(join(shots, 'drawing.gif'), gif)
  await testPhotos(browser, server.resolvedUrls.local[0], shots)
  assert.deepEqual(errors, [])
  console.log(
    'Passed navigation, 18 seeds, two style families, fifteen styles, both sliders, six views, PNG, simulated iOS share, two-cycle GIF, instant study, multi-photo processing and simulated Codex CLI.',
  )
} finally {
  await browser.close()
  await server.close()
  await rm(dir, { recursive: true, force: true })
}
