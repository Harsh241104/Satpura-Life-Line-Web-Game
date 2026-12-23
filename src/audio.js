import dialogue from './dialogue.json'
import { loadVoices, recording } from './radio.js'
// Audio is scheduled on the hardware clock, independently of cinematic time dilation.
let ctx,
  master,
  filter,
  score,
  wide,
  noise,
  step,
  next,
  playing,
  rotor,
  jammer,
  engine,
  fire,
  muted = false
let speech,
  musicBus,
  effectsBus,
  channel,
  weather,
  diesel, tires, wind, chirpTime=0
const transients=new Set(), notesPlaying=new Set()
let request = 0, currentLine = null
const radioTones = { Prakash: 540, 'UNIT-2': 1830, 'UNIT-3': 810, 'UNIT-4': 1260, 'UNIT-5': 2160 }
export async function voice(id) {
  const ticket = ++request
  currentLine = null
  speech?.stop()
  speech=null
  if(!ctx)return
  musicBus.gain.cancelScheduledValues(ctx.currentTime)
  musicBus.gain.setTargetAtTime(1,ctx.currentTime,.13)
  effectsBus.gain.setTargetAtTime(1,ctx.currentTime,.13)
  if(!id)return
  const buffer = await recording(id)
  // A quit, retry or newer callout can arrive while the MP3 is decoding.
  if (ticket !== request || !buffer) return
  currentLine = id
  const [speaker] = dialogue[id]
  const squelch = radioTones[speaker]
  const src=ctx.createBufferSource()
  speech=src
  src.buffer=buffer
  src.connect(channel)
  hiss(squelch,1.7,.085,.12)
  tone('sine',squelch,squelch*1.07,.055,.035)
  musicBus.gain.setTargetAtTime(.18,ctx.currentTime,.018)
  effectsBus.gain.setTargetAtTime(.52,ctx.currentTime,.018)
  src.onended=()=>{
    if(speech!==src)return
    speech=null
    currentLine=null
    musicBus.gain.setTargetAtTime(1,ctx.currentTime,.15)
    effectsBus.gain.setTargetAtTime(1,ctx.currentTime,.15)
  }
  src.start(ctx.currentTime+.045)
}
export const audioState=()=>({currentLine,notes:notesPlaying.size,effects:transients.size,playing,cutoff:filter?.frequency.value,muted})
function track(source, out) {
  const set = out === master ? transients : notesPlaying
  set.add(source)
  source.onended = () => set.delete(source)
}
export function clearEffects() {
  voice(null)
  for (const source of transients) source.stop()
  transients.clear()
}
function gain(out, v) {
  const g = ctx.createGain()
  g.gain.value = v
  g.connect(out)
  return g
}
function tone(type, f, end, dur, vol, pan = 0, delay = 0, out = master, when, attack = 0.003) {
  if (!ctx) return
  const t = (when ?? ctx.currentTime) + delay,
    o = ctx.createOscillator(),
    env = gain(out === master ? effectsBus : out, 0)
  o.type = type
  o.frequency.setValueAtTime(f, t)
  o.frequency.exponentialRampToValueAtTime(end, t + dur * 0.8)
  const p = ctx.createStereoPanner()
  p.pan.value = pan
  o.connect(p)
  p.connect(env)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(vol, t + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  track(o, out)
  o.start(t)
  o.stop(t + dur + 0.01)
  return o
}
function hiss(f, q, dur, vol, delay = 0, out = master, when, pan = 0) {
  if (!ctx) return
  const t = (when ?? ctx.currentTime) + delay,
    src = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    p = ctx.createStereoPanner(),
    g = gain(out === master ? effectsBus : out, vol)
  src.buffer = noise
  b.type = 'bandpass'
  b.frequency.value = f
  b.Q.value = q
  p.pan.value = pan
  src.connect(b)
  b.connect(p)
  p.connect(g)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  track(src, out)
  src.start(t, Math.random())
  src.stop(t + dur + 0.01)
}
function bed(f, q) {
  const src = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    g = gain(effectsBus, 0)
  b.type = 'bandpass'
  b.frequency.value = f
  b.Q.value = q
  src.buffer = noise
  src.loop = true
  src.connect(b)
  b.connect(g)
  src.start()
  return g
}
function hum(out, f, type) {
  const o = ctx.createOscillator()
  o.frequency.value = f
  o.type = type
  o.connect(out)
  o.start()
  return o
}
export function audioStart() {
  if (!ctx) {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    try {
      ctx = new Context()
      setupAudio()
    } catch (error) {
      // A browser may expose Web Audio but fail to initialize one of its nodes.
      // Leave the mission playable with subtitles and allow the next launch to retry.
      ctx?.close?.().catch(() => {})
      ctx = null
      console.warn('Audio unavailable. Continuing with subtitles.', error)
      return
    }
  }
  ctx.resume().catch(() => {})
}
function setupAudio() {
    loadVoices(ctx)
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.ratio.value = 5
    limiter.connect(ctx.destination)
    master = gain(limiter, muted ? 0 : 0.68)
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = 0.65
    musicBus = gain(master, 1)
    effectsBus = gain(master, 1)
    filter.connect(musicBus)
    channel = ctx.createBiquadFilter()
    channel.type = 'highpass'
    channel.frequency.value = 90
    const radio = ctx.createBiquadFilter()
    radio.frequency.value = 8400
    channel.connect(radio)
    radio.connect(gain(master, 1.5))
    tires=bed(3910,.75)
    wind=bed(290,.51)
    score = gain(filter, 0)
    wide = gain(score, 0)
    rotor = bed(240, 2)
    hum(gain(rotor, 0.2), 96, 'sawtooth')
    hum(gain(rotor, 0.125), 100, 'sawtooth')
    jammer = bed(2350, 4)
    engine = bed(78, 2)
    diesel=hum(gain(engine, 0.23), 48, 'triangle')
    fire = bed(340, 0.45)
    weather = bed(3700, 0.48)
    setInterval(schedule, 32)
}
export function mute() {
  muted = !muted
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.68, ctx.currentTime, 0.025)
  return muted
}
export function ambience(car, flame, staticLevel, drone) {
  if (!ctx) return
  diesel.frequency.setTargetAtTime(37+car*47,ctx.currentTime,.12)
  tires.gain.setTargetAtTime(car*car*.19,ctx.currentTime,.23)
  wind.gain.setTargetAtTime(car*.24,ctx.currentTime,.21)
  if(car && ctx.currentTime>chirpTime){
    chirpTime=ctx.currentTime+1.8+Math.random()*2
    for(let j=0;j<4;j++)tone('sine',4440,4310,.049,.018,-.75,.077*j)
  }
  weather.gain.setTargetAtTime(car * 0.014 + Math.min(1, flame * 4) * 0.045, ctx.currentTime, 0.15)
  ;[engine, fire, jammer, rotor].forEach((g, i) =>
    g.gain.setTargetAtTime(
      [car * 0.51, flame * 0.28, staticLevel * 0.079, drone * 0.35][i],
      ctx.currentTime,
      0.08,
    ),
  )
}
export function music(muffled) {
  if (!ctx) return
  for (const source of notesPlaying) source.stop()
  notesPlaying.clear()
  const t = ctx.currentTime
  filter.frequency.cancelScheduledValues(t)
  filter.frequency.setValueAtTime(muffled ? 390 : 18000, t)
  wide.gain.cancelScheduledValues(t)
  wide.gain.setValueAtTime(muffled ? 0 : 0.9, t)
  score.gain.cancelScheduledValues(t)
  score.gain.setValueAtTime(muffled ? 0.24 : 0.68, t)
  next = t + 0.025
  step = 0
  playing = true
  schedule()
}
export function drop() {
  if (!ctx) return
  const t = ctx.currentTime
  for (const [param, v] of [
    [filter.frequency, 18500],
    [wide.gain, 1],
    [score.gain, 0.85],
  ]) {
    param.setValueAtTime(param.value, t)
    param.linearRampToValueAtTime(v, t + 1.3)
  }
  hiss(420, 0.6, 1.4, 0.68)
  tone('sine', 166, 31, 1.2, 0.9)
}
export function quiet() {
  if (!ctx) return
  clearEffects()
  playing = false
  for (const source of notesPlaying) source.stop()
  notesPlaying.clear()
  score.gain.cancelScheduledValues(ctx.currentTime)
  score.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
  ambience(0, 0, 0, 0)
}
const notes = [
  0,
  null,
  0,
  3,
  5,
  null,
  3,
  1,
  0,
  null,
  -5,
  null,
  0,
  1,
  3,
  null,
  7,
  null,
  8,
  7,
  5,
  3,
  1,
  null,
  3,
  1,
  0,
  null,
  -5,
  null,
  -2,
  null,
]
function schedule() {
  if (!playing || ctx.state !== 'running') return
  if (next < ctx.currentTime - 0.2) next = ctx.currentTime + 0.01
  while (next < ctx.currentTime + 0.16) {
    const k = step % 16,
      t = next,
      n = notes[step % 32],
      down = [0, 3, 6, 8, 11, 14].includes(k)
    if (down) {
      tone('sine', 168, k === 11 ? 65 : 44, 0.36, 0.78, 0, 0, score, t)
      tone('triangle', 82, 54, 0.31, 0.3, 0, 0, score, t)
      hiss(830, 0.65, 0.085, 0.44, 0, score, t)
    }
    if ([2, 4, 5, 7, 10, 12, 13, 15].includes(k)) {
      tone('triangle', k % 2 ? 297 : 235, 144, 0.145, 0.35, 0, 0, score, t)
      hiss(1970, 1, 0.135, 0.4, 0, wide, t, k % 2 ? 0.7 : -0.7)
    }
    hiss(7900, 1, 0.064, k % 2 ? 0.14 : 0.29, 0, wide, t, k % 2 ? -0.5 : 0.5)
    // Alternating low and high drum strokes, with a fill into each fourth bar.
    const fill = step % 64 >= 56
    if (fill || [0, 3, 7, 8, 10, 14].includes(k)) {
      const side = k % 2 ? 0.58 : -0.58
      tone('sine', k % 2 ? 324 : 186, k % 2 ? 153 : 88, 0.23, 0.28, side, 0, wide, t)
      tone('triangle', k % 2 ? 454 : 316, 189, 0.086, 0.19, side, 0, wide, t)
      if (fill) hiss(1760, 0.6, 0.11, 0.38, 0.066, wide, t, -side)
    }
    if (n !== null && step % 64 < 48) {
      const f = 293.66 * 2 ** (n / 12),
        dur = notes[(step + 1) % 32] === null ? 0.34 : 0.17
      for (const [pan, detune, bus] of [
        [0, 1, score],
        [-0.88, 0.99, wide],
        [0.88, 1.008, wide],
      ]) {
        const o = tone('sawtooth', f * 0.92, f, dur, pan ? 0.073 : 0.13, pan, 0, bus, t, 0.02)
        o.frequency.cancelScheduledValues(t)
        o.frequency.setValueAtTime(f * 0.92, t)
        for (let j = 1; j <= 8; j++)
          o.frequency.linearRampToValueAtTime(
            f * detune * (1 + 0.021 * Math.sin(j * dur * 6)),
            t + (j * dur) / 9,
          )
      }
      tone('square', f * 2.03, f * 2, dur, 0.04, 0, 0, score, t)
    }
    next += 60 / 112 / 4
    step++
  }
}
export function sfx(name, pan = 0) {
  if (!ctx) return
  switch (name) {
    case 'dry':
    case 'locked':
      tone('square',name==='dry'?324:635,130,.098,.09)
      hiss(2350,2,.095,.29)
      break
    case 'tick':
      tone('triangle',1730,960,.083,.23)
      break
    case 'whistle':
      tone('sawtooth',419,2350,.81,.145,pan,0,master,undefined,.68)
      hiss(1390,1.3,.75,.44)
      break
    case 'static':
      hiss(2350,.54,1.72,.84)
      hiss(5700,1.1,1.19,.32)
      break
    case 'brake':
      tone('triangle',812,246,1.46,.32)
      hiss(1510,.71,1.83,.69)
      break
    case 'crawl':
      hiss(794,1.05,.6,.44,0,master,undefined,.44)
      hiss(370,.92,.5,.52,.42)
      break
    case 'gear':
      tone('sawtooth',84,46,.34,.18)
      tone('triangle',128,47,.16,.3)
      break
    case 'horn':
      for(const f of [135,177])tone('sawtooth',f,f-3,.53,.14)
      break
    case 'boot':
      tone('sine',131,42,.24,.44)
      hiss(448,.44,.23,.44)
      break
    case 'drone':
      for(const d of [0,.12])tone('sine',2700,3020,.085,.074,pan,d)
      break
    case 'grunt':
      for(const f of [93,149,760])tone('sawtooth',f,f*.72,.45,.077,pan)
      break
    case 'charge':
      tone('sawtooth',54,72,1.45,.17)
      tone('sine',410,1890,.69,.095,pan,0,master,undefined,.6)
      break
    case 'latch':
    case 'slam':
      tone('sine',name==='slam'?122:240,44,.33,.65)
      for(const d of [0,.13]){
        hiss(1370,.6,.23,.56,d)
        tone('square',360,94,.119,.13,0,d)
      }
      break
    case 'step':
      hiss(1350, 0.53, 0.14, 0.18, 0, master, undefined, pan)
      tone('sine', 119, 59, 0.12, 0.16, pan)
      break
    case 'metal':
      for (const f of [199, 367, 548, 911]) tone('triangle', f, f * 0.92, 0.79, 0.17, pan)
      hiss(1860, 0.45, 0.58, 0.54, 0, master, undefined, pan)
      break
    case 'vault':
      hiss(493, 0.6, 0.29, 0.29)
      tone('sine', 126, 63, 0.21, 0.24)
      break
    case 'throw':
      hiss(1340, 0.6, 0.31, 0.38)
      tone('triangle', 1700, 1650, 0.15, 0.08)
      break
    case 'rifle':
    case 'pistol':
    case 'hostile': {
      const far = name === 'hostile',
        v = far ? 0.3 : 0.89,
        p = name === 'pistol'
      hiss(p ? 4200 : 1960, 0.45, 0.135, v, 0, master, undefined, pan)
      hiss(560, 0.8, 0.48, v * 0.8, 0.014, master, undefined, pan)
      tone('triangle', p ? 258 : 155, 46, 0.24, v, pan)
      if (!far) {
        tone('sine', 4850, 3800, 0.09, 0.075, 0.6, 0.21)
        tone('sine', 3150, 2880, 0.12, 0.05, 0.7, 0.29)
      }
      break
    }
    case 'bounce':
      tone('triangle', 590, 234, 0.14, 0.22)
      hiss(850, 1, 0.09, 0.27)
      break
    case 'ricochet':
      tone('sine', 3900, 790, 0.21, 0.085, pan)
      hiss(6200, 2, 0.1, 0.24)
      break
    case 'ring':
      tone('sine', 3740, 3310, 3.5, 0.117)
      hiss(760, 1, 2, 0.48)
      break
    case 'crash':
      musicBus.gain.setTargetAtTime(.15,ctx.currentTime,.012)
      musicBus.gain.setTargetAtTime(speech ? .24 : 1,ctx.currentTime+.39,.22)
      tone('sine',102,28,1.4,.88)
      for(let i=0;i<9;i++)hiss(880+390*i,2,.22,.26,.05*i,master,undefined,Math.sin(i))

      hiss(369, 0.6, 2, 0.96)
      hiss(2600, 1, 1.5, 0.7)
      tone('sawtooth', 126, 22, 1.1, 0.71)
      break
    case 'break':
      for (let i = 0; i < 6; i++) tone('sine', 1230 + i * 655, 710 + i * 65, 0.19, 0.12, pan, i * 0.02)
      break
    case 'knife':
      tone('triangle',1340,1140,.23,.29,.18,.086)
      hiss(1440, 0.5, 0.21, 0.9)
      tone('sine', 198, 30, 0.32, 0.8, 0, 0.07)
      break
    case 'reload':
      for (const d of [0, 0.39, 0.84]) {
        hiss(2140, 0.8, 0.14, 0.62, d)
        tone('square', 244, 98, 0.075, 0.13, 0, d)
      }
      break
    case 'hit':
      tone('sine', 142, 44, 0.23, 0.58)
      hiss(815, 0.7, 0.22, 0.4)
      break
    case 'radio':
      hiss(1540, 2, 0.18, 0.27)
      tone('sine', 1100, 1100, 0.08, 0.07)
      break
    case 'win':
      for (const [j, f] of [294, 440, 587, 880].entries()) tone('triangle', f, f, 1.4, 0.4, 0, j * 0.18)
      break
  }
}
export function suspend() {
  ctx?.suspend().catch(() => {})
}
export function resume() {
  ctx?.resume().catch(() => {})
}
