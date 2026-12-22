const { chromium } = require('@playwright/test')
const assert = require('node:assert/strict')
const url = require('url').pathToFileURL(require('path').resolve(process.argv[2] || 'index.html')).href
;(async () => {
  for (const channel of ['chrome', 'msedge']) {
    const b = await chromium.launch({ channel, headless: true, args: ['--enable-unsafe-swiftshader'] })
    try {
      const p = await b.newPage({ viewport: { width: 1152, height: 648 } })
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text())
      })
      p.on('request', (r) => {
        if (/^https?:/.test(r.url())) errors.push(r.url())
      })
      if (channel === 'msedge')
        await p.addInitScript(() => {
          HTMLCanvasElement.prototype.requestPointerLock = undefined
        })
      await p.goto(url)
      assert.equal(await p.evaluate(() => typeof window.probe), 'undefined')
      assert.equal(await p.locator('#hud').isVisible(), false)
      assert.equal(await p.locator('#menu').isVisible(), true)
      assert.equal(await p.locator('#poster').evaluate(el => getComputedStyle(el).backgroundImage.includes('data:image/png')), true)
      await p.screenshot({ path: 'tests/title-' + channel + '.png' })
      if (channel === 'msedge') {
        await p.click('#quality')
        await p.click('#skip', { timeout: 60000 })
      } else {
        await p.click('#start', { timeout: 60000 })
        await p.locator('#story').waitFor()
        assert.match(await p.locator('#task').textContent(), /FOLLOW THE SCOUT/)
        await p.keyboard.down('w')
        await p.waitForFunction(()=>parseInt(document.querySelector('#detail').textContent)>4)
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
      console.log(channel, 'passed offline launch, rendering and runtime error checks')
    } finally {
      await b.close()
    }
  }
})()
