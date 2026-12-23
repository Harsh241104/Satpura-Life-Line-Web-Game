const { chromium } = require('@playwright/test')
const assert = require('node:assert/strict')
const target = process.argv[2] || 'index.html'
const live = target.startsWith('https://')
const url = live ? new URL(target).href : require('url').pathToFileURL(require('path').resolve(target)).href
;(async () => {
  for (const channel of ['chrome', 'msedge']) {
    const b = await chromium.launch({ channel, headless: true, args: ['--enable-unsafe-swiftshader'] })
    try {
      const context = await b.newContext({ viewport: { width: 1152, height: 648 } })
      assert.deepEqual(await context.cookies(), [])
      const p = await context.newPage()
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      p.on('request', (r) => {
        if (/^https?:/.test(r.url()) && r.url() !== url) errors.push(r.url())
      })
      await p.addInitScript(() => {
        // Observe actual scheduled mono voice clips, excluding the looping noise bed.
        window.spoken = []
        const start = AudioBufferSourceNode.prototype.start
        AudioBufferSourceNode.prototype.start = function (...args) {
          const result = start.apply(this, args)
          if (!this.loop && this.buffer && this.buffer.duration < 3.8) {
            window.spoken.push(document.querySelector('#radio span').textContent)
          }
          return result
        }
      })
      if (channel === 'msedge')
        await p.addInitScript(() => {
          HTMLCanvasElement.prototype.requestPointerLock = undefined
        })
      const response = await p.goto(url, { timeout: 60000 })
      if (live) {
        assert.equal(response.status(), 200)
        assert.equal(p.url(), url)
        const served = await response.body()
        assert.ok(served.equals(require('fs').readFileSync('index.html')), 'Live build differs from index.html')
        console.log(channel, 'signed out, exact release at', p.url())
      }
      assert.equal(await p.evaluate(() => typeof window.probe), 'undefined')
      assert.equal(await p.locator('#hud').isVisible(), false)
      assert.equal(await p.locator('#menu').isVisible(), true)
      assert.equal(await p.locator('#poster').evaluate(el => getComputedStyle(el).backgroundImage.includes('data:image/png')), true)
      await p.screenshot({ path: 'tests/title-' + channel + '.png' })
      const canonical = await p.locator('link[rel=canonical]').getAttribute('href')
      if (live) assert.equal(canonical, url)
      await p.evaluate(() => {
        // Intercept the write to avoid replacing the user's system clipboard.
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: async text => { window.copiedLink = text } }
        })
      })
      await p.click('#copyLink')
      assert.equal(await p.evaluate(() => window.copiedLink), canonical)
      assert.equal(await p.locator('#copyStatus').textContent(), 'LINK COPIED')
      if (channel === 'msedge') {
        await p.click('#quality')
        await p.click('#skip', { timeout: 60000 })
      } else {
        await p.click('#start', { timeout: 60000 })
        await p.locator('#story').waitFor()
        assert.match(await p.locator('#task').textContent(), /FOLLOW THE SCOUT/)
        await p.keyboard.down('w')
        await p.waitForFunction(()=>parseInt(document.querySelector('#detail').textContent)>4)
        assert.ok((await p.evaluate(()=>spoken)).includes(require('../src/dialogue.json').brief[1]))
        await p.keyboard.up('w')
        await p.screenshot({path:'tests/convoy-release.png'})
        await p.keyboard.press('Escape')
        await p.locator('#pause').waitFor()
        await p.click('#resume')
        await p.keyboard.press('p')
        await p.click('#quit')
        await p.click('#skip')
      }
      await p.waitForFunction(()=>document.querySelector('#progress').textContent.includes('0:01'),null,{timeout:90000})
      assert.equal(await p.locator('#radio strong').textContent(),'UNIT-3')
      assert.ok((await p.evaluate(()=>spoken)).includes(require('../src/dialogue.json').contact[1]))
      if(channel==='msedge')assert.match(await p.locator('#hint').textContent(),/FREE AIM/)
      await p.keyboard.press('Escape')
      await p.locator('#pause').waitFor()
      await p.click('#resume')
      assert.equal(await p.locator('#mag').textContent(),'30')
      await p.mouse.click(602,319)
      await p.waitForFunction(()=>parseInt(document.querySelector('#mag').textContent)<30)
      await p.mouse.click(602,319,{button:'right'})
      await p.waitForFunction(()=>parseInt(document.querySelector('#mag').textContent)===30)
      await p.keyboard.press('e')
      assert.match(await p.locator('#weaponName').textContent(),/PISTOL/)
      await p.screenshot({ path: 'tests/release-' + channel + '.png', timeout: 60000 })
      await p.keyboard.press('p')
      await p.locator('#pause').waitFor()
      await p.click('#quit')
      await p.locator('#menu').waitFor()
      assert.equal(await p.locator('#hud').isVisible(), false)
      assert.deepEqual(errors, [])
      console.log(channel, 'passed', live ? 'public' : 'offline', 'launch, rendering and runtime error checks')
    } finally {
      await b.close()
    }
  }
})()
