import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const V = (...a) => new T.Vector3(...a),
  PI = Math.PI,
  rand = (a, b) => a + Math.random() * (b - a),
  clamp = T.MathUtils.clamp,
  lerp = T.MathUtils.lerp
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}
const mats = new Map(),
  geos = new Map()
export function mat(color, props = {}) {
  return new T.MeshStandardMaterial({ color, roughness: 0.67, metalness: 0.19, ...props })
}
export const glow = (c, intensity = 3) =>
  new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(intensity) })
export function mesh(p, geo, m, x = 0, y = 0, z = 0) {
  if (typeof m === 'number') {
    if (!mats.has(m)) mats.set(m, mat(m))
    m = mats.get(m)
  }
  const o = new T.Mesh(geo, m)
  p.add(o)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial
  return o
}
function shape(key, create) {
  if (!geos.has(key)) geos.set(key, create())
  return geos.get(key)
}
export function box(p, m, x, y, z, w, h, d, r = 0) {
  const geo = r
    ? shape([w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 1, r))
    : shape('box', () => new T.BoxGeometry())
  const o = mesh(p, geo, m, x, y, z)
  if (!r) o.scale.set(w, h, d)
  return o
}
export function ball(p, m, x, y, z, w, h, d) {
  const o = mesh(
    p,
    shape('sphere', () => new T.SphereGeometry(1, 14, 10)),
    m,
    x,
    y,
    z,
  )
  o.scale.set(w, h, d)
  return o
}
export function tube(p, m, x, y, z, r, h, axis = 'y', ratio = 1, n = 14) {
  const o = mesh(
    p,
    shape('tube' + n + '-' + ratio, () => new T.CylinderGeometry(ratio, 1, 1, n)),
    m,
    x,
    y,
    z,
  )
  o.scale.set(r, h, r)
  if (axis === 'x') o.rotation.z = -PI / 2
  if (axis === 'z') o.rotation.x = PI / 2
  return o
}
export function rod(p, m, a, b, r, ratio = 1, n = 8) {
  const dir = b.clone().sub(a),
    pos = a.clone().lerp(b, 0.5),
    o = tube(p, m, ...pos.toArray(), r, dir.length(), 'y', ratio, n)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
  return o
}
const standard = mat(0xffffff, { vertexColors: true }),
  lit = new T.MeshBasicMaterial({ vertexColors: true })
// Object-space microtexture follows the rig through animation.
standard.onBeforeCompile = (s) => {
  s.vertexShader =
    'varying vec3 localP;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalP=position;')
  s.fragmentShader =
    `varying vec3 localP;
 float grit(vec3 p){
   p=fract(floor(p)*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }\n` +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float speck=grit(localP*260.);
 float dirt=grit(localP*76.)*.24+grit(localP*19.)*.15;
 diffuseColor.rgb*=.55+speck*.48+dirt;
 diffuseColor.rgb+=step(.988,speck)*.018;`,
    )
}
// Bake rigid groups once. Preserve pivots, mapped surfaces and emissive intensity.
export function bake(g) {
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert(),
    list = new Map()
  g.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material,
      shared = m.map || m.transparent || m.vertexColors ? m : m.isMeshBasicMaterial ? lit : standard
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, o.matrixWorld))
    if (shared !== m) {
      const col = new Float32Array(geo.attributes.position.count * 3)
      for (let j = 0; j < col.length; j += 3) m.color.toArray(col, j)
      geo.setAttribute('color', new T.BufferAttribute(col, 3))
    }
    if (!list.has(shared)) list.set(shared, [])
    list.get(shared).push(geo)
  })
  g.clear()
  for (const [m, arr] of list) mesh(g, mergeGeometries(arr), m)
  return g
}
export function canvas(w, h, draw, color = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  if (color) t.colorSpace = T.SRGBColorSpace
  return t
}
export function label(p, text, bg, fg, x, y, z, w, h, rot = 0) {
  const map = canvas(512, 128, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.font = 'bold 84px Arial'
    c.fillText(text, 256, 96, 478)
  })
  const o = mesh(p, new T.PlaneGeometry(w, h), mat(0xffffff, { map }), x, y, z)
  o.rotation.y = rot
  return o
}
export const cyan = glow(0x22beff),
  red = glow(0xff1b0a, 5),
  gold = glow(0xff962b, 4),
  metal = 0x455058,
  black = 0x161921
export function gun(p, pistol = false) {
  const o = group(p),
    len = pistol ? 0.24 : 0.56
  box(o, black, 0, 0, -len * 0.39, 0.084, 0.106, len, 0.017)
  box(o, metal, 0, 0.035, -len * 0.39, 0.087, 0.041, len * 0.98, 0.012)
  box(o, black, 0, -0.08, 0, 0.069, 0.17, 0.084, 0.01).rotation.x = -0.25
  tube(o, black, 0, 0, -len * 0.94, 0.023, pistol ? 0.055 : 0.3, 'z')
  if (!pistol) {
    box(o, black, 0, -0.018, 0.15, 0.085, 0.12, 0.28, 0.02)
    box(o, metal, 0, -0.118, -0.14, 0.065, 0.21, 0.094, 0.013).rotation.x = 0.22
    tube(o, black, 0, 0.098, -0.1, 0.053, 0.17, 'z')
    tube(o, cyan, 0, 0.098, -0.012, 0.033, 0.006, 'z')
    tube(o, metal, 0, 0, -0.675, 0.035, 0.106, 'z')
    for (let j = 0; j < 8; j++) box(o, black, 0, 0.03, -0.26 - j * 0.029, 0.092, 0.061, 0.013)
  }
  return bake(o)
}
export function person(parent, role) {
  const ally = ['hero', 'driver', 'photo', 'quiet', 'phones'].includes(role),
    heavy = role === 'heavy',
    jam = role === 'jammer'
  const root = group(parent),
    rig = group(root, 0, 0.9, 0),
    body = group(rig),
    head = group(rig, 0, 0.68, -0.05)
  const palette = {
    hero: [0x374f55, 0x8bafb0],
    driver: [0x273744, 0xff9a37],
    phones: [0x385354, 0xe89128],
    quiet: [0x3b5035, 0x90a46c],
    photo: [0x404e67, 0xe8e1c6],
  }[role]
  const cloth = ally ? palette[0] : heavy ? 0x4a4040 : 0x342f3a,
    armor = ally ? 0x202d34 : 0x222029,
    trim = ally ? palette[1] : heavy ? 0xff991a : 0xbe3526,
    light = ally ? cyan : heavy ? gold : red
  if (heavy) root.scale.set(1.37, 1.15, 1.28)
  ball(body, cloth, 0, 0.294, 0, 0.256, 0.355, 0.172)
  box(body, armor, 0, 0.29, 0, 0.51, 0.46, 0.36, 0.085)
  box(body, black, 0, 0.022, 0, 0.49, 0.105, 0.36, 0.03)
  tube(body, black, 0, 0.535, 0, 0.171, 0.125)
  box(body, cloth, 0, 0.284, 0.205, 0.408, 0.445, 0.19, 0.055)
  box(body, armor, 0, 0.265, 0.293, 0.34, 0.305, 0.085, 0.032)
  for (let j = 0; j < 4; j++) {
    box(body, cloth, 0, 0.155 + j * 0.061, 0.342, 0.32, 0.035, 0.016, 0.006)
    if(role==="driver")continue
    box(body, trim, (j - 1.5) * 0.109, 0.21, -0.208, 0.1, 0.212, 0.071, 0.015)
    box(body, armor, (j - 1.5) * 0.109, 0.22, -0.232, 0.101, 0.097, 0.04, 0.01)
  }
  if (ally) {
    // Unit markings stay readable from the chase camera and in the cab.
    for (const side of [-1, 1]) {
      box(body, trim, side * 0.161, 0.267, 0.351, 0.016, 0.27, 0.013)
      box(body, black, side * 0.187, 0.046, 0.201, 0.137, 0.144, 0.095, 0.02)
      box(body, cloth, side * 0.187, 0.079, 0.247, 0.134, 0.052, 0.023, 0.008)
      box(head, trim, 0.077 * side, 0.232, 0.009, 0.028, 0.018, 0.123, 0.007)
      box(head, trim, side * 0.15, 0.093, 0.124, 0.032, 0.033, 0.047, 0.005)
    }
    if (role === 'phones') {
      for (const s of [-1, 1]) {
        tube(head, black, s * 0.219, -0.017, 0.02, 0.106, 0.043, 'x')
        mesh(head, new T.TorusGeometry(0.078, 0.012, 6, 22), gold, s * 0.243, -0.017, 0.02).rotation.y =
          PI / 2
      }
      mesh(head, new T.TorusGeometry(0.216, 0.018, 6, 24, PI), trim, 0, 0.028, 0.025)
    }
    if (role === 'photo') {
      box(body, trim, 0, 0.416, 0.318, 0.13, 0.104, 0.019)
      box(body, 0xc32815, 0, 0.416, 0.33, 0.079, 0.023, 0.006)
      box(body, 0xc32815, 0, 0.416, 0.331, 0.023, 0.079, 0.006)
    }
    if (role === 'quiet')
      for (const s of [-1, 1]) {
        tube(head, black, 0.066 * s, 0.19, -0.178, 0.045, 0.123, 'z')
        tube(head, cyan, 0.066 * s, 0.19, -0.243, 0.027, 0.009, 'z')
      }
    if(role==='driver'){
      for(const s of [-1,1]){
        box(body,trim,.153*s,.29,-.18,.07,.44,.026)
        box(body,0xcdd6dc,.153*s,.23,-.196,.07,.045,.01)
      }
      tube(head,trim,0,.111,0,.202,.042,'y',.95,20)
      rod(head, metal, V(-0.212, -0.045, 0.02), V(-0.139, -0.114, -0.2), 0.012)
      box(head, black, -0.123, -0.11, -0.209, 0.072, 0.039, 0.035, 0.012)

    }
  }
  const arms = [],
    forearms = []
  for (const s of [-1, 1]) {
    box(body, black, 0.14 * s, 0.37, 0, 0.071, 0.33, 0.4, 0.02).rotation.z = s * -0.12
    box(body, armor, s * 0.258, 0.03, 0.058, 0.106, 0.159, 0.147, 0.023)
    ball(body, heavy ? trim : cloth, s * 0.261, 0.45, 0, 0.116, 0.13, 0.14)
    ball(body, armor, s * 0.275, 0.468, 0, 0.119, 0.114, 0.15)
    box(body, light, s * 0.296, 0.464, -0.124, 0.111, 0.023, 0.03)
    const arm = group(rig, 0.26 * s, 0.45, 0)
    arms.push(arm)
    tube(arm, cloth, 0, -0.17, 0, 0.089, 0.34, 'y', 1.17)
    ball(arm, armor, 0, -0.34, 0, 0.094, 0.099, 0.091)
    box(arm, armor, s * 0.081, -0.15, 0, 0.04, 0.155, 0.166, 0.018)
    bake(arm)
    const lower = group(rig)
    tube(lower, cloth, 0, -0.157, 0, 0.069, 0.315, 'y', 1.23)
    tube(lower, armor, 0, -0.24, 0, 0.076, 0.086)
    ball(lower, black, 0, -0.34, 0, 0.075, 0.09, 0.071)
    box(lower, metal, s * 0.058, -0.325, 0, 0.035, 0.076, 0.102, 0.012)
    forearms.push(bake(lower))
    if (ally)
      for (let k = 0; k < 3; k++)
        box(body, [0xfa8125, 0xffffff, 0x098645][k], s * 0.391, 0.421 - k * 0.022, 0.004, 0.008, 0.022, 0.125)
  }
  box(body, black, -0.239, 0.35, 0.221, 0.081, 0.257, 0.089, 0.01)
  tube(body, black, -0.24, 0.582, 0.22, 0.009, 0.28)
  box(body, light, 0, 0.45, 0.306, 0.141, 0.018, 0.02)
  if (jam) {
    box(body, red, 0, 0.33, 0.355, 0.31, 0.22, 0.082, 0.024)
    for (const s of [-1, 1]) {
      tube(body, metal, 0.22 * s, 0.68, 0.234, 0.028, 0.83)
      tube(body, red, 0.22 * s, 1.1, 0.234, 0.025, 0.19)
    }
  }
  if (heavy) {
    box(body, metal, -0.32, 0.605, 0, 0.19, 0.136, 0.34, 0.02)
    tube(body, red, -0.32, 0.6, -0.18, 0.04, 0.06, 'z')
  }
  ball(head, black, 0, -0.012, 0, 0.157, 0.204, 0.168)
  box(head, armor, 0, -0.049, -0.131, 0.218, 0.163, 0.115, 0.046)
  ball(head, cloth, 0, 0.092, 0, 0.196, 0.157, 0.212)
  tube(head, armor, 0, 0.059, 0, 0.198, 0.076, 'y', 0.96, 20)
  box(head, black, 0, 0.02, -0.151, 0.337, 0.117, 0.117, 0.036)
  box(head, light, 0, 0.024, -0.211, 0.271, heavy ? 0.055 : 0.027, 0.021, 0.008)
  box(head, armor, 0, 0.14, -0.157, 0.093, 0.101, 0.091, 0.014)
  for (const s of [-1, 1]) {
    tube(head, black, s * 0.181, -0.017, 0.02, 0.089, 0.072, 'x')
    tube(head, role === 'phones' ? gold : metal, s * 0.22, -0.017, 0.02, 0.069, 0.014, 'x')
    box(head, armor, 0.108 * s, 0.139, 0.016, 0.047, 0.045, 0.276, 0.018)
  }
  if (role === 'phones') rod(head, gold, V(0.215, 0, 0), V(0.165, -0.236, 0.122), 0.008)
  box(head, armor, 0, 0.091, 0.192, 0.182, 0.079, 0.047, 0.011)
  for (const s of [-1, 1]) box(head, metal, s * 0.12, 0.062, 0.158, 0.048, 0.043, 0.044, 0.008)
  if (ally)
    for (let j = 0; j < 3; j++)
      box(body, [0xfd8d28, 0xeeeeee, 0x149556][j], 0.01, 0.312 - j * 0.032, 0.358, 0.162, 0.032, 0.008)
  if (ally) tube(body, 0x133460, 0.01, 0.28, 0.365, 0.014, 0.006, 'z')
  bake(head)
  bake(body)
  const primary = gun(rig)
  primary?.position.set(0.18, 0.374, -0.263)
  let pistol, blade
  if (role === 'phones') {
    pistol = gun(rig, true)
    pistol.position.copy(primary.position)
    pistol.visible = false
    blade = group(rig, 0.18, 0.37, -0.26)
    rod(blade, 0xdddde4, V(), V(0, 0.06, -0.51), 0.052, 0.01)
    blade.visible = false
  }
  const legs = [],
    knees = [],
    boots = []
  for (const s of [-1, 1]) {
    const leg = group(root, 0.133 * s, 0.928, 0)
    for (const y of [-0.128, -0.246]) tube(leg, black, 0, y, 0, 0.127, 0.035)
    tube(leg, cloth, 0, -0.22, 0, 0.108, 0.445, 'y', 1.21)
    box(leg, armor, 0.094 * s, -0.185, 0, 0.098, 0.187, 0.208, 0.031)
    legs.push(bake(leg))
    const knee = group(leg, 0, -0.45, 0)
    tube(knee, cloth, 0, -0.181, 0, 0.083, 0.411, 'y', 1.26)
    box(knee, armor, 0, 0, -0.064, 0.184, 0.197, 0.14, 0.051)
    knees.push(bake(knee))
    const boot = group(knee, 0, -0.388, 0)
    box(boot, black, 0, 0, -0.019, 0.19, 0.18, 0.339, 0.044)
    boots.push(boot)
  }
  const actor = { root, rig, head, legs, knees, boots, arms, forearms, primary, pistol, blade, role }
  if(primary)armPose(actor)
  return actor
}

const down = V(0, -1, 0)
// Solve a fixed-length shoulder, elbow and wrist chain in torso coordinates.
export function reach(a, i, target) {
  const upper = a.arms[i],
    lower = a.forearms[i],
    shoulder = upper.position
  const axis = target.clone().sub(shoulder)
  const half = clamp(axis.length(), 0.07, 0.679) * 0.5
  axis.normalize()
  const pole = V(i ? 0.68 : -0.68, -1, 0.24)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const offset = axis
    .clone()
    .multiplyScalar(half)
    .addScaledVector(pole, Math.sqrt(0.34 ** 2 - half ** 2))
  lower.position.copy(shoulder).add(offset)
  upper.quaternion.setFromUnitVectors(down, offset.normalize())
  lower.quaternion.setFromUnitVectors(
    down,
    axis
      .multiplyScalar(2 * half)
      .sub(lower.position)
      .add(shoulder)
      .normalize(),
  )
}

export function armPose(a, weapon = a.primary, load = 0, throwing = 0) {
  const grip = (x, y, z) => V(x, y, z).applyQuaternion(weapon.quaternion).add(weapon.position)
  const left =
    weapon === a.blade
      ? V(-0.31, 0.22, -0.29)
      : weapon === a.pistol
        ? grip(-0.078, -0.079, -0.02)
        : grip(-0.033, -0.052, -0.241)
  left.lerp(grip(-0.06, -0.22, -0.103), load)
  left.lerp(V(-0.18, 0.64, -0.55), throwing)
  reach(a, 0, left)
  reach(a, 1, grip(0, -0.06, 0))
}

// Solve thigh and shin angles for a planted ankle. The boot stays level in world space.
export function poseLegs(a, phase, stride, duck = 0, lift = 0, lateral = 0, seated = 0) {
  const thigh = 0.45,
    shin = 0.388
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1
    const leg = a.legs[i],
      knee = a.knees[i],
      boot = a.boots[i]
    const swing = side * Math.sin(phase) * stride
    const reach = lerp(
      0.078 * side + 0.295 * swing * Math.sqrt(Math.max(0, 1 - lateral * lateral)) - 0.065 * duck,
      0.738 + side * 0.025,
      seated,
    )
    const liftFoot = Math.max(0, side * Math.cos(phase)) * stride * 0.138 + lift * (i ? 0.24 : 0.135)
    const sideways = side * (0.048 + 0.09 * duck) + lateral * swing * 0.205
    const hip = lerp(
      0.914 - 0.442 * duck - 0.074 * stride - 0.022 * Math.sin(phase * 2) * stride - 0.065 * lift,
      0.369,
      seated,
    )
    const down = Math.max(0.09, hip - 0.09 - liftFoot)
    const roll = Math.atan2(sideways, down),
      vertical = Math.hypot(sideways, down)
    const distance = clamp(Math.hypot(vertical, reach), 0.08, thigh + shin)
    const bend = Math.acos(clamp((distance ** 2 - thigh ** 2 - shin ** 2) / (2 * thigh * shin), -1, 1))
    const angle =
      Math.atan2(reach, vertical) + Math.atan2(shin * Math.sin(bend), thigh + shin * Math.cos(bend))
    leg.position.y = hip
    leg.rotation.set(angle, 0, roll, 'ZXY')
    knee.rotation.x = -bend
    boot.rotation.set(bend - angle, 0, -roll, 'XYZ')
  }
}
export function drone(parent) {
  const root = group(parent),
    rig = group(root),
    fans = []
  ball(rig, metal, 0, 0, 0, 0.57, 0.25, 0.42)
  box(rig, 0x20252e, 0, 0, 0, 0.92, 0.32, 0.7, 0.11)
  box(rig, red, 0, 0, -0.35, 0.52, 0.064, 0.044)
  ball(rig, cyan, 0, -0.19, -0.23, 0.11, 0.119, 0.12)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      rod(rig, black, V(), V(0.63 * x, 0.07, 0.48 * z), 0.081)
      tube(rig, metal, 0.63 * x, 0.083, 0.48 * z, 0.102, 0.17)
      tube(rig, red, 0.63 * x, 0.13, 0.48 * z, 0.105, 0.029)
      mesh(rig, new T.TorusGeometry(0.381, 0.029, 6, 22), black, 0.63 * x, 0.191, 0.48 * z).rotation.x =
        PI / 2
      fans.push([0.63 * x, 0.48 * z])
    }
  bake(rig)
  fans.forEach(([x, z], i) => (fans[i] = box(rig, metal, x, 0.19, z, 0.71, 0.035, 0.079)))
  const cone = tube(
    root,
    new T.MeshBasicMaterial({
      color: 0x80cdff,
      transparent: true,
      opacity: 0.084,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    0,
    -3.32,
    0,
    1.69,
    6.4,
    'y',
    0.025,
  )
  return { root, rig, fans, cone, role: 'drone' }
}
