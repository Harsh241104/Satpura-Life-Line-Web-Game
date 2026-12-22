import {roadside} from './roadside.js'
﻿import * as T from 'three'
import crew from './crew.json'
import {
  V,
  PI,
  rand,
  clamp,
  lerp,
  group,
  mat,
  glow,
  mesh,
  box,
  ball,
  tube,
  rod,
  bake,
  canvas,
  label,
  cyan,
  red,
  gold,
  metal,
  black,
} from './model.js'
function noise(size) {
  const data = Float32Array.from({ length: size * size }, Math.random)
  return (u, v) => {
    let x = u * size,
      y = v * size,
      i = Math.floor(x),
      j = Math.floor(y)
    x -= i
    y -= j
    const a = (p, q) => data[(p % size) + (q % size) * size]
    return lerp(lerp(a(i, j), a(i + 1, j), x), lerp(a(i, j + 1), a(i + 1, j + 1), x), y)
  }
}
function asphalt(scene) {
  const N = 768,
    fields = [3, 7, 15, 39, 92].map(noise),
    maps = [0, 1, 2].map((i) => new ImageData(N, N))
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N,
        v = y / N,
        g = Math.random(),
        key = (y * N + x) * 4
      const f =
        fields[0](u, v) * 0.45 +
        fields[1](u, v) * 0.28 +
        fields[2](u, v) * 0.18 +
        fields[3](u, v) * 0.09 +
        fields[4](u, v) * 0.05
      const wet = clamp((f - 0.495) * 21 + g * 0.36, 0, 1),
        stripe = Math.abs(Math.sin(u * PI * 6)) ** 12
      const value = 34 + g * 39 + f * 12 - wet * 19 - stripe * 8
      const rgb = [
        value,
        (1 - wet) * (0.29 + 0.16 * g) * 255 + 35 - stripe * 13,
        100 + (g - 0.5) * (1 - wet * 0.96) * 170 + f * 44,
      ]
      for (let i = 0; i < 3; i++) {
        const d = maps[i].data
        d[key] = d[key + 1] = d[key + 2] = rgb[i]
        d[key + 3] = 255
      }
    }
  const [map, roughnessMap, bumpMap] = maps.map((im, i) => {
    const m = canvas(N, N, (c) => c.putImageData(im, 0, 0), i === 0)
    m.wrapS = m.wrapT = T.RepeatWrapping
    m.repeat.set(1, 30)
    m.anisotropy = 4
    return m
  })
  const surface = mat(0x98acc0, {
    map,
    roughnessMap,
    bumpMap,
    roughness: 1,
    bumpScale: 0.018,
    metalness: 0.26,
  })
  // Analytic, rippled reflections of the flame bed and lamp filaments.
  surface.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 pavement;\n' +
      s.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\npavement=(modelMatrix*vec4(position,1.)).xyz;',
      )
    s.fragmentShader =
      `varying vec3 pavement;
  float reflection(vec3 source,float ripple,float width){
    vec3 v=source-cameraPosition;
    float f=(pavement.z-cameraPosition.z)/(v.z+.0001);
    float x=pavement.x-cameraPosition.x-v.x*f+ripple;
    float d=abs(f-cameraPosition.y/(cameraPosition.y+source.y));
    return smoothstep(.0,.1,f)*(1.-smoothstep(.85,1.03,f))*exp(-abs(x)/width-d*3.5);
  }\n` +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   float grain=texture2D(map,vMapUv*vec2(.5,3.)).r;
   float distort=(grain-.044)*11.+sin(pavement.z*63.)*.06;
   float strip=reflection(vec3(2.,2.,-25.),distort,1.45)*1.45+reflection(vec3(-3.5,1.7,-24.),distort,.74)
      +reflection(vec3(-5.,6.,-9.),distort,.26)+reflection(vec3(5.,6.,-21.),distort,.26);
   outgoingLight+=vec3(1.,.245,.029)*strip*(1.-roughnessFactor)*(.19+grain*9.);
   outgoingLight+=vec3(.031,.061,.093)*pow(1.-roughnessFactor,3.);
   #include <opaque_fragment>`,
      )
  }
  const road = mesh(scene, new T.PlaneGeometry(18, 540), surface)
  road.rotation.x = -PI / 2
  road.castShadow = false
}
function trees(scene) {
  const tex = canvas(512, 768, (c, w, h) => {
    function branch(x, y, a, len, r) {
      const endX = x + Math.sin(a) * len,
        endY = y - Math.cos(a) * len
      c.lineCap = 'round'
      c.strokeStyle = '#202428'
      c.lineWidth = r
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(endX, endY)
      c.stroke()
      if (len > 30) {
        for (let i = 0; i < 3; i++)
          branch(endX, endY, a + rand(-0.32, 0.32) + (i - 1) * 0.58, len * rand(0.49, 0.68), r * 0.62)
      } else {
        for (let i = 0; i < 70; i++) {
          c.fillStyle = ['#263935', '#172b2a', '#405044', '#344936'][i % 4]
          c.beginPath()
          c.ellipse(
            endX + rand(-31, 31),
            endY + rand(-21, 19),
            rand(3, 13),
            rand(2, 5),
            rand(-1, 1),
            0,
            2 * PI,
          )
          c.fill()
        }
      }
    }
    c.fillStyle = '#20252a'
    c.beginPath()
    c.moveTo(234, h)
    c.lineTo(250, 179)
    c.lineTo(263, 179)
    c.lineTo(277, h)
    c.fill()
    for (let j = 0; j < 14; j++) branch(256, rand(293, 503), rand(-1.23, 1.23), rand(67, 102), rand(6, 14))
  })
  const m = new T.MeshBasicMaterial({ map: tex, alphaTest: 0.45, side: T.DoubleSide, color: 0x829f97 })
  const forest = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, 348),
    dummy = new T.Object3D()
  for (let j = 0; j < 320; j++) {
    const s = j % 2 ? 1 : -1,
      h = rand(10, 26),
      d = rand(0, 16)
    dummy.position.set(s * (10 + d), h * 0.5 - 1, rand(-69, 61))
    if(s>0 && Math.abs(dummy.position.z-8)<8) dummy.position.x+=8
    dummy.rotation.set(0, j % 3 ? rand(-1.2, 1.2) : PI / 2, rand(-0.14, 0.14))
    dummy.scale.set(h * rand(0.45, 0.78), h, 1)
    dummy.updateMatrix()
    forest.setMatrixAt(j, dummy.matrix)
  }
  // Break up the far horizon behind the truck in reverse shots.
  for (let j = 0; j < 28; j++) {
    const h = rand(11, 23)
    dummy.position.set((j - 13.5) * 1.5, h * 0.5 - 1, rand(193, 200))
    dummy.rotation.set(0, rand(-0.6, 0.6), rand(-0.12, 0.12))
    dummy.scale.set(h * 0.68, h, 1)
    dummy.updateMatrix()
    forest.setMatrixAt(320 + j, dummy.matrix)
  }
  scene.add(forest)
  const bank = group(scene)
  // Dense understory, including individually curved fern fronds.
  const leaf = canvas(512, 256, (c) => {
    for (let i = 0; i < 154; i++) {
      const base = rand(0, 512),
        dx = rand(-114, 114),
        h = rand(53, 244),
        hue = rand(79, 146)
      c.fillStyle = 'hsl(' + hue + ' 26% ' + rand(13, 36) + '%)'
      for (let j = 0; j < 18; j++) {
        const v = j / 18,
          x = base + dx * v * v,
          y = 258 - h * v + v * v * 31
        for (const k of [-1, 1]) {
          const w = k * (19 - 14 * v)
          c.beginPath()
          c.moveTo(x, y)
          c.quadraticCurveTo(x + w * 0.51, y - 13, x + w, y - 15)
          c.quadraticCurveTo(x + w * 0.61, y - 2, x, y + 4)
          c.fill()
        }
      }
    }
  })
  const hedge = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: leaf, color: 0x6b8c84, alphaTest: 0.38, side: T.DoubleSide }),
    168,
  )
  scene.add(hedge)
  for (let i = 0; i < 168; i++) {
    const h = rand(1.3, 4.65),
      d = rand(0, 6)
    dummy.position.set((8.1 + h + d * 0.65) * (i % 2 ? 1 : -1), h * 0.42 - 0.23, rand(-54, 52))
    if(dummy.position.x>0 && Math.abs(dummy.position.z-8)<7) dummy.position.x+=8
    dummy.rotation.set(0, rand(-2.87, 2.87), 0)
    dummy.scale.set(h * 2, h, 1)
    dummy.updateMatrix()
    hedge.setMatrixAt(i, dummy.matrix)
  }
  for (const s of [-1, 1]) {
    const wall = box(scene, new T.MeshBasicMaterial({ color: 0x102427 }), s * 23, 3, 0, 5, 16, 173)
    wall.receiveShadow = wall.castShadow = false
  }
  for (const s of [-1, 1]) {
    box(bank, 0x172321, s * 27, -0.58, 0, 37, 1, 170)
    for (let j = 0; j < 49; j++) {
      const x = s * rand(9.4, 16),
        z = rand(-54, 48),
        h = rand(7, 19)
      if (s>0 && Math.abs(z-8)<7) continue
      rod(bank, 0x312e2d, V(x, -1, z), V(x + rand(-1, 1), h, z), rand(0.16, 0.48), 0.43)
      for (let k = 0; k < 3; k++)
        rod(bank, 0x292828, V(x, h * 0.39, z), V(x + rand(-3, 3), h * 0.72, z + rand(-3, 3)), 0.159, 0.21)
      ball(bank, 0x1a2827, x, rand(-0.6, 0.1), z, rand(1, 3), rand(0.4, 1.3), rand(1, 3))
    }
  }
  bake(bank)
  forest.count=320
  for(const dz of [113,-113,-226]) for(const source of [forest,bank,hedge]){
    const extension=source.clone();extension.position.z=dz;scene.add(extension)
  }
}
function wheels(p, zs, w, r) {
  for (const z of zs)
    for (const s of [-1, 1]) {
      const x = w * s
      tube(p, 0x101217, x, r, z, r, 0.36, 'x', 1, 24)
      tube(p, metal, x + 0.19 * s, r, z, r * 0.65, 0.06, 'x')
      tube(p, black, x + 0.23 * s, r, z, r * 0.45, 0.045, 'x')
      tube(p, 0x535551, x + 0.26 * s, r, z, r * 0.21, 0.081, 'x')
      for (let j = 0; j < 8; j++)
        tube(
          p,
          metal,
          x + 0.26 * s,
          r + Math.sin(j * 0.785) * r * 0.34,
          z + Math.cos(j * 0.785) * r * 0.34,
          0.028,
          0.03,
          'x',
        )
    }
}
function tanker(scene) {
  const g = group(scene, 0.65, 0, -26)
  g.rotation.y = -1.29
  box(g, black, 0, 0.86, 0, 2.24, 0.35, 10.8)
  wheels(g, [-4.3, -3, 3.8], 1.04, 0.54)
  tube(g, 0x998f7c, 0, 2.19, 0, 1.24, 9.84, 'z', 1, 32)
  for (const s of [-1, 1]) {
    ball(g, metal, 0, 2.19, 4.9 * s, 1.236, 1.236, 0.5)
    box(g, 0x9d351d, 1.21 * s, 2.11, 0, 0.086, 0.58, 9.83)
    box(g, 0xdcb770, 1.239 * s, 1.86, 0, 0.035, 0.062, 9.8)
    box(g, metal, 0.46 * s, 3.68, 0, 0.051, 0.059, 9.24)
    for (let j = -4; j <= 4; j += 2) tube(g, metal, s * 0.46, 3.466, j, 0.033, 0.46)
  }
  for (let j = -4.85; j <= 5; j += 1.62) tube(g, 0x363736, 0, 2.19, j, 1.265, 0.098, 'z', 1, 32)
  for (let j = -3; j <= 3; j += 3) tube(g, black, 0, 3.45, j, 0.378, 0.156)
  label(g, 'FLAMMABLE', '#89261a', '#f5dfac', 1.28, 2.14, 0, 2.84, 0.53, PI / 2)
  const cab = group(g, 0, 0, 6.8)
  cab.rotation.y = -0.77
  box(cab, 0x913322, 0, 1.91, 0, 2.49, 2.44, 2.64, 0.18)
  box(cab, 0x182632, 0, 2.36, 0, 2.51, 0.878, 2.68, 0.14)
  box(cab, metal, 0, 0.698, 1.39, 2.58, 0.36, 0.28, 0.04)
  box(cab, black, 0, 1.33, 1.345, 1.64, 0.84, 0.13)
  for (let i = 0; i < 5; i++) box(cab, metal, 0, 1.03 + i * 0.14, 1.41, 1.61, 0.028, 0.041)
  for (const s of [-1, 1]) {
    box(cab, black, s * 1.15, 2.28, 1.23, 0.11, 1.07, 0.14)
    box(cab, gold, s * 1.03, 1.2, 1.35, 0.31, 0.18, 0.1)
  }
  wheels(cab, [0.25], 1.09, 0.562)
  bake(g)
}
export function convoy(scene) {
  const g = group(scene),
    shell = group(g),
    roof = group(g)
  box(shell, black, 0, 0.763, 0, 2.58, 0.47, 6.38, 0.09)
  box(shell, metal, 0, 1.25, -2.64, 2.55, 0.86, 1.64, 0.13)
  box(shell, 0x222e33, 0, 1.51, 1.93, 2.78, 1.28, 2.76, 0.13)
  box(shell, 0x374549, 0, 1.16, -0.62, 2.78, 0.48, 3.39)
  box(roof, 0x25323a, 0, 3.127, 0.49, 2.852, 0.22, 5.61, 0.1)
  for (let i = 0; i < 5; i++) {
    box(roof, black, 0, 3, -1.9 + i * 0.78, 2.8, 0.09, 0.077)
    if (i % 2) box(roof, cyan, 0, 2.94, -1.9 + i * 0.78, 0.69, 0.03, 0.097)
  }
  bake(roof)
  for (const s of [-1, 1]) {
    if (s===-1) box(shell, 0x364349, 1.314 * s, 1.675, 0.347, 0.178, 0.778, 5.74)
    else {
      box(shell,0x364349,1.314,1.675,-1.84,.178,.778,1.36)
      box(shell,0x364349,1.314,1.675,1.68,.178,.778,3.08)
    }
    for (let j = -2; j <= 3; j++) {
      if(s===1 && (j===-1 || j===0))continue
      box(shell, 0x1e252a, 1.328 * s, 2.49, j, 0.161, 1.18, 0.147)
    }
    box(shell, 0x1e252a, 1.34 * s, 2.39, 2.01, 0.24, 1.02, 2.55)
    box(shell, cyan, 1.469 * s, 2.46, 2.05, 0.04, 0.068, 2.08)
    box(shell, cyan, s * 0.96, 1.204, -3.49, 0.54, 0.17, 0.091)
    box(shell, red, s * 1.139, 1.408, 3.35, 0.223, 0.54, 0.09)
    label(shell, 'CRYO  //  06', '#233039', '#b5edff', 1.47 * s, 1.87, 1.76, 2.07, 0.46, (s * PI) / 2)
    box(shell, metal, 0.66 * s, 1.84, 3.312, 1.26, 2.13, 0.064, 0.028)
    box(shell, black, 0.61 * s, 1.822, 3.39, 0.064, 2, 0.094)
  }
  box(shell, black, 0, 1.232, -3.49, 1.21, 0.64, 0.114)
  for (let j = 0; j < 6; j++) box(shell, metal, 0, 1.01 + j * 0.09, -3.566, 1.14, 0.026, 0.033)
  box(shell, black, 0, 0.79, -3.525, 2.78, 0.197, 0.21)
  box(shell, metal, 0, 1.85, -1.901, 2.758, 0.334, 0.56, 0.05)
  for (let i = 0; i < 12; i++) box(shell, i % 3 ? cyan : gold, i * 0.18 - 1, 1.93, -1.61, 0.074, 0.042, 0.024)
  wheels(shell, [-2.24, 1.09, 2.428], 1.216, 0.596)
  for (const {seat:[x,z]} of Object.values(crew)) {
    box(shell,black,x,1.76,z,.59,.17,.54,.07)
    box(shell,0x2b383d,x,2.06,z+.31,.58,.74,.113,.05)
  }
  const door=group(g,1.51,0,-.51)
  box(door,0x33474e,0,1.59,0,.12,1,1.32,.045)
  for(const s of [-1,1])box(door,black,0,2.52,s*.6,.12,1.04,.1)
  box(door,metal,.07,1.79,-.4,.055,.061,.26)
  box(door,0xe09234,.07,1.19,0,.02,.06,1.28)
  label(door,'06','#172632','#fff2d8',.067,1.59,.24,.45,.27,PI/2)
  bake(door)
  const steps=group(g,0,0,-.51)
  for(let i=0;i<3;i++){
    const x=2.23-i*.34,y=.31+.35*i
    box(steps,metal,x,y,0,.35,.079,1.06)
    box(steps,0xff9a21,x+.17,y,0,.018,.076,1.04)
    for(const s of [-1,1])box(steps,black,x-.17,y+.18,s*.44,.063,.356,.05)
  }
  bake(steps)
  steps.visible=false
  const wheel = group(g, 0.65, 2.24, -1.94)
  mesh(wheel, new T.TorusGeometry(0.215, 0.026, 8, 32), black)
  tube(wheel, metal, 0, 0, 0, 0.085, 0.112, 'z')
  box(wheel, black, 0, 0, 0, 0.422, 0.046, 0.029)
  box(wheel, black, 0, -0.105, 0, 0.042, 0.22, 0.029)
  bake(wheel)
  bake(shell)
  return { g, roof, wheel, door, steps }
}
export function environment(scene) {
  scene.background = new T.Color(0x526580)
  scene.fog = new T.FogExp2(0x3c4c69, 0.026)
  const sky = mesh(
    scene,
    new T.SphereGeometry(150, 36, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d; void main(){vec3 v=normalize(d);float s=distance(v,normalize(vec3(-.22,.14,-1.)));
 vec3 rgb=mix(vec3(.49,.52,.67),vec3(.024,.053,.139),smoothstep(.0,.58,v.y));
 rgb+=vec3(1.,.37,.102)*(.95*exp(-s*3.)+2.*exp(-s*17.)+3.*(1.-smoothstep(.023,.026,s)));
 gl_FragColor=vec4(rgb,1.);}`,
    }),
  )
  sky.castShadow = sky.receiveShadow = false
  asphalt(scene)
  trees(scene)
  // Close the distant road behind the convoy in the reverse shot.
  box(scene,new T.MeshBasicMaterial({color:0x1a262f}),0,3,208,58,9,2)
  const wreckage=group(scene)
  tanker(wreckage)
  const fill = new T.HemisphereLight(0xbad8ff, 0x57475d, 1.31),
    sun = new T.DirectionalLight(0xffad63, 3.35)
  sun.position.set(-17, 19, -35)
  sun.target.position.set(0, 0, -6)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 23, bottom: -23, near: 1, far: 78 })
  sun.shadow.normalBias = 0.025
  sun.shadow.bias = -0.00023
  scene.add(sun, sun.target, fill)
  const edge = new T.DirectionalLight(0x90ccff, 1.28)
  edge.position.set(6, 4, -1)
  scene.add(edge)
  const street = group(scene),
    blocks = [],
    lights = []
  const block = (x, z, w, d, h, bottom = 0, angle = 0) => {
    const shape = { x, z, w: w / 2, d: d / 2, h, bottom, angle }
    blocks.push(shape)
    return shape
  }
  for (const s of [-1, 1]) {
    box(street, 0xb5a585, 7.18 * s, 0.007, 0, 0.127, 0.01, 514)
    for (let i = -240; i < 180; i += 3) {
      if ((s < 0 && i === 12) || (s>0 && i>=3 && i<=12)) continue
      box(street, metal, s * 8, 0.45, i, 0.118, 0.9, 0.147)
      for (let j = 0; j < 2; j++)
        box(street, 0x687179, s * 7.91, 0.535 + j * 0.157, i, 0.107, 0.124, 3, 0.035)
      box(street, i % 2 ? red : gold, s * 7.818, 0.683, i, 0.032, 0.079, 0.16)
    }
  }
  for (let i = -239; i < 181; i += 5)
    for (const s of [-1, 1]) box(street, 0xb8b4a4, s * 2.5, 0.011, i, 0.109, 0.012, 2.317)
  for (const [x, z] of [
    [-8, -9],
    [8, -21],
    [8, 18], ...Array.from({length:16},(_,j)=>[j%2?8:-8,j<6?54+j*22:-64-(j-6)*19]),
    [-8, 30],
    [8, -42],
  ]) {
    const k = Math.sign(x)
    tube(street, metal, x, 3.28, z, 0.1, 6.56, 'y', 0.62)
    rod(street, metal, V(x, 6.45, z), V(x - 1.15 * k, 7.46, z), 0.073)
    rod(street, metal, V(x - 1.15 * k, 7.46, z), V(x - 2.815 * k, 7.46, z), 0.067)
    box(street, black, x - 2.95 * k, 7.5, z, 0.94, 0.19, 0.44, 0.079)
    box(street, gold, x - 2.95 * k, 7.39, z, 0.797, 0.06, 0.328)
    if (z > -40 && z < 20) {
      const lamp = new T.PointLight(0xff9c42, 93, 15)
      lamp.position.set(x - 3 * k, 7.27, z)
      scene.add(lamp)
      lights.push(lamp)
    }
  }
  const barriers=group(scene)
  for (const [x, z, w] of [
    [-2, 5, 3.5],
    [4.5, 1, 3.3],
    [-5, -6, 3.7],
    [0.4, -10, 3.3],
    [5.5, -15, 2.8],
    [-4.25, -19, 3.1],
    [5, 13, 3.75], [6.11,5.36,3.52],[-.2,13,4.9],
  ]) {
    block(x, z, w, 0.797, 1.02)
    box(barriers, 0x62615d, x, 0.18, z, w, 0.352, 0.8, 0.05)
    box(barriers, 0x838383, x, 0.62, z, w, 0.799, 0.46, 0.079)
    box(barriers, black, x, 0.713, z, w, 0.33, 0.472)
    for (let j = -w / 2 + 0.22; j < w / 2 - 0.1; j += 0.45)
      box(barriers, 0xed9321, x + j, 0.713, z, 0.2, 0.327, 0.481).rotation.z = -0.39
  }
  bake(barriers)
  for (const [x, z, a] of [
    [-3, -22, 0.13],
    [1, -23, -0.21],
    [4, -22.3, 0.2],
    [-5.6, -21, -0.68],
  ]) {
    const log = group(wreckage, x, 0.32, z)
    log.rotation.y = a
    tube(log, 0x4f301e, 0, 0, 0, 0.349, 5, 'x', 0.89)
    for (const s of [-1, 1]) tube(log, 0xab7953, s * 2.513, 0, 0, 0.28, 0.035, 'x')
    for (let i = 0; i < 6; i++)
      rod(
        log,
        0x61442c,
        V(rand(-1, 1), 0.13, 0),
        V(rand(-2, 2), rand(0.37, 0.81), rand(-0.5, 0.5)),
        0.066,
        0.4,
      )
  }
  block(0, -22, 16, 1.5, 0.757)
  block(0, -26, 16, 4, 3.8)
  // Fixed wreck at the checkpoint. Follow the rolled-in convoy's yaw.
  block(-5.9, 11.73, 2.88, 6.96, 2.01, 0, 0.27)
  block(-5.9 + 0.49 * Math.sin(0.27), 11.73 + 0.49 * Math.cos(0.27), 2.87, 5.62, 3.24, 2.01, 0.27)
  for (let j = 0; j < 209; j++) {
    const x = rand(-7.62, 7.62),
      z = rand(-24, 16),
      r = rand(0.03, 0.21)
    const o = box(street, j % 4 ? 0x28282a : 0x6e472d, x, 0.034, z, r, 0.065, r * rand(0.33, 2.1))
    o.rotation.set(rand(-0.4, 0.4), j, 0)
  }
  bake(street)
  const sign = group(scene, 6.53, 0, -12)
  for (const s of [-1, 1]) tube(sign, metal, s * 0.966, 1.8, 0, 0.052, 3.57)
  box(sign, 0xc6c5ab, 0, 3.36, 0, 3.61, 1.51, 0.084, 0.057)
  label(sign, 'JABALPUR  ↑', '#104936', '#f3ffec', 0, 3.636, 0.049, 3.51, 0.817)
  label(sign, 'NH 44    /    SEONI', '#104936', '#f3ffec', 0, 2.97, 0.049, 3.51, 0.589)
  for (const side of [-1, 1]) block(6.53 + side * 0.966, -12, 0.104, 0.104, 3.6)
  const signPanel = block(6.53, -12, 3.61, 0.084, 4.115, 2.605)
  const flames = []
  for (const x of [-3.9, 2.81]) {
    const light = new T.PointLight(0xff610c, 204, 18)
    light.position.set(x, 2.08, -23.56)
    scene.add(light)
    flames.push(light)
  }
  const van=convoy(scene), road=roadside(scene,block,van)
  function clearLane(clear) {
    barriers.visible=!clear
    wreckage.position.x=clear?-9.6:0
    flames.forEach((l,i)=>l.position.x=(i?2.81:-3.9)+wreckage.position.x)
  }
  return { blocks, signPanel, sun, lights, flames, van, road, clearLane, wreckage }
}
