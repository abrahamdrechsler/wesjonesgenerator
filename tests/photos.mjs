import assert from 'node:assert/strict'
import { join } from 'node:path'
import { writeFile } from 'node:fs/promises'
import { sheetLayout } from '../src/sheet.ts'

export async function testPhotos(browser, base, shots) {
  const page = await browser.newPage()
  try {
    await page.setUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    )
    await page.setViewport({ width: 393, height: 665, isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    // Exercise the actual menu and file creation. Only the OS handoff is simulated.
    await page.evaluateOnNewDocument(() => {
      window.testShares = []
      window.testDownloads = 0
      window.mode = 'ok'
      HTMLAnchorElement.prototype.click = () => window.testDownloads++
      Object.defineProperties(navigator, {
        canShare: {
          value: ({ files }) =>
            window.mode !== 'unsupported' && files.length === 1 && files[0] instanceof File,
        },
        share: {
          value: async (data) => {
            window.testShares.push(data)
            if (window.mode === 'cancel') throw new DOMException('Cancelled', 'AbortError')
            if (window.mode === 'deny') throw new DOMException('Gesture expired', 'NotAllowedError')
          },
        },
      })
    })
    await page.goto(base + '?seed=430098724&program=1&view=0&ink=1&open=45&explode=100')
    await page.waitForSelector('button.export')
    const photos = async (mode) => {
      await page.evaluate((mode) => {
        window.mode = mode
      }, mode)
      await page.tap('button.export')
      await page.waitForSelector('.photosAction')
      if (mode === 'ok') await page.screenshot({ path: join(shots, 'photo-menu.png') })
      await page.tap('.photosAction')
    }
    await photos('ok')
    await page.waitForFunction(() => window.testShares.length === 1)
    const file = await page.evaluate(async () => {
      const data = window.testShares[0]
      const f = data.files[0]
      const image = await createImageBitmap(f)
      const canvas = document.querySelector('canvas')
      const reader = new FileReader()
      const png = await new Promise((resolve) => {
        reader.onload = () => resolve(reader.result.split(',')[1])
        reader.readAsDataURL(f)
      })
      return {
        fields: Object.keys(data),
        name: f.name,
        type: f.type,
        w: image.width,
        h: image.height,
        view: [canvas.clientWidth, canvas.clientHeight],
        png,
      }
    })
    assert.deepEqual(file.fields, ['files'])
    assert.equal(file.name, 'ridge-lookout-430098724.png')
    assert.equal(file.type, 'image/png')
    assert.deepEqual(
      [file.w, file.h],
      file.view.map((n) => 3 * n),
    )
    await writeFile(join(shots, 'photos-ridge.png'), Buffer.from(file.png, 'base64'))
    // These horizontal strips lie between the type and drawing. Check the
    // actual PNG so that even a clipped line or text baseline change is caught.
    const { top, bottom, unit } = sheetLayout(...file.view, true)
    const clear = await page.evaluate(
      async (bands) => {
        const image = await createImageBitmap(window.testShares[0].files[0])
        const c = document.createElement('canvas')
        c.width = image.width
        c.height = image.height
        const pen = c.getContext('2d')
        pen.drawImage(image, 0, 0)
        const paper = pen.getImageData(0, 0, 1, 1).data
        return bands.every((y) =>
          pen.getImageData(0, Math.round(y * 3), c.width, 3).data.every((v, i) => v === paper[i % 4]),
        )
      },
      [top - 4 * unit, bottom + 3 * unit],
    )
    assert.equal(clear, true)
    await photos('cancel')
    await page.waitForFunction(() => window.testShares.length === 2)
    assert.equal(await page.$('.photoPreview'), null)
    await photos('deny')
    await page.waitForSelector('.photoPreview img')
    await page.evaluate(() => document.querySelector('.photoPreview img').decode())
    assert.equal(await page.$eval('.photoPreview img', (img) => img.naturalWidth), file.w)
    await page.screenshot({ path: join(shots, 'photo-preview.png') })
    await page.evaluate(() => {
      window.mode = 'ok'
    })
    await page.tap('.photoPreview button')
    await page.waitForSelector('.photoPreview', { hidden: true })
    await photos('unsupported')
    await page.waitForSelector('.photoPreview img')
    assert.equal(await page.$('.photoPreview button'), null)
    assert.equal(await page.evaluate(() => window.testShares.length), 4)
    assert.equal(await page.evaluate(() => window.testDownloads), 0)

    // A tab left open through a release must be able to encode without
    // fetching a JS chunk that may no longer be on the server.
    await page.tap('article .close')
    await page.waitForSelector('.photoPreview', { hidden: true })
    await page.evaluate(() => {
      window.mode = 'cancel'
    })
    const scripts = []
    page.on('request', (req) => {
      if (req.resourceType() === 'script') scripts.push(req.url())
    })
    await page.setOfflineMode(true)
    await page.tap('button.export')
    await page.waitForSelector('button:has(.loopCount)')
    await page.tap('button:has(.loopCount)')
    await page.waitForSelector('.photoPreview img', { timeout: 60000 })
    await page.evaluate(() => document.querySelector('.photoPreview img').decode())
    assert.deepEqual(scripts, [])
    assert.equal(await page.evaluate(() => window.testShares.length), 4)
    assert.equal(await page.$eval('.photoPreview a', (el) => el.download), 'ridge-lookout-430098724.gif')
    assert.equal(await page.$eval('.photoPreview button', (el) => el.innerText.trim()), 'Share GIF')
    await page.tap('.photoPreview button')
    await page.waitForFunction(() => window.testShares.length === 5)
    assert.ok(await page.$('.photoPreview img'))
    const gif = await page.evaluate(async () => {
      const f = window.testShares[4].files[0]
      window.mode = 'ok'
      return [f.name, f.type, await f.slice(0, 6).text()]
    })
    assert.deepEqual(gif, ['ridge-lookout-430098724.gif', 'image/gif', 'GIF89a'])
    await page.tap('.photoPreview button')
    await page.waitForSelector('.photoPreview', { hidden: true })
    assert.ok(await page.evaluate(() => window.testShares[5].files[0] === window.testShares[4].files[0]))
    assert.equal(await page.evaluate(() => window.testDownloads), 0)
  } finally {
    await page.close()
  }
}
