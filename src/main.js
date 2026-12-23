import { director, crawl, rearGuard } from './story.js'
import { bay, start } from './roadside.js'
import * as T from 'three'
import {
  V,
  PI,
  clamp,
  rand,
  lerp,
  group,
  poseLegs,
  reach,
  armPose,
  mesh,
  box,
  tube,
  rod,
  bake,
  person,
  drone,
  red,
  metal,
  black,
  canvas,
} from './model.js'
import { createCrew, seat, truckPoint, hatch, boardingShot, boardingEnd } from './convoy.js'
import { buildCover } from './collision.js'
import { environment } from './world.js'
import { rendererFor, effects } from './render.js'
import dialogue from './dialogue.json'
import * as audio from './audio.js'
import { inspectVoices } from './radio.js'
import { $, title, radar } from './ui.js'
title()
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.047, 245)
let env,
  gfx,
  fx,
  hero,
  driver,
  actors,
  operators,
  boardTime = 0,
  act=0,
  side, story, heldFrag, controlled, tagTime=0, supplied=false, parcelLocked=false,
  photo,
  quiet,
  sheet,
  portrait,
  calloutWait = 0,
  lowWarning = false,
  waveTime = 0,
  nextStep = 0,
  allyLight,
  high = true,
  mode = 'menu'
let enemies = [],
  squad = [],
  t = 0,
  elapsed = 0,
  yaw = 0,
  pitch = -0.05,
  shake = 0,
  blur = 0,
  interference = 0
const pos = V(-1, 0, 7.56),
  Y = V(0, 1, 0)
function setAct(n) {
  act=n
  document.body.dataset.act=n
}
function reportCrew() {
  const scatter={driver:'Rear axle',hero:'Rear axle',phones:'Under tin',photo:'Wall',quiet:'Wall'}
  for(const a of squad){
    const status=act===3?scatter[a.role]:a.aboard?(a===driver?'At wheel':'Aboard'):'Returning'
    if(status!==a.status.textContent)a.status.textContent=status
    a.status.classList.toggle('safe',a.aboard)
  }
}
function switchTo(actor){
  controlled=actor.id
  tagTime=.8
  $('pov').textContent=actor===driver?(mode==='drive'?'[ PRAKASH — DRIVER ]':'[ SWITCH → PRAKASH // DRIVER ]'):
    actor===side?'[ SWITCH → UNIT-2 // DRIVER-SIDE OP ]':'[ SWITCH → UNIT-4 // EARPHONE OP ]'
}
function change(val) {
  const keepMovement = (mode === 'play' && val === 'extract') ||
    (mode === 'recover' && val === 'play') || (mode === 'boarding' && val === 'escape')
  mode = document.body.dataset.mode = val
  const actNumber={drive:1,impact:2,suppress:2,scatter:3,recover:4,play:5,extract:6,boarding:6,escape:6}
  if(actNumber[val])setAct(actNumber[val])
  if (keepMovement) releasePointer()
  else release()
  if (val === 'suppress') $('reticle').style.setProperty('--spread', '11px')
  if(val!=='extract') {yaw=0;pitch=val==='suppress'?-.024:0}
  $('prompt').textContent=$('guide').textContent=$('waypoint').textContent=''
  $('ring').setAttribute('hidden','')
  if(val==='menu'||val==='end'){$('pov').textContent='';tagTime=0}
}
function init() {
  env = environment(scene)
  gfx = rendererFor($('world'), scene, cam, env)
  gfx.size(high)
  fx = effects(scene, env)
  actors=createCrew(scene)
  ;({driver,hero:side,phones:hero,photo,quiet}=actors)
  squad=Object.values(actors)
  operators=squad
  $('manifest').replaceChildren(...squad.map(a=>{
    const item=document.createElement('div')
    const name=document.createElement('strong')
    name.textContent=a.id
    a.status=document.createElement('span')
    item.append(name,a.status)
    return item
  }))
}
const keys = new Set(),
  ray = new T.Raycaster(),
  center = new T.Vector2(),
  bound = new T.Box3(),
  cross = V()
const goals = [
  'REGROUP AT THE DHABA',
  'ELIMINATE THE SIGNAL JAMMER',
  'CLEAR THE TANKER ROADBLOCK',
  'DEFEAT THE DRONE ASSAULT',
]
const waves = [
  [
    ['grunt', -5.49, -3],
    ['grunt', -0.26, -6],
    ['grunt', 4.99, -6],
  ],
  [
    ['jammer', 1.59, -15],
    ['grunt', -5.44, -12],
    ['grunt', 5, -11],
  ],
  [
    ['heavy', 0.14, -20.34],
    ['grunt', -4, -17],
    ['grunt', 5.07, -18],
  ],
  [
    ['drone', -4, -23],
    ['drone', 3, -23],
    ['drone', -1, -19],
    ['drone', 5, -20],
  ],
]
const guns = [
  { size: 30, rate: 0.106, damage: 33, time: 1.44, name: 'TR-6  /  TACTICAL RIFLE' },
  { size: 15, rate: 0.185, damage: 49, time: 0.92, name: 'P-9  /  TACTICAL PISTOL' },
]
let wave,
  delay,
  gun,
  ammo,
  reserve,
  reload,
  fireClock,
  knife,
  takedownActive = false,
  dash,
  dashWait,
  hitStop,
  lastHit,
  hurt,
  armor,
  hp,
  shots,
  hits,
  kills,
  melee,
  jammed,
  hit,
  walk,
  supportClock,
  supportIndex,
  msgTime,
  actionTime,
  damageAngle,
  shooting,
  queuedShot = false,
  paused,
  ended, won=false,
  grace
let crouch = 0,
  expose = 0,
  frags = 0,
  projectile,
  grenadeLife = 0,
  velocity = V(),
  blast
let lastCursor = null,
  aimX = 0,
  aimY = 0,
  previous = 0,
  runId = 0,
  pools,
  distanceToCover,
  clearLine,
  moveBody,
  clip,
  planVault,
  opening,
  travel = V(),
  vault = null,
  gait = 0,
  lateral = 0,
  nextRadar = 0
const forward = () => V(-Math.sin(yaw), 0, -Math.cos(yaw)),
  right = () => V(Math.cos(yaw), 0, -Math.sin(yaw))
const at = (actor, h = 1.43) => actor.root.position.clone().add(V(0, h, 0))
function prepare() {
  pools = {}
  for (const [k, num] of Object.entries({ grunt: 3, heavy: 1, jammer: 1, drone: 4 })) {
    pools[k] = Array.from({ length: num }, () => {
      const e = k === 'drone' ? drone(scene) : person(scene, k)
      e.root.visible = false
      e.marker = document.createElement('div')
      $('markers').append(e.marker)
      if (k === 'jammer') {
        e.rings = Array.from({ length: 3 }, () => {
          const m = new T.MeshBasicMaterial({
            transparent: true,
            color: new T.Color(4, 0.04, 0.017),
            depthWrite: false,
            blending: T.AdditiveBlending,
          })
          const ring = mesh(e.root, new T.TorusGeometry(1, 0.009, 5, 60), m, 0, 1.65, 0)
          ring.rotation.x = PI / 2
          return ring
        })
      }
      if (k === 'heavy') e.laser = tube(e.root, red, 0, 1.69, -6, 0.011, 12, 'z')
      return e
    })
  }
  ;({ trace: distanceToCover, clearLine, moveBody, clip, planVault } = buildCover(env.blocks))
  opening = pools.grunt.slice(0, 2)
  sheet = group(scene)
  for (let i = 0; i < 28; i++)
    box(sheet, i % 2 ? 0x76818a : 0x51575a, (i - 13.5) * 0.064, 0, 0, 0.08, 0.028, 2.24).rotation.z =
      i % 2 ? 0.58 : -0.58
  bake(sheet)
  const picture = canvas(128, 156, (c) => {
    c.fillStyle = '#fff1d4'
    c.fillRect(0, 0, 128, 156)
    const sky = c.createLinearGradient(0, 7, 0, 85)
    sky.addColorStop(0, '#5296ae')
    sky.addColorStop(1, '#ffbc76')
    c.fillStyle = sky
    c.fillRect(7, 7, 114, 126)
    c.beginPath()
    c.rect(7, 7, 114, 126)
    c.clip()
    const dot = (x, y, r, col) => {
      c.fillStyle = col
      c.beginPath()
      c.arc(x, y, r, 0, PI * 2)
      c.fill()
    }
    dot(28, 33, 12, '#ffdf87')
    dot(112, 146, 94, '#425f5b')
    dot(8, 148, 82, '#678048')
    for (const [x, y, shirt] of [[42, 70, '#e67d36'], [83, 61, '#38848d']]) {
      dot(x, y - 4, 23, '#302229')
      if (x === 42) dot(x - 17, y + 9, 11, '#302229')
      dot(x, y + 49, 32, shirt)
      dot(x, y + 15, 10, '#bc754a')
      dot(x, y, 18, '#df965d')
      for (const dx of [-7, 7]) dot(x + dx, y - 2, 2.5, '#26151d')
      c.beginPath()
      c.arc(x, y + 2, 8, 0.12 * PI, 0.88 * PI)
      c.lineWidth = 2
      c.strokeStyle = '#702d22'
      c.stroke()
    }
  })
  portrait = mesh(
    photo.rig,
    new T.PlaneGeometry(0.21, 0.266),
    new T.MeshBasicMaterial({ map: picture, side: T.DoubleSide }),
    0.16,
    0.38,
    -0.37,
  )
  portrait.rotation.x = -0.45
  projectile = group(scene)
  tube(projectile, 0x48593c, 0, 0, 0, 0.079, 0.17)
  tube(projectile, 0xffb52e, 0, 0.06, 0, 0.081, 0.041)
  tube(projectile, metal, 0, 0.111, 0, 0.04, 0.065)
  box(projectile, black, 0.047, 0.117, 0, 0.13, 0.059, 0.052)
  blast = new T.PointLight(0xff832d, 0, 12)
  scene.add(blast)
  allyLight = new T.PointLight(0x76d9ff, 0, 4)
  scene.add(allyLight)
  heldFrag=projectile.clone()
  hero.rig.add(heldFrag)
  heldFrag.position.set(.25,.3,-.34)
  heldFrag.visible=false
  story=director({env,cam,actors,opening,squad,fx,blast,light:allyLight,sheet,portrait,keys,speak,switchTo,change,report:reportCrew,reset,finish,clip,look:()=>({yaw,pitch}),noise:(b,i,s)=>{blur=b;interference=i;shake=s}})
}
function hideFoes() {
  for (const e of Object.values(pools).flat()) {
    e.root.visible = false
    e.marker.hidden = true
    e.alive = false
  }
}
function speak(id) {
  const [by, line, duration] = dialogue[id] || ['', '', 0]
  msgTime = duration
  $('radio').style.display = line ? 'block' : 'none'
  $('radio').firstElementChild.textContent = by
  $('radio').lastElementChild.textContent = line
  audio.voice(id)
}
function callout(id) {
  if (msgTime > 0 || calloutWait > 0 || ended || delay > 0) return
  calloutWait = 6
  speak(id)
}
function notice(message, sec = 1.3) {
  $('action').textContent = message
  actionTime = sec
}
function spawn(index) {
  wave = index
  delay = 0
  hideFoes()
  let grunt = 0
  enemies = waves[wave].map(([role, x, z], i) => {
    const e = pools[role][role === 'grunt' ? grunt++ : role === 'drone' ? i : 0]
    const heavy = role === 'heavy',
      air = role === 'drone'
    Object.assign(e, {
      alive: true,
      air,
      hp: heavy ? 515 : air ? 85 : role === 'jammer' ? 144 : 91,
      max: heavy ? 515 : air ? 85 : role === 'jammer' ? 144 : 91,
      death: 0,
      phase: i * 2.1,
      origin: V(x, 0, z),
      cool: 1.13 + i * 0.39,
      burst: 0,
      flash: 0,
      stun: 0,
      state: 'advance',
      nextState: 1 + i * 0.72,
    })
    e.root.visible = true
    e.root.position.set(x, air ? 5 : 0, z)
    e.root.rotation.set(0, PI, 0)
    e.rig.rotation.set(0, 0, 0)
    if (!e.air) {
      e.rig.position.y = 0.89
      e.duck = 0
      poseLegs(e, 0, 0)
    }
    e.marker.hidden = false
    if (e.laser) e.laser.visible = true
    e.warning=false
    return e
  })
  grace = 1.08
  $('step').textContent = 'OBJECTIVE 0' + (wave + 1) + '  /  04'
  $('goal').textContent = goals[wave]
  waveTime = 0
  speak(['contact', 'jammer', 'heavy', 'drones'][wave])
}
function reset(playMusic) {
  setAct(5)
  boardTime=0
  hatch(env.van,0)
  env.van.wheel.rotation.z=0
  if (playMusic) release()
  clearTransient()
  resetPoses()
  lowWarning = false
  takedownActive = false
  nextStep = calloutWait = 0
  heldFrag.visible=false
  env.clearLane(false)
  env.road.wreck()
  env.road.gate.visible=env.road.zone.visible=false
  supplied=parcelLocked=false
  allyLight.color.set(0x76d9ff)
  $('black').style.opacity = 0
  sheet.visible = true
  projectile.visible = false
  blast.intensity = 0
  frags = 0
  grenadeLife = crouch = expose = 0
  hideFoes()
  elapsed =
    delay =
    gun =
    reload =
    fireClock =
    knife =
    dash =
    dashWait =
    hitStop =
    lastHit =
    hurt =
    shots =
    hits =
    kills =
    melee =
    hit =
    walk =
    shake =
    yaw =
    blur =
    interference =
    actionTime =
    nextRadar =
      0
  pitch = -0.036
  supportIndex = 0
  supportClock = 1.4
  armor = 65
  hp = 100
  jammed = true
  ammo = [30, 15]
  reserve = [180, 90]
  ended = false
  env.van.roof.visible=true
  pos.copy(start)
  rearGuard(actors)
  crawl(photo,0,1);crawl(quiet,1,1)
  for(const a of squad){
    a.kick=0
    a.aboard=false
    a.vehicle=null
    a.root.visible=a.primary.visible=true
  }
  hero.blade.visible = hero.pistol.visible = portrait.visible = false
  allyLight.intensity = 0
  sheet.position.set(start.x+5,.14,start.z+.51)
  sheet.rotation.set(.09,.72,.11)
  change('play')
  pitch=-.036
  if(playMusic)switchTo(hero)
  if (playMusic) {audio.quiet();audio.music(false)}
  audio.ambience(0, (13 - pos.z) / 26, 0.7, 0)
  $('action').textContent = ''
  spawn(0)
  poseHero(false)
  shoulder(0)
  hud()
}
function targetAtCursor() {
  ray.setFromCamera(center, cam)
  const r = ray.ray
  let dist = distanceToCover(r, 86),
    victim = null,
    head = false
  if (r.direction.y < 0) dist = Math.min(dist, -r.origin.y / r.direction.y)
  for (const e of enemies)
    if (e.alive) {
      const p = e.root.position,
        big = e.role === 'heavy',
        dr = e.air
      const w = dr ? 0.83 : big ? 0.588 : 0.419,
        h = dr ? 0.37 : (e.rig.position.y + 0.928) * e.root.scale.y
      bound.min.set(p.x - w, p.y - (dr ? h : 0), p.z - w)
      bound.max.set(p.x + w, p.y + h, p.z + w)
      if (r.intersectBox(bound, cross)) {
        const d = cross.distanceTo(r.origin)
        if (d < dist) {
          dist = d
          victim = e
          head = !dr && cross.y - p.y > h - 0.355 * e.root.scale.y
        }
      }
    }
  return { victim, head, end: r.at(dist, V()) }
}
function strike(e, damage, blade = false, player = true) {
  if (!e.alive) return
  const before = e.hp
  e.hp = player ? e.hp - damage : Math.max(e.hp - damage, 1)
  e.flash = 0.16
  e.stun = 0.135
  if (player) {
    audio.sfx('tick')
    hit = 0.165
    $('hit').style.color = e.hp <= 0 ? '#ff783c' : '#fff'
  }
  if (before > e.max * 0.56 && e.hp <= e.max * 0.56) {
    fx.sparks(at(e, e.air ? 0 : 1.28), 22, 0x66caff)
    audio.sfx('break')
  }
  if (e.hp <= 0) {
    e.alive = false
    e.death = 0.66
    kills++
    e.marker.hidden = true
    fx.sparks(at(e, e.air ? 0 : 1.23), e.air ? 29 : 14)
    if (e.role === 'jammer') {
      jammed = false
      env.road.zone.visible=true
      audio.ambience(0,.43,0,0)
      speak('restored')
      notice('RADAR ONLINE  /  FRAGS AT REAR BAY', 2)
      nextRadar = 0
    }
    if (e.laser) e.laser.visible = false
    if (blade) melee++
    if (!enemies.some((a) => a.alive)) {
      if (wave === 3) beginExtraction()
      // Let the radar restoration line finish when the jammer falls last.
      else delay = wave === 1 ? Math.max(1.72, msgTime) : 1.72
    }
  }
}
function reloadGun() {
  if(gun>1 || dash>0)return
  if (knife > 0 || reload > 0 || ammo[gun] === guns[gun].size) return
  if (!reserve[gun]) {
    reserve[gun] = guns[gun].size
    notice('AMMO  /  RESUPPLY', 0.7)
  }
  queuedShot = false
  reload = guns[gun].time
  audio.sfx('reload')
  callout('reload')
}
function tossGrenade() {
  if (!supplied) {
    audio.sfx('locked')
    notice(jammed?'LOCKED  /  ELIMINATE JAMMER':'LOCKED  /  F AT REAR BAY')
    return
  }
  if (!frags) {
    notice('NO FRAGS LEFT')
    return
  }
  if (grenadeLife > 0 || dash > 0 || knife > 0 || reload > 0) return
  frags--
  grenadeLife = 1.48
  projectile.visible = true
  projectile.position.copy(at(hero, 1.43)).addScaledVector(right(), 0.18)
  expose = 0.54
  // A mouse turn and a throw can arrive between two rendered frames.
  shoulder(0)
  const target = targetAtCursor().end
  velocity.copy(target).sub(projectile.position).clampLength(0, 28).divideScalar(1.24)
  velocity.y += 6.2
  audio.sfx('throw')
  callout('frag')
}
function fragStep(dt) {
  blast.intensity *= Math.exp(-dt * 12)
  if (grenadeLife <= 0) return
  const p = projectile.position
  const old = p.clone(),
    normal = V()
  // Integrate the ballistic arc up to the fuse time, including glancing rebounds.
  let remaining = Math.min(grenadeLife, dt)
  while (remaining > 1e-7) {
    const h = Math.min(1 / 120, remaining)
    remaining -= h
    old.copy(p)
    p.addScaledVector(velocity, h)
    p.y -= 5 * h * h
    velocity.y -= 10 * h
    projectile.rotation.x += h * 7
    if (clip(old, p, normal)) {
      const v = velocity.dot(normal)
      if (v < 0) {
        velocity
          .addScaledVector(normal, -v)
          .multiplyScalar(0.74)
          .addScaledVector(normal, -v * 0.34)
        if (v < -3) audio.sfx('bounce')
      }
    }
  }
  grenadeLife = Math.max(0, grenadeLife - dt)
  if (grenadeLife <= 0) {
    projectile.visible = false
    audio.sfx('crash')
    shake = 0.15
    fx.sparks(p, 48)
    blast.position.copy(p)
    blast.intensity = 340
    for (const e of enemies)
      if (e.alive) {
        const d = p.distanceTo(at(e, e.air ? 0 : 0.76))
        if (d < 6 && clearLine(p, at(e, e.air ? 0 : 0.94))) strike(e, 390 * (1 - d / 6))
      }
  }
}
function fire(held = false) {
  if (ended || grenadeLife > 1.19) return
  if (fireClock > 0 || reload > 0 || knife > 0 || dash > 0) return
  if(gun===2){if(!held)takedown();return}
  if(gun===3){if(!held)tossGrenade();return}
  if (ammo[gun] === 0) {
    reloadGun()
    return
  }
  if (crouch > 0.2) {
    queuedShot = true
    expose = 0.68
    return
  }
  queuedShot = false
  // A click can follow a mouse turn before the next movement frame.
  // Update the barrel to the same heading and elevation as the camera.
  poseHero(false)
  const { victim, head, end } = targetAtCursor()
  const weapon = gun ? hero.pistol : hero.primary
  const from = weapon.localToWorld(V(0, 0, gun ? -0.254 : -0.728))
  // A shoulder camera can see around a wall while the barrel is still behind it.
  const origin = at(hero, hero.rig.position.y + 0.374)
  const gripPoint = weapon.localToWorld(V())
  let blocked = clip(origin, gripPoint)
  if (blocked) from.copy(gripPoint)
  else blocked = clip(gripPoint, from)
  if (blocked) end.copy(from)
  else blocked = clip(from, end)
  expose = 0.68
  ammo[gun]--
  if(ammo[gun]===3 || !ammo[gun])audio.sfx("dry")
  shots++
  fireClock = guns[gun].rate + (held ? Math.max(-0.1, fireClock) : 0)
  shake = 0.036
  pitch = Math.min(1.22, pitch + 0.0048)
  audio.sfx(gun ? 'pistol' : 'rifle')
  fx.shot(from.distanceToSquared(end) < 0.001 ? origin : from, end, true)
  if (victim && !blocked) {
    hits++
    strike(victim, guns[gun].damage * (head ? 2.35 : 1))
    fx.sparks(end, 7)
  } else {
    fx.sparks(end, 5)
    if (Math.random() < 0.34) audio.sfx('ricochet')
  }
}
function takedown() {
  if (knife > 0 || dash > 0 || grenadeLife > 1.19) return
  let target = null,
    d = 2.8
  for (const e of enemies)
    if (e.alive && !e.air) {
      const diff = e.root.position.clone().sub(pos)
      if (
        diff.length() < d &&
        forward().dot(diff.clone().normalize()) > -0.05 &&
        clearLine(at(hero, 0.92), at(e, 0.92))
      ) {
        d = diff.length()
        target = e
      }
    }
  if (!target) {
    takedownActive = false
    notice('KNIFE  /  GET CLOSER', 0.65)
    knife=.31
    audio.sfx('throw')
    return
  }
  const diff = target.root.position.clone().sub(pos)
  yaw = Math.atan2(-diff.x, -diff.z)
  moveBody(pos, diff.normalize().multiplyScalar(Math.max(0, d - 0.94)))
  queuedShot = false
  takedownActive = true
  knife = 0.49
  hitStop = 0.092
  shake = 0.07
  reload = 0
  audio.sfx('knife')
  callout('knife')
  strike(target, 999, true)
}
function takeDamage(e) {
  if (grace > 0 || (dash > 0 && vault) || (knife > 0 && takedownActive) || ended) return
  const n = e.role === 'heavy' ? 13 : e.air ? 8 : 9
  hp = Math.max(0, hp - Math.max(n - armor, 0))
  armor = Math.max(0, armor - n)
  const d = e.root.position.clone().sub(pos)
  damageAngle = Math.atan2(d.x, -d.z) + yaw
  hurt = 0.55
  lastHit = 0
  shake = 0.055
  audio.sfx('hit')
  if (hp <= 0) finish(false)
}
function movement() {
  const dx = +keys.has('KeyD') - +keys.has('KeyA'),
    dz = +keys.has('KeyW') - +keys.has('KeyS')
  return forward().multiplyScalar(dz).addScaledVector(right(), dx).normalize()
}
const dashSeconds = 0.39,
  dashLength = 10.6 * dashSeconds
function beginDash() {
  if (dashWait > 0 || knife > 0 || dash>0) return
  queuedShot = false
  travel = movement()
  if (!travel.lengthSq()) travel = forward()
  vault = planVault(pos, travel, dashLength)
  dash = vault?dashSeconds:.61
  dashWait = .72
  audio.sfx('vault')
}
function vaultStep(progress) {
  // Reserve time to climb and descend even when starting flush against cover.
  const { start, enter, exit } = vault
  const rise = Math.max(1.15, enter),
    fall = Math.max(1.15, dashLength - exit)
  const over = exit - enter
  const d = progress * (rise + over + fall)
  const up = Math.min(1, d / rise),
    down = Math.max(0, (d - rise - over) / fall)
  const along = up * enter + clamp(d - rise, 0, over) + down * (dashLength - exit)
  pos.copy(start).addScaledVector(travel, along)
  pos.y = 1.1 * Math.sin(PI * 0.5 * (up - down))
}
function playerStep(dt) {
  const dir = movement(),
    sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !shooting
  const prev = pos.clone()
  const active = Math.max(0, Math.min(dt, dash))
  if (active > 0) {
    dash = Math.max(0, dash - active)
    if (vault) vaultStep(1 - dash / dashSeconds)
    else {
      const q=1-dash/.61
      moveBody(pos,dir.clone().multiplyScalar(active*(sprint?7.5:4.5)))
      pos.y=2.84*q*(1-q)
    }
    if (!dash) {
      if (vault) audio.sfx('vault')
      vault = null
      pos.y = 0
    }
  }
  if (dt > active)
    moveBody(pos, dir.clone().multiplyScalar((dt - active) * (sprint ? 7.5 : gun ? 5.49 : 4.5)))
  const distance = Math.hypot(pos.x - prev.x, pos.z - prev.z)
  const moving = clamp(distance / (Math.max(dt, 0.001) * 4.5), 0, 1)
  const ease = 1 - Math.exp(-dt * 18)
  gait = lerp(gait, moving, ease)
  lateral = lerp(lateral, dir.dot(right()), ease)
  walk += distance * 2.62 * (dir.dot(forward()) < -0.1 ? -1 : 1)
  if (!active && distance > 0) {
    nextStep -= distance
    if (nextStep <= 0) {
      nextStep = 1.18
      audio.sfx('step', Math.cos(walk) * 0.25)
    }
  }
  expose -= dt
  const sheltered = env.blocks.some(
    (b) => b.h < 1.3 && Math.abs(pos.x - b.x) < b.w + 0.21 && Math.abs(pos.z - b.z) < b.d + 0.85,
  )
  crouch = lerp(
    crouch,
    sheltered && dash <= 0 && !shooting && expose <= 0 && knife <= 0 ? 1 : 0,
    1 - Math.exp(-dt * 14),
  )
  if (reload > 0) {
    reload -= dt
    if (reload <= 0) {
      const n = Math.min(guns[gun].size - ammo[gun], reserve[gun])
      ammo[gun] += n
      reserve[gun] -= n
    }
  }
  poseHero(sprint && moving)
}
function poseHero(sprinting) {
  hero.root.position.copy(pos)
  hero.root.rotation.y = yaw
  const tuck = dash > 0 ? Math.sin((PI * dash) / (vault?dashSeconds:.61)) : 0
  const duck = crouch + (!vault ? tuck * 0.36 : 0)
  hero.rig.rotation.set(
    pitch * 0.8 - 0.082 - (sprinting ? 0.16 : 0) - duck * 0.22 - tuck * 0.34,
    knife > 0 ? Math.sin(knife * 7) * 1.4 : 0,
    -0.08 * lateral,
  )
  hero.head.rotation.x = -0.36 * pitch
  hero.rig.position.y = 0.893 - 0.442 * duck - 0.068 * gait - Math.sin(walk * 2) * gait * 0.022 - 0.065 * tuck
  hero.primary.visible = gun === 0 && knife <= 0
  hero.pistol.visible = gun === 1 && knife <= 0
  hero.blade.visible = knife > 0 || gun===2
  heldFrag.visible=gun===3&&supplied&&frags>0&&grenadeLife<=0
  const load = reload > 0 ? Math.sin((PI * reload) / guns[gun].time) : 0
  const swing = knife > 0 ? Math.sin((PI * knife) / 0.49) : 0
  const kick = Math.max(fireClock, 0)
  const throwing = clamp((grenadeLife - 1.06) / 0.42, 0, 1)
  for (const w of [hero.primary, hero.pistol]) {
    w.rotation.set(
      0.082 + pitch * 0.2 + kick * 0.67 - load * 0.57 - (sprinting ? 0.46 : 0),
      load * 0.28,
      -load * 0.84,
    )
    w.position.set(0.18 - 0.066 * load, 0.374 - load * 0.06, -0.263 + kick * 0.24)
  }
  hero.blade.position.set(0.22 - 0.26 * swing, 0.24 + 0.16 * swing, -0.27 - 0.26 * swing)
  hero.blade.rotation.y = -0.75 + 1.36 * swing
  armPose(hero, hero.blade.visible ? hero.blade : gun===3?heldFrag:gun===1?hero.pistol:hero.primary, load, throwing)
  poseLegs(hero, walk, gait, duck, vault ? tuck : 0, lateral)
}
function shoulder(dt) {
  const base = pos.clone().add(V(0, 1.59 - 0.245 * crouch, 0)),
    back = V(0, 0, 1).applyEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))
  const offset = right()
    .multiplyScalar(0.647)
    .addScaledVector(back, 2.29)
  const len = offset.length(),
    limit = distanceToCover(new T.Ray(base, offset.normalize()), len + 0.14)
  cam.position.copy(base).addScaledVector(offset, Math.max(0.09, limit - 0.13))
  cam.position.y = Math.max(0.32, cam.position.y + Math.sin(walk * 2) * gait * 0.019)
  hero.root.visible = limit > 0.61
  cam.rotation.set(
    pitch + rand(-shake, shake) * 0.12,
    yaw + rand(-shake, shake) * 0.115,
    rand(-shake, shake) * 0.083,
    'YXZ',
  )
  cam.fov = 58 + (dash > 0 ? 6 : 0)
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
function face(a, p) {
  const d = p.clone().sub(a.root.position)
  a.root.rotation.y = Math.atan2(-d.x, -d.z)
}
function droneHeight(x, z, altitude) {
  // Ease up before the rotor tips reach the sign, then descend on the far side.
  const panel = env.signPanel
  const gap = Math.max(Math.abs(x - panel.x) - panel.w, Math.abs(z - panel.z) - panel.d)
  return lerp(Math.max(altitude, panel.h + 0.55), altitude, smooth(1.25, 3.5, gap))
}
function opponent(e, dt) {
  const p = e.root.position,
    heavy = e.role === 'heavy',
    jam = e.role === 'jammer',
    d = pos.distanceTo(p)
  if (!e.alive) {
    if (e.death > 0) {
      e.death -= dt
      e.root.rotation.x -= dt * 2.44
      p.y = e.air ? p.y - dt * 6 : Math.sin((0.66 - e.death) * 2.38) * 0.24
      p.addScaledVector(p.clone().sub(pos).normalize(), dt * 1.5)
      if (e.death <= 0) e.root.visible = false
    }
    return
  }
  e.flash -= dt
  e.stun -= dt
  e.cool -= dt
  e.nextState -= dt
  const clock = elapsed + e.phase
  if (e.air) {
    e.state = 'flank'
    p.x = 6.14 * Math.sin(clock * 0.74)
    p.z = lerp(p.z, clamp(pos.z - 12 + Math.sin(clock * 0.76) * 4.4, -23, 6), dt * 0.53)
    p.y = droneHeight(p.x, p.z, 4.84 + Math.sin(clock * 1.7) * 1.07)
    e.rig.rotation.z = Math.cos(clock) * 0.21
    e.cone.position.y = -(p.y + 0.12) * 0.5
    e.cone.scale.y = p.y - 0.12
    e.fans.forEach((f) => (f.rotation.y += dt * 49))
  } else {
    if (e.nextState <= 0) {
      e.state = jam ? 'guard' : heavy || d > 17 ? 'advance' : Math.random() < 0.41 ? 'cover' : 'strafe'
      e.nextState = rand(1.25, 2.94)
    }
    const toward = pos.clone().sub(p)
    toward.y = 0
    toward.normalize()
    let m = V()
    if (!jam && e.stun <= 0) {
      if (e.state === 'advance' && d > (heavy ? 2.3 : 5.3)) m = toward.multiplyScalar(heavy ? 1.66 : 1.34)
      if (e.state === 'strafe') m = V(Math.sin(e.phase + elapsed * 1.47) * 2.46, 0, d > 10 ? 0.61 : 0)
      if (e.state === 'cover') {
        const options = env.blocks.filter((b) => b.h < 1.3 && b.z > p.z - 4 && b.z < p.z + 6)
        const b = options.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]
        if (b) m = V(b.x - p.x, 0, b.z - 0.79 - p.z).clampLength(0, 1.64)
      }
      moveBody(p, m.clone().multiplyScalar(dt))
    }
    const stride = Math.min(1, m.length() * 0.54)
    e.duck = lerp(e.duck, e.state === 'cover' && e.cool > 0.6 ? 1 : 0, 1 - Math.exp(-dt * 10))
    e.rig.rotation.x = e.stun > 0 ? 0.27 : -0.12
    poseLegs(e, clock * 8, stride, e.duck, 0, e.state === 'strafe' ? 0.9 : 0)
    e.rig.position.y = e.legs[0].position.y - 0.021
    e.primary.rotation.x =
      -e.rig.rotation.x +
      Math.atan2(1.18 - crouch * 0.56 - (e.rig.position.y + 0.374) * e.root.scale.y, d) +
      (e.burst ? Math.max(0, e.cool - 0.09) * 1.1 : 0)
    armPose(e)
  }
  face(e, pos)
  if (jam)
    e.rings.forEach((r, j) => {
      const u = (t * 0.673 + j / 3) % 1
      r.scale.setScalar(0.52 + u * 5.19)
      r.material.opacity = (1 - u) * 0.84
      r.position.y = 0.51 + (1 - u) * 1.41
    })
  const src = e.air ? at(e, -0.17) : e.primary.localToWorld(V(0, 0, -0.728))
  const behindCover = !e.air && !clearLine(at(e, (e.rig.position.y + 0.374) * e.root.scale.y), src)
  const dest = at(hero, 1.18 - crouch * 0.56)
  if (heavy) {
    const start = e.rig.localToWorld(V(-0.32, 0.6, -0.21)),
      end = dest.clone()
    clip(start, end)
    e.root.worldToLocal(start)
    e.root.worldToLocal(end)
    e.laser.position.copy(start).lerp(end, 0.5)
    const direction = end.sub(start)
    e.laser.scale.y = direction.length()
    e.laser.quaternion.setFromUnitVectors(Y, direction.normalize())
  }
  if(e.cool<.64 && !e.burst && !e.warning){
    if(heavy||e.air||e.phase===0)audio.sfx(heavy?'charge':e.air?'drone':'grunt',clamp((p.x-pos.x)/9,-.9,.9))
    e.warning=true
  }
  if (e.cool <= 0 && e.stun <= 0) {
    if (!behindCover && clearLine(src, dest)) {
      if (!e.burst) e.burst = heavy ? 5 : e.air ? 2 : 3
      const accurate =
        Math.random() <
        (dash > 0 ? 0.015 : heavy ? 0.48 : e.air ? 0.32 : 0.36) * (movement().lengthSq() ? 0.66 : 1)
      if (!accurate) dest.add(V((Math.random() < 0.5 ? 1 : -1) * rand(0.83, 2.25), rand(-1.36, 1.35), 0.3))
      if (!accurate && clip(src, dest)) fx.sparks(dest, 4)
      fx.shot(src, dest, false)
      audio.sfx('hostile', clamp((p.x - pos.x) / 9, -0.95, 0.95))
      if (accurate) takeDamage(e)
      e.warning=false
      e.cool = Math.max(-dt, e.cool) + (--e.burst > 0 ? 0.178 : rand(1.45, 2.67))
    } else {
      e.state = 'strafe'
      e.cool = 0.3
    }
  }
}
function support(dt, threats) {
  const advance=smooth(0,3.5,elapsed)
  const allies = [side, photo, quiet]
  driver.root.visible=at(driver,1).distanceToSquared(cam.position)>1
  const shooter = allies[supportIndex]
  for (const [i, a] of allies.entries()) {
    const enemy = threats.length ? threats[i % threats.length] : null
    if (enemy) face(a, enemy.root.position)
    a.kick = Math.max(0, a.kick - dt)
    if(a!==side&&advance<1){
      crawl(a,i-1,1,smooth(.64,1,advance))
      if(a===shooter) supportClock=Math.max(supportClock,.12)
      continue
    }
    const run=0
    const peek=a===shooter?1-smooth(.05,.44,supportClock):0
    const duck=(1-peek)*(a.kick>0?0:.87)
    poseLegs(a,0,0,duck)
    a.rig.position.y = a.legs[0].position.y - 0.02
    // Avoid covering the sight when the chase camera crosses a teammate.
    const offset = at(a, a.rig.position.y + 0.28).sub(cam.position)
    const along = offset.dot(cam.getWorldDirection(V()))
    a.root.visible = !(along > -0.35 && along < 3.1 && offset.lengthSq() - along * along < 0.43)
    a.rig.rotation.x = -0.13 - 0.19 * run + 0.021 * Math.sin(t * 3 + i) - 0.16 * duck
    a.head.rotation.y = 0.1 * Math.sin(t * 2 + i)
    const target = enemy && at(enemy, enemy.air ? 0 : 1.29)
    const chest = at(a, a.rig.position.y + 0.374)
    a.primary.rotation.x =
      -a.rig.rotation.x + (target ? Math.atan2(target.y - chest.y, target.distanceTo(chest)) : 0) + a.kick
    armPose(a)
    if (a === shooter && enemy && supportClock <= 0) {
      const muzzle = a.primary.localToWorld(V(0, 0, -0.728))
      if (clearLine(chest, muzzle) && clearLine(muzzle, target)) {
        fx.shot(muzzle, target, true)
        audio.sfx('hostile', clamp((muzzle.x - pos.x) / 7, -0.9, 0.9))
        strike(enemy, 9, false, false)
        a.kick = 0.18
      }
      supportClock = rand(1.4, 2.25)
      supportIndex = (supportIndex + 1) % allies.length
    }
  }
}
function gameplay(dt) {
  elapsed += dt
  hurt -= dt
  hit -= dt
  lastHit += dt
  knife -= dt
  fireClock = Math.max(0, fireClock) - dt
  if (!shooting || reload > 0 || dash > 0 || knife > 0) fireClock = Math.max(0, fireClock)
  dashWait -= dt
  grace -= dt
  supportClock -= dt
  actionTime -= dt
  if (lastHit > 4) armor = Math.min(65, armor + dt * 12)
  if (lastHit > 6) hp = Math.min(100, hp + dt * 4)
  if (actionTime <= 0) $('action').textContent = crouch > 0.85 ? 'IN COVER  /  FIRE TO PEEK' : ''
  waveTime += dt
  calloutWait -= dt
  if (hp < 40 && !lowWarning && msgTime <= 0 && calloutWait <= 0) {
    callout('cover')
    lowWarning = true
  }
  if (waveTime >= 6 && waveTime - dt < 6 && (wave === 0 || wave === 3)) callout(wave ? 'sweep' : 'scan')
  if (delay > 0) {
    delay -= dt
    if (delay <= 0) {
      armor = Math.min(65, armor + 26)
      hp = Math.min(100, hp + 15)
      spawn(wave + 1)
    }
  }
  playerStep(dt)
  shoulder(dt)
  fragStep(dt)
  if (mode!=='play')return
  if (shooting || queuedShot) fire(true)
  if (mode!=='play')return
  for (const e of enemies) {
    opponent(e, dt)
    if (ended) return
  }
  const threats = enemies.filter((e) => e.alive)
  const live = threats.length
  support(dt, threats)
  audio.ambience(0, clamp((13 - pos.z) / 26, 0.18, 1), jammed ? 0.7 : 0, wave === 3 ? live * 0.25 : 0)
  interference = jammed && Math.sin(4 * t) > 0.98 ? 0.13 : 0
  hud()
}
function progressRing(fraction){
  const ring=$('ring')
  ring.toggleAttribute('hidden',fraction<=0)
  if(fraction>0)ring.style.strokeDasharray=(1-fraction)*100+' 100'
}
function waypoint(){
  const diff=bay.clone().sub(pos)
  const d=diff.length()
  const extracting=mode==='extract'
  const active=extracting||(!jammed&&!supplied)
  if(!active){$('waypoint').textContent='';return}
  const turn=diff.dot(right())
  const direction=diff.dot(forward())>.8*d?'↑':turn<0?'◀':'▶'
  $('waypoint').textContent=d<1.92?(extracting?'F   /   LOCK PARCEL & BOARD':'F   /   COLLECT 2 FRAG GRENADES'):
    direction+'   REAR BAY   ·   '+Math.ceil(d)+' M   /   '+(extracting?'EXTRACT':'FRAGS')
}
function interact(){
  if (mode === 'play' && (jammed || supplied)) {
    notice(jammed ? 'ELIMINATE THE JAMMER FIRST' : 'BAY EMPTY')
    audio.sfx('locked')
    return
  }
  // The waypoint already updates direction and range every frame.
  if(pos.distanceTo(bay)>=1.92)return
  if(dash>0){notice('LAND FIRST',dash);return}
  if(mode==='extract')return beginBoarding()
  supplied=true;frags=2
  audio.sfx('latch')
  env.road.zone.visible=false
  notice(gun===3?'2 FRAGS   /   LEFT CLICK TO THROW':'2 FRAGS   /   Q OR E TO EQUIP')
  waypoint()
}
function hud() {
  waypoint()
  $('guide').textContent=mode==='extract'?'WASD  MOVE   ·   SPACE  JUMP / VAULT   ·   F  LOCK & BOARD':
    'WASD  MOVE  ·  SPACE  JUMP / VAULT  ·  MOUSE  AIM  ·  LEFT  ATTACK\nRIGHT  RELOAD  ·  Q / E  WEAPONS  ·  F  BAY  ·  ESC  PAUSE'
  progressRing(reload>0?reload/guns[gun].time:0)
  $('mag').textContent=gun<2?String(ammo[gun]).padStart(2,'0'):gun===2?'∞':supplied?String(frags):'—'
  $('mag').style.color=gun<2&&ammo[gun]<4?'#ff8955':''
  $('reserve').textContent=gun<2?'/ '+reserve[gun]:''
  $('weaponIcon').setAttribute('href',['#rifle','#pistol','#blade','#frag'][gun])
  $('weaponName').textContent=reload>0?'RELOADING  '+reload.toFixed(1)+' s':gun===2?'COMBAT KNIFE':gun===3?'FRAG GRENADE':guns[gun].name
  $('grenade').textContent = jammed ? 'LOCKED  /  JAMMED' : !supplied?'LOCKED  /  REAR BAY':'FRAG  ×  ' + frags
  $('hp').textContent = Math.ceil(hp)
  $('ap').textContent = Math.ceil(armor) + ' AR'
  $('health').style.strokeDasharray = hp + ' 100'
  $('armor').style.strokeDasharray = (armor / 65) * 100 + ' 100'
  $('health').style.stroke = hp < 30 ? '#ff4236' : '#ffffff'
  $('hit').style.opacity = hit > 0 ? 1 : 0
  $('reticle').style.setProperty('--spread', 11 + Math.max(0, fireClock) * 49 + 'px')
  $('damage').style.opacity = Math.max(hurt * 1.35, hp < 32 ? 0.25 : 0)
  $('bearing').style.opacity = hurt * 3
  $('bearing').style.transform = 'translate(-50%,-50%) rotate(' + damageAngle + 'rad)'
  $('hint').textContent =
    document.pointerLockElement || elapsed < 1
      ? ''
      : $('world').requestPointerLock
        ? 'FREE AIM  /  ESC TO PAUSE'
        : 'FREE AIM  /  MOVE TO EDGES TO TURN'
  if(mode==='extract'){
    $('progress').textContent='ALL 5 ALIVE  /  THREATS CLEAR'
    radar(pos,yaw,[],false,t)
    return
  }
  const count = enemies.filter((e) => e.alive).length
  $('progress').textContent =
    delay > 0
      ? 'SECTOR CLEAR'
      : count +
        (count === 1 ? ' HOSTILE  ·  ' : ' HOSTILES  ·  ') +
        Math.floor(elapsed / 60) +
        ':' +
        String(Math.floor(elapsed % 60)).padStart(2, '0')
  let behind = false
  const sides = { left: 0, right: 0 }
  for (const e of enemies)
    if (e.alive) {
      const a = at(e, e.air ? 0.64 : (e.rig.position.y + 1.19) * e.root.scale.y).project(cam)
      const outside = Math.abs(a.x) > 0.96 || a.z > 1 || a.z < 0 || Math.abs(a.y) > 0.89
      e.marker.className = ''
      e.marker.hidden = false
      if (outside) {
        const diff = e.root.position.clone().sub(pos)
        const rear = diff.dot(forward()) < 0
        behind ||= rear
        const side = diff.dot(right()) < 0 ? 'left' : 'right'
        const vertical = !rear && Math.abs(a.x) < 0.96
        const edge = vertical ? (a.y > 0 ? 'up' : 'down') : side
        e.marker.className = 'edge ' + edge
        e.marker.textContent = ''
        e.marker.style.left = (vertical ? clamp(50 + a.x * 50, 32, 68) : side === 'left' ? 3 : 97) + '%'
        e.marker.style.top = (vertical ? (a.y > 0 ? 17 : 79) : 45 + 6 * sides[side]++) + '%'
        continue
      }
      if (!e.marker.hidden) {
        e.marker.style.left = 50 + a.x * 50 + '%'
        e.marker.style.top = 50 - a.y * 50 + '%'
        e.marker.textContent =
          e.role === 'heavy'
            ? 'COMMANDER  ' + Math.ceil((e.hp / e.max) * 100) + '%'
            : e.role === 'jammer'
              ? 'JAMMER'
              : e.air
                ? 'DRONE'
                : ''
        e.marker.style.color = e.flash > 0 ? '#ff8159' : 'white'
      }
    }
  if (behind && elapsed > 4) callout('flank')
  if (elapsed >= nextRadar) {
    radar(pos, yaw, enemies, jammed, t)
    nextRadar = elapsed + 0.069
  }
}
function release() {
  keys.clear()
  releasePointer()
}
function releasePointer() {
  queuedShot = shooting = false
  lastCursor = null
  aimX = aimY = 0
}
function grade(time, accuracy, knives) {
  const bonus = knives * 5
  const adjusted = Math.max(0, time - bonus)
  const rank =
    adjusted < 95 && accuracy >= 55
      ? 'S'
      : adjusted < 140 && accuracy >= 35
        ? 'A'
        : adjusted < 200 && accuracy >= 20
          ? 'B'
          : 'C'
  return { rank, bonus }
}
function beginExtraction(){
  if(mode!=='play')return
  change('extract')
  hitStop=knife=reload=fireClock=grenadeLife=blast.intensity=hit=hurt=0
  projectile.visible=false
  env.road.zone.visible=true
  $('step').textContent='ACT 06   /   EXTRACTION'
  $('goal').textContent='SECURE THE CRYO-VAULT'
  $('action').textContent=''
  actionTime=0
  interference=0
  nextRadar=0
  audio.ambience(0,.18,0,0)
  speak('extract')
  hud()
}
function extract(dt){
  elapsed+=dt
  dashWait-=dt;expose=Math.max(0,expose)
  actionTime-=dt
  if(actionTime<=0)$('action').textContent=''
  playerStep(dt)
  shoulder(dt)
  for(const e of enemies)if(!e.alive)opponent(e,dt)
  support(dt,[])
  hud()
}
function beginBoarding(){
  if(mode!=='extract'||parcelLocked)return
  parcelLocked=true
  change('boarding')
  env.road.seal.material=env.road.green
  env.road.zone.visible=false
  boardTime=0
  clearTransient()
  resetPoses()
  hideFoes()
  hero.pistol.visible=hero.blade.visible=heldFrag.visible=projectile.visible=false
  blast.intensity=grenadeLife=hitStop=interference=shake=0
  audio.quiet()
  audio.sfx('latch')
  speak('board')
  board(0)
}
function board(dt){
  const old=boardTime
  boardTime=Math.min(boardingEnd,boardTime+dt)
  const crossing=(s)=>old<s && boardTime>=s
  boardingShot(actors,env.van,cam,allyLight,boardTime)
  reportCrew()
  const count=squad.filter(a=>a.aboard).length
  $('aboard').textContent=count+' / '+squad.length+' ABOARD'
  audio.ambience(.37,.27,0,0)
  if(crossing(.45))audio.sfx('metal')
  if(crossing(8.05))audio.sfx('slam')
  for(let i=0;i<5;i++)if(crossing(1.22+i*1.23))audio.sfx(i?'step':'boot')
  if(crossing(2.6))speak('engine')
  if(crossing(5.65))speak('last')
  if(boardTime>=boardingEnd && count===squad.length)story.startDrive(true)
}
function finish(win) {
  if(ended)return
  won=win
  ended = true
  change('end')
  release()
  document.exitPointerLock?.()
  audio.quiet()
  audio.sfx(win ? 'win' : 'ring')
  audio.voice(win?'clear':'lost')
  $('radio').style.display = 'none'
  const acc = shots ? Math.round((hits * 100) / shots) : 0
  const { rank, bonus } = grade(elapsed, acc, melee)
  $('bonus').textContent = win
    ? 'KNIFE BONUS   −' + bonus + ' s   /   RANK TIME  ' + Math.max(0, elapsed - bonus).toFixed(1) + ' s'
    : ''
  $('outcome').textContent = win ? 'Mission complete' : 'Mission failed'
  const [speaker,text]=dialogue[win?'clear':'lost']
  $('summary').textContent = speaker+'  /  “'+text+'”'
  $('stats').innerHTML = ['CLEAR TIME', 'ACCURACY', 'KNIFE TAKEDOWNS', win ? 'RANK' : 'HOSTILES DOWN']
    .map(
      (s, i) =>
        '<div><small>' +
        (i === 0 && !win ? 'TIME' : s) +
        '</small><span>' +
        [
          Math.floor(elapsed / 60) + ':' + String(Math.floor(elapsed % 60)).padStart(2, '0'),
          acc + '%',
          melee,
          win ? rank : kills,
        ][i] +
        '</span></div>',
    )
    .join('')
  $('retry').textContent = win?'REPLAY':'RETRY CHECKPOINT'
}
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b)
function resetPoses() {
  for (const a of [...operators, ...pools.grunt, pools.heavy[0], pools.jammer[0]]) {
    a.rig.position.y = 0.9
    a.rig.rotation.set(0, 0, 0)
    a.head.rotation.set(0, 0, 0)
    a.primary.rotation.set(0, 0, 0)
    a.primary.position.set(0.18, 0.374, -0.263)
    armPose(a)
    poseLegs(a, 0, 0)
  }
  hero.pistol.rotation.set(0, 0, 0)
  for(const a of squad){a.kick=0;a.root.rotation.set(0,0,0)}
  hero.pistol.position.copy(hero.primary.position)
}
function clearTransient() {
  gait = lateral = damageAngle = 0
  vault = null
  fx.reset()
  audio.clearEffects()
}
function beginFilm(){
  supplied=parcelLocked=false
  clearTransient()
  resetPoses()
  hideFoes()
  env.clearLane(false)
  env.road.zone.visible=false
  env.van.roof.visible=true
  allyLight.color.set(0x76d9ff)
  hero.pistol.visible=hero.blade.visible=heldFrag.visible=projectile.visible=false
  ended=false
  hitStop=blur=shake=interference=elapsed=boardTime=blast.intensity=allyLight.intensity=0
  $('black').style.opacity=0
  audio.quiet()
  story.startDrive()
}
const active=()=>mode!=='menu'&&mode!=='end'
let hadLock=false,skipMouse=false
function capture(){
  if(!active()||paused||document.pointerLockElement)return
  try{$('world').requestPointerLock?.()?.catch(()=>{})}catch{}
}
function launch(intro){
  if(active())return
  $('error').hidden=true
  paused=false
  try{
    audio.audioStart()
    if(!gfx){init();prepare()}
    if(intro)beginFilm()
    else reset(true)
    capture()
    const id=++runId
    previous=performance.now()
    requestAnimationFrame(now=>frame(now,id))
  }catch(err){
    audio.quiet();document.exitPointerLock?.();change('menu')
    $('error').hidden=false
    $('error').textContent='Unable to start. Check WebGL 2 and hardware acceleration. '+err.message
    console.error(err)
  }
}
function pause(){
  if(!active())return
  paused=!paused
  release()
  previous=performance.now()
  if(paused){
    hadLock=false
    document.exitPointerLock?.()
    audio.suspend()
    $('pause').showModal()
  }else{
    $('pause').close()
    audio.resume()
    capture()
  }
}
$('pause').oncancel=e=>{e.preventDefault()}
$('resume').onclick=pause
$('quality').onclick=()=>{
  high=!high;$('grade').textContent=high?'HIGH':'MEDIUM';gfx?.size(high)
}
addEventListener('resize',()=>gfx?.size(high))
$('start').onclick=()=>launch(true)
$('skip').onclick=()=>launch(false)
$('retry').onclick=()=>launch(won)
$('back').onclick=$('quit').onclick=()=>{
  $('pause').close()
  paused=false;hadLock=false
  audio.quiet();audio.resume();speak(null)
  change('menu');runId++
  document.exitPointerLock?.()
}
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement){
    if(!active()||paused){document.exitPointerLock?.();return}
    hadLock=true
    aimX=aimY=0;lastCursor=null;skipMouse=true
  }else{
    const lost=hadLock;hadLock=false
    releasePointer()
    if(lost&&active()&&!paused)pause()
  }
})
addEventListener('blur',()=>{
  release()
  if(!paused&&active())pause()
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&active())pause()})
function cycle(step){
  if (knife > 0) return
  gun=(gun+step+4)%4
  queuedShot=shooting=false
  reload=0
  if(gun===3&&!supplied){
    notice(jammed?'LOCKED  /  ELIMINATE JAMMER':'LOCKED  /  F AT REAR BAY')
    audio.sfx('locked')
  }
  poseHero(false);hud()
}
addEventListener('keydown',e=>{
  if(e.repeat||$('help').open)return
  const k=e.code
  if(k==='KeyM')$('soundButton').click()
  if(!active())return
  if(k==='Escape'||k==='KeyP'){
    e.preventDefault()
    if(!paused||k==='KeyP')pause()
    return
  }
  if(paused)return
  keys.add(k)
  if(k==='Space')e.preventDefault()
  if(mode==='recover'&&(k==='Space'||k==='KeyF'))story.lift()
  if(mode!=='play'&&mode!=='extract')return
  if(k==='KeyF')interact()
  if(k==='Space')beginDash()
  if(mode==='play'&&(k==='KeyQ'||k==='KeyE'))cycle(k==='KeyQ'?-1:1)
})
addEventListener('keyup',e=>keys.delete(e.code))
$('world').oncontextmenu=e=>e.preventDefault()
$('world').onmousedown=e=>{
  if(!active()||paused)return
  e.preventDefault()
  if(e.button===2){
    if(mode==='play'){reloadGun();hud()}
    if(mode==='suppress')story.reload()
    return
  }
  if(e.button!==0)return
  if(mode==='suppress'){
    shooting=true
    story.shoot()
  }
  if(mode==='play'){
    shooting=gun<2
    shoulder(0);fire()
  }
}
addEventListener('mouseup',e=>{if(e.button===0)shooting=false})
const looking=()=>['play','extract','suppress','drive','escape'].includes(mode)
function turn(dx,dy){
  yaw-=dx
  pitch=clamp(pitch-dy,-.92,1.22)
  if(mode==='suppress'||mode==='drive'||mode==='escape'){
    yaw=clamp(yaw,-1.16,1.16)
    pitch=clamp(pitch,-.38,.49)
  }
}
addEventListener('mousemove',e=>{
  if(!looking()||paused)return
  let dx=e.movementX,dy=e.movementY
  if(!document.pointerLockElement){
    dx=lastCursor?e.clientX-lastCursor.x:0
    dy=lastCursor?e.clientY-lastCursor.y:0
    lastCursor={x:e.clientX,y:e.clientY}
    aimX=(e.clientX/innerWidth)*2-1
    aimY=(e.clientY/innerHeight)*2-1
  }else if(skipMouse){
    skipMouse=false
    if(Math.abs(dx)+Math.abs(dy)>120)return
  }
  turn(dx*.00226,dy*.00226)
})
$('world').addEventListener('mouseleave',()=>{if(!document.pointerLockElement)releasePointer()})
function tick(real){
  if(paused||ended||!active())return
  if(!document.pointerLockElement&&looking()){
    turn(Math.sign(aimX)*Math.max(0,Math.abs(aimX)-.69)*real*5,Math.sign(aimY)*Math.max(0,Math.abs(aimY)-.78)*real*3)
  }
  if(tagTime>0){
    tagTime-=real
    if(tagTime<=1e-6)$('pov').textContent=''
  }
  msgTime-=real
  if(msgTime<=0)$('radio').style.display='none'
  if(hitStop>0){hitStop-=real;return}
  const dt=real*(mode==='recover'&&story.state().heave!==null?.3:1)
  t+=dt
  shake*=Math.exp(-dt*12)
  if(mode==='play')gameplay(real)
  else if(mode==='extract')extract(real)
  else if(mode==='boarding')board(real)
  else{
    if(mode==='escape')elapsed+=real
    story.update(real,shooting)
    if(mode==='suppress')progressRing(story.state().loading/1.29)
  }
  const follow=env.van.g.position.z
  const offset=Math.abs(follow)>20?follow:0
  env.sun.position.z=-35+offset
  env.sun.target.position.z=-6+offset
  env.road.animate(t)
  fx.ground(squad.concat(mode==='play'?enemies:opening))
  fx.update(dt,t)
}
function frame(now, id) {
  if (id !== runId || ended) return
  const dt = clamp((now - previous) * 0.001, 0, 0.1)
  previous = now
  if (!paused) {
    tick(dt)
    gfx.render(t, blur, interference)
  }
  if (!TEST) requestAnimationFrame((ts) => frame(ts, id))
}
if (TEST)
  window.probe = {
    grade,
    bay:()=>bay.clone(),
    finite:()=>{let ok=true;scene.updateMatrixWorld();scene.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))ok=false});return ok&&cam.matrixWorld.elements.every(Number.isFinite)},
    droneHeight,
    crew:()=>squad.map(a=>({
      id:a.id, role:a.role, vehicle:a.vehicle, aboard:a.aboard,visible:a.root.visible, weapon:!!a.primary, armed:!!a.primary?.visible,
      position:a.root.position.clone(), local:env.van.g.worldToLocal(a.root.position.clone()),
      seated:a.seat, kick:a.kick||0, uuid:a.root.uuid
    })),
    audio: audio.audioState,
    voices: inspectVoices,
    moveTo(x,z){pos.set(x,0,z);hero.root.position.copy(pos);shoulder(0)},
    resetAt(x = -1, z = 7.56, angle = 0) {
      release()
      reset(false)
      pos.set(x, 0, z)
      hero.root.position.copy(pos)
      yaw = angle
      shoulder(0)
    },
    simulate(hz, seconds) {
      for (let j = 0; j < Math.round(hz * seconds); j++) tick(1 / hz)
    },
    line(a, b) {
      return clearLine(V(...a), V(...b))
    },
    rebound(start, v) {
      projectile.position.copy(V(...start))
      velocity.copy(V(...v))
      grenadeLife = 1
      fragStep(0.05)
      grenadeLife = 0
      return { pos: projectile.position.clone(), velocity: velocity.clone() }
    },
    obstruction() {
      // Near sign post lies on the barrel axis but beside the camera ray.
      const e = enemies[0]
      e.root.position.set(6.027, 0, -16)
      shoulder(0)
      const aligned = targetAtCursor().victim === e
      fire()
      return { aligned, hits, shots }
    },
    boots: () => hero.boots.map((b) => b.localToWorld(V(0, -0.09, 0)).y),
    view: () => ({
      pitch,
      yaw,
      cam: cam.position.clone(),
      scale: hero.root.scale.y,
      rig: hero.rig.position.y,
    }),
    targets: () => enemies.map((e) => e.root.position.clone()),
    grenadeVelocity: () => velocity.clone(),
    step(seconds, draw = true) {
      for (let i = 0; i < Math.round(seconds * 60); i++) tick(1 / 60)
      if (draw) gfx.render(t, blur, interference)
    },
    state: () => ({
      mode,act,boardTime,door:env.van.door.position.z,
      story:story.state(),controlled,tagTime,parcelLocked,supplied,reload,
      truck:env.van.g.position.clone(),scout:env.road.scout.position.clone(),escort:env.road.escort.position.clone(),
      elapsed,
      wave,
      hp,
      armor,
      jammed,
      hits,
      shots,
      ammo,
      kills,
      melee,
      gun,
      knife,
      pos,
      frags,
      grenadeLife,
      crouch,
      paused,
      yaw,
      enemies: enemies.filter((e) => e.alive).map((e) => e.role),
      calls: gfx.renderer.info.render.calls,
    }),
    aim(index) {
      const e = enemies.filter((e) => e.alive)[index]
      if (!e) return false
      const d = at(e, e.air ? 0 : 1.48)
        .sub(pos)
        .sub(V(0, 1.59, 0))
      yaw = Math.atan2(-d.x, -d.z) + Math.asin(0.647 / Math.hypot(d.x, d.z))
      pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
      shoulder(0)
      return targetAtCursor().victim === e
    },
    fire,
    near() {
      const e = enemies.find((e) => e.alive)
      pos.copy(e.root.position)
      pos.z += 1.65
      yaw = 0
      hero.root.position.copy(pos)
    },
  }
