const { chromium } = require('@playwright/test')
const assert = require('node:assert/strict')
const url = require('url').pathToFileURL(require('path').resolve('tests/test.html')).href
;(async () => {
  const b = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } })
    const errors = []
    p.on('pageerror', (err) => errors.push(err.message))
    await p.addInitScript(() => {
      HTMLCanvasElement.prototype.requestPointerLock = undefined
    })
    await p.goto(url)
    await p.click('#quality')
    await p.evaluate(() => {
      const proto = AudioContext.prototype
      const create = proto.createDynamicsCompressor
      proto.createDynamicsCompressor = function () {
        proto.createDynamicsCompressor = create
        throw new Error('Simulate unavailable audio output')
      }
    })
    await p.click('#skip')
    await p.waitForFunction(() => window.probe.state().mode === 'play')
    assert.equal(await p.locator('#radio span').textContent(),require('../src/dialogue.json').contact[1])
    assert.equal(await p.evaluate(()=>probe.audio().currentLine),null)
    await p.keyboard.press('p')
    await p.click('#quit')
    await p.click('#skip')
    await p.waitForFunction(() => window.probe.state().mode === 'play')
    assert.equal(Object.keys((await p.evaluate(()=>probe.voices())).lengths).length,30)
    const data = await p.evaluate(() => {
      const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }))
      const ranks = [
        [97, 55, 0],
        [97, 55, 1],
        [90, 54, 2],
        [142, 35, 0],
        [142, 35, 1],
        [201, 20, 0],
        [201, 20, 1],
        [60, 19, 2],
      ].map((args) => probe.grade(...args).rank)
      if (ranks.join('') !== 'ASABACBC') throw Error('rank boundary regression ' + ranks)
      for (const [x, z] of [[5.599, -11.996], [3.55, -12], [6, -13.2], [6, -10.8]]) {
        if (probe.droneHeight(x, z, 3.77) < 4.615) throw Error('drone clips road sign')
      }
      if (probe.line([-5.5,1,4],[-5.5,1,-2]))throw Error('scout jeep not solid')
      if (probe.line([6,1,6],[6,1,4]))throw Error('dhaba wall not solid')
      if (probe.line([7,1,8],[14,1,8]))throw Error('dhaba shutter not solid')
      if (probe.droneHeight(-4, -12, 3.77) !== 3.77) throw Error('unnecessary lift outside sign')
      // Crossing the window edge or releasing the pointer must stop firing
      // without cancelling a movement key that is still down.
      for (const event of ['mouseleave', 'pointerlockchange']) {
        probe.resetAt()
        const canvas = document.querySelector('#world')
        key('KeyW')
        canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
        probe.simulate(60, 0.2)
        const { shots, pos: { z } } = probe.state()
        const target = event === 'mouseleave' ? canvas : document
        target.dispatchEvent(new Event(event))
        probe.simulate(60, 0.2)
        if (probe.state().shots !== shots || Math.abs(z - probe.state().pos.z - 0.9) > 0.001)
          throw Error('stuck fire or lost movement after ' + event)
        dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
        probe.simulate(60, 0.1)
        if (Math.abs(z - probe.state().pos.z - 0.9) > 0.001) throw Error('stuck movement after ' + event)
      }
      probe.resetAt(-1, 7.56, Math.PI)
      probe.simulate(60, 0.2)
      if (document.querySelectorAll('#markers .edge:not([hidden])').length !== 3)
        throw Error('missing rear threat cues')
      probe.resetAt()
      probe.fire()
      key('KeyE')
      key('KeyQ')
      probe.fire()
      if (probe.state().shots !== 1) throw Error('weapon swap bypassed firing interval')
      document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown',{button:2}))
      if(!probe.state().reload) throw Error('RMB did not reload')
      probe.simulate(60, 1.6)
      if (probe.state().ammo[0] !== 30) throw Error('same weapon interrupted reload')
      const results = []
      for (const direction of [-1, 1]) {
        for (const offset of [0.7085, 2.56, 4.134]) {
          probe.resetAt(-1, 5 - direction * offset, direction < 0 ? 0 : Math.PI)
          probe.simulate(60, 0.45)
          if(offset>4)key('KeyW')
          key('Space')
          let previous = probe.state().pos.z
          for (let i = 0; i < (offset>4?120:48); i++) {
            probe.simulate(120, 1 / 120)
            const { pos } = probe.state()
            if (direction * (pos.z - previous) < -1e-5) throw Error('vault snapped backward')
            if (Math.abs(pos.z - 5) < 0.4 && Math.min(...probe.boots()) < 1.02)
              throw Error('boot inside cover')
            previous = pos.z
          }
          const { pos } = probe.state()
          const expected = offset > 4 ? 5 - direction * 0.7085 : 5 + direction * (4.134 - offset)
          if (Math.abs(pos.z - expected) > 0.002 || pos.y !== 0)
            throw Error('invalid landing ' + JSON.stringify(pos))
        }
      }
      for (const x of [-7.42, 7.42]) {
        probe.resetAt(x, 16.8)
        key('KeyW')
        for (let i = 0; i < 100; i++) {
          probe.simulate(60, 1 / 60)
          const { pos } = probe.state()
          if (Math.abs(pos.x) > 7.42) throw Error('outside road')
          const dx = pos.x + 5.9,
            dz = pos.z - 11.73
          const across = dx * Math.cos(0.27) - dz * Math.sin(0.27)
          const along = dx * Math.sin(0.27) + dz * Math.cos(0.27)
          if (Math.abs(across) < 1.7499 && Math.abs(along) < 3.7899) throw Error('inside convoy')
        }
      }
      for (const sign of [-1, 1]) {
        const a = [-5.9 + sign * 2, 1.3, 11.73],
          b = [-5.9 - sign * 2, 1.3, 11.73]
        if (probe.line(a, b)) throw Error('shot through convoy')
        if (!probe.line([-3.8, 1, 9], [-3.8, 1, 10])) throw Error('open lane blocked')
      }
      for (const rate of [20, 30, 60, 144]) {
        probe.resetAt()
        key('Space')
        probe.simulate(rate, 0.5)
        const dash = 7.56 - probe.state().pos.z
        probe.resetAt()
        document.querySelector('#world').dispatchEvent(new MouseEvent('mousedown', { button: 0 }))
        probe.simulate(rate, 2)
        const shots = probe.state().shots
        probe.resetAt()
        key('KeyW')
        probe.simulate(rate, 0.8)
        const stance = probe.view()
        results.push({ rate, dash, shots, stance: stance.scale, coverZ: probe.state().pos.z })
      }
      probe.resetAt()
      const open = probe.line([6.53, 1, -11], [6.53, 1, -13])
      const post = probe.line([5.564, 1, -11], [5.564, 1, -13])
      const sign = probe.line([5.1, 3.4, -11], [5.1, 3.4, -13])
      dispatchEvent(
        new MouseEvent('mousemove', { clientX: 475, clientY: 279, movementX: 400, movementY: -220 }),
      )
      const view = probe.view()
      probe.resetAt()
      probe.simulate(60, 0.2)
      const ground = probe.rebound([2, 0.19, 2], [1, -4, 1])
      const side = probe.rebound([-2, 0.4, 5.58], [1, 0, -6])
      // Turn and fire between frames. The old barrel pose would miss the post.
      probe.resetAt(5.38, -11.4, 0.452)
      probe.simulate(60, 0.1)
      for (const clientX of [380, 580]) dispatchEvent(new MouseEvent('mousemove', { clientX, clientY: 270 }))
      const postShot = probe.obstruction()
      probe.resetAt(-1, 5.7085)
      probe.simulate(60, 0.45)
      const feet = probe.boots()
      return { results, open, post, sign, view, ground, side, postShot, feet }
    })
    console.log(JSON.stringify(data))
    assert.ok(data.ground.velocity.y > 0 && data.ground.velocity.x > 0, 'downward grenade reflects up')
    assert.ok(data.side.velocity.z > 0 && data.side.velocity.x > 0, 'grenade bounces off barricade')
    assert.deepEqual(data.postShot, { aligned: true, hits: 0, shots: 1 }, 'obstructed barrel stops damage')
    assert.ok(
      data.feet.every((y) => Math.abs(y) < 0.01),
      'crouching boots grounded',
    )
    await p.evaluate(() => probe.step(0, true))
    await p.screenshot({ path: 'tests/cover.png' })
    await p.mouse.click(480, 270)
    await p.evaluate(() => probe.step(0.26, false))
    assert.equal(await p.evaluate(() => probe.state().shots), 1, 'single tap from cover')
    assert.equal(data.open, true, 'empty space between sign supports')
    assert.equal(data.post, false, 'solid sign post')
    assert.equal(data.sign, false, 'solid sign panel')
    assert.ok(
      Math.abs(data.view.yaw) < 0.01 && Math.abs(data.view.pitch + 0.036) < 0.01,
      'mouse capture fallback jumped',
    )
    for (const r of data.results) {
      assert.ok(Math.abs(r.dash - 4.134) < 0.02, 'vault distance')
      assert.equal(r.shots, 19, 'rifle cadence')
      assert.equal(r.stance, 1, 'character proportions')
      assert.ok(Math.abs(r.coverZ - 5.7085) < 0.005, 'stop at cover')
    }
    assert.deepEqual(errors, [])
    console.log('Reality checks passed')
  } finally {
    await b.close()
  }
})()
