import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import puppeteer from 'puppeteer-core'

// Exercise a real production bundle under a non-loopback origin without
// sending any requests off the machine.
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
try {
  await mkdir('.test-output', { recursive: true })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const origin = 'https://abedrechsler.com'
  const path = '/wesjonesgenerator'
  const events = []
  await page.setRequestInterception(true)
  page.on('request', async (req) => {
    const url = new URL(req.url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return req.continue()
    const file = url.pathname === path ? path + '.html' : url.pathname
    const mime = {
      html: 'text/html',
      js: 'text/javascript',
      css: 'text/css',
      woff2: 'font/woff2',
      svg: 'image/svg+xml',
    }[file.split('.').pop()]
    try {
      assert.equal(url.origin, origin)
      if (url.pathname === path + '/new-form') {
        events.push(req)
        return req.respond({ status: events.length === 1 ? 204 : 503 })
      }
      assert.ok(file === path + '.html' || file.startsWith(path + '-assets/'))
      const body = await readFile('portfolio-dist' + file)
      await req.respond({ status: 200, contentType: mime, body })
    } catch (err) {
      errors.push(err.message)
      await req.abort()
    }
  })
  await page.goto(origin + path + '?seed=313816708&program=2&ink=12&open=45&view=0&explode=0', {
    waitUntil: 'networkidle0',
  })
  await page.waitForSelector('main[data-public="true"]')
  assert.equal(await page.$('nav, .edit, input[type=file]'), null)
  assert.equal(await page.$eval('h1', (el) => el.innerText), 'Workshop house')
  for (const width of [320, 360, 375, 393, 425, 430, 520, 521, 730, 731, 1440]) {
    await page.setViewport({ width, height: width < 731 ? 680 : 890 })
    await page.click('.viewtools .view')
    await page.waitForSelector('.popover.view')
    const fits = await page.evaluate(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect()
      return (
        rect('.brand').right <= rect('.viewtools').left &&
        rect('.export').right <= innerWidth &&
        rect('.popover.view').left >= 0 &&
        rect('.popover.view').right <= innerWidth &&
        rect('.viewtools').bottom <= rect('canvas').top
      )
    })
    assert.ok(fits, 'Public header and view menu at ' + width)
    await page.click('.viewtools .view')
    if ([320, 393, 1440].includes(width))
      await page.screenshot({ path: '.test-output/public-' + width + '.png' })
  }
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  await page.click('footer .choice > button')
  await page.click('.vary')
  assert.equal(events.length, 0)
  for (let i = 1; i <= 2; i++) {
    const before = page.url()
    const recorded = page.waitForResponse(r => r.url() === origin + path + '/new-form', { timeout: 4000 })
    await page.click('.shuffle')
    await recorded
    assert.notEqual(page.url(), before)
    assert.equal(events.length, i)
    const req = events[i - 1]
    assert.equal(req.method(), 'POST')
    assert.equal(req.headers()['x-wja-action'], 'new-form')
    assert.equal(req.headers().origin, origin)
    assert.equal(req.postData(), undefined)
    assert.equal(req.headers().referer, origin + '/')
  }
  assert.equal(new URL(page.url()).pathname, path)
  await page.goto(origin + path + '?library=1')
  await page.waitForSelector('.inventory')
  assert.equal(await page.$$eval('.inventory button', (items) => items.length), 267)
  assert.doesNotMatch(await page.$eval('.inventory', (el) => el.innerText), /Reference studies|\bReference\b/)
  assert.deepEqual(errors, [])
  console.log('Public URL, header, view menu and 267 generated components passed.')
} finally {
  await browser.close()
}
