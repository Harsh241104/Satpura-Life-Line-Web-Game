import { mute } from './audio.js'
export const $ = (id) => document.getElementById(id)
export function title() {
  const c = $('logotype').getContext('2d')
  c.textBaseline = 'alphabetic'
  c.font = '480px Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif'
  if (c.measureText('I').width === measureFallback()) c.font = '1000 500px Arial,sans-serif'
  function measureFallback() {
    const s = c.font
    c.font = '480px sans-serif'
    const n = c.measureText('I').width
    c.font = s
    return n
  }
  for (const [word, y, color] of [
    ['SATPURA', 0, '#f6f4ed'],
    ['LIFELINE', 453, '#ff782b'],
  ]) {
    c.save()
    c.fillStyle = color
    const m = c.measureText(word)
    c.translate(4, y + 410)
    c.scale(
      1428 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
      406 / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
    )
    c.fillText(word, m.actualBoundingBoxLeft, -m.actualBoundingBoxDescent)
    c.restore()
  }
  c.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 47000; i++) {
    c.fillStyle = 'rgba(0,0,0,' + Math.random() ** 3 * 0.76 + ')'
    const n = Math.random() ** 4 * 5
    c.fillRect(Math.random() * 1440, Math.random() * 870, n, Math.random() * n)
  }
  for (let j = 0; j < 42; j++) {
    const i = document.createElement('i')
    i.style.cssText =
      'left:' +
      Math.random() * 100 +
      '%;animation-duration:' +
      (4 + Math.random() * 8) +
      's;animation-delay:-' +
      Math.random() * 12 +
      's'
    $('cinders').append(i)
  }
  for (const [task, key] of [
    ['Move / drive', 'W A S D'],
    ['Aim / look', 'Mouse'],
    ['Fire / knife / throw', 'Left click'],
    ['Reload', 'Right click'],
    ['Previous / next weapon', 'Q / E'],
    ['Jump / vault / heave', 'Space'],
    ['Heave / bay / board', 'F'],
    ['Sprint', 'Shift'],
    ['Pause / resume', 'Esc / P'],
    ['Toggle sound', 'M'],
  ]) {
    $('bindings').insertAdjacentHTML('beforeend', '<div>' + task + '<kbd>' + key + '</kbd></div>')
  }
  $('controls').onclick = () => $('help').showModal()
  const gameUrl = document.querySelector('link[rel="canonical"]').href
  let copyTimer
  $('copyLink').onclick = async () => {
    try {
      await navigator.clipboard.writeText(gameUrl)
      $('copyStatus').textContent = 'LINK COPIED'
      clearTimeout(copyTimer)
      copyTimer = setTimeout(() => { $('copyStatus').textContent = 'COPY LINK' }, 2400)
    } catch {
      window.prompt('Copy the public game link', gameUrl)
    }
  }
  $('pauseKeys').innerHTML = $('bindings').innerHTML
  $('close').onclick = () => $('help').close()
  $('help').onclick = (e) => {
    const {left, right, top, bottom} = $('help').getBoundingClientRect()
    if (e.target === $('help') && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom))
      $('help').close()
  }
  $('pauseSound').textContent = 'Audio on · M to mute'
  $('soundButton').onclick = () => {
    const muted = mute()
    $('soundIcon').setAttribute('href', muted ? '#mute' : '#sound')
    $('pauseSound').textContent = muted ? 'Audio muted · M to unmute' : 'Audio on · M to mute'
  }
}
export function radar(player, yaw, enemies, jammed, t) {
  const c = $('radar').getContext('2d')
  c.fillStyle = '#091a22e6'
  c.fillRect(0, 0, 300, 300)
  c.save()
  c.translate(150, 150)
  if (jammed) {
    for (let i = 0; i < 560; i++) {
      c.fillStyle = 'rgba(194,211,217,' + Math.random() * 0.48 + ')'
      c.fillRect(Math.random() * 320 - 170, Math.random() * 300 - 150, Math.random() * 70, Math.random() * 5)
    }
    c.fillStyle = '#f32e3269'
    c.fillRect(-150, ((t * 110) % 300) - 150, 300, 12)
  } else {
    c.rotate(yaw)
    c.fillStyle = '#51707f55'
    c.fillRect((-8 - player.x) * 4, -300, 64, 600)
    c.strokeStyle = '#8fc7e344'
    c.strokeRect((-8 - player.x) * 4, -300, 64, 600)
    for (const e of enemies)
      if (e.alive) {
        c.fillStyle = e.role === 'drone' ? '#ffaf4f' : '#ff5242'
        c.beginPath()
        c.arc((e.root.position.x - player.x) * 4, (e.root.position.z - player.z) * 4, 7, 0, Math.PI * 2)
        c.fill()
      }
    c.rotate(-yaw)
    c.rotate(t * 1.9)
    c.strokeStyle = '#54efff'
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(150, 0)
    c.stroke()
  }
  c.restore()
  c.strokeStyle = '#a2cada99'
  c.lineWidth = 2
  for (const r of [49, 99, 148]) {
    c.beginPath()
    c.arc(150, 150, r, 0, Math.PI * 2)
    c.stroke()
  }
  c.beginPath()
  c.moveTo(150, 132)
  c.lineTo(161, 164)
  c.lineTo(150, 159)
  c.lineTo(139, 164)
  c.closePath()
  c.fillStyle = 'white'
  c.fill()
  $('signal').textContent = jammed ? 'SIGNAL JAMMED' : 'RADAR ONLINE'
  $('signal').style.color = jammed ? '#ff6e5e' : '#83edff'
}
