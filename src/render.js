import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { V, PI, rand, tube, mesh, canvas } from './model.js'
export function rendererFor(el, scene, camera, env) {
  const renderer = new T.WebGLRenderer({ canvas: el, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.14
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const composer = new EffectComposer(renderer)
  const bloom = new UnrealBloomPass(new T.Vector2(256, 128), 0.56, 0.45, 0.84)
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, t: { value: 0 }, blur: { value: 0 }, glitch: { value: 0 } },
    vertexShader:
      'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float t,blur,glitch;varying vec2 vUv;
 float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){
 vec2 uv=vUv;float h=hash(vec2(floor(uv.y*67.),floor(t*21.)));
 uv.x+=glitch*step(.93,h)*(h-.961)*.86;
 vec3 c=texture2D(tDiffuse,uv).rgb;
 if(blur>.01){
 for(int j=0;j<16;j++){float a=float(j)*2.4;
 c+=texture2D(tDiffuse,uv+blur*vec2(.0029,.0051)*vec2(cos(a),sin(a))*sqrt(float(j))).rgb;}
 c/=17.;
 }
 float grain=hash(gl_FragCoord.xy+floor(61.*t))-.5;
 c+=grain*(.032+glitch*.27);c*=1.-.52*dot(vUv-.5,vUv-.5);
 gl_FragColor=vec4(c,1.);}`,
  })
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  composer.addPass(lens)
  function size(high) {
    if (innerWidth < 1 || innerHeight < 1) return
    const scale = Math.min(devicePixelRatio, (high ? 1776 : 1120) / innerWidth, high ? 1.26 : 0.85),
      w = Math.floor(innerWidth * scale),
      h = Math.floor(innerHeight * scale)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    composer.setSize(w, h)
    const res = high ? 2048 : 1024,
      shadow = env.sun.shadow
    if (shadow.map && shadow.mapSize.x !== res) {
      shadow.map.dispose()
      shadow.map = null
    }
    shadow.mapSize.set(res, res)
    bloom.setSize(Math.round(w * (high ? 0.68 : 0.33)), Math.round(h * (high ? 0.68 : 0.33)))
  }
  function render(t, blur = 0, staticLevel = 0) {
    const u = lens.uniforms
    u.blur.value = blur
    u.t.value = t
    u.glitch.value = staticLevel
    composer.render()
  }
  return { render, size, renderer }
}
export function effects(scene, env) {
  // Rain lives in world space. Depth testing keeps streaks behind cover.
  const drops = new T.BufferGeometry()
  const lines = []
  for (let i = 0; i < 3300; i++) {
    const x = rand(-11, 11),
      z = rand(-31, 27),
      y = Math.random()
    lines.push(x, y, z, x, y + 2, z)
  }
  drops.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
  const storm = new T.LineSegments(
    drops,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { clock: { value: 0 }, truck: { value: env.van.g.position }, roadZ:{value:0} },
      vertexShader: `uniform float clock;
      uniform vec3 truck;uniform float roadZ;
      varying float alpha;
      void main(){
        float tail=step(1.,position.y);
        float phase=fract(position.y);
        float h=fract(phase-clock*(1.1+.38*phase))*9.;
        vec3 p=vec3(position.x-.15*h,h,position.z+roadZ);
        float fade=smoothstep(.6,3.,distance(cameraPosition,p));
        if(abs(p.x-truck.x)<1.8 && abs(p.z-truck.z)<3.5 && h<3.2)fade=0.;
        p+=vec3(-.034,.222,.017)*tail;
        alpha=(.22-tail*.2)*fade;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `varying float alpha;
      void main(){gl_FragColor=vec4(.43,.61,.87,alpha);}`,
    }),
  )
  storm.frustumCulled = false
  scene.add(storm)
  const glow = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [u, v] of [
      [0, 1],
      [0.14, 0.7],
      [0.42, 0.24],
      [1, 0],
    ])
      g.addColorStop(u, 'rgba(255,255,255,' + v + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const smoke = canvas(128, 128, (c) => {
    for (let i = 0; i < 135; i++) {
      const x = rand(27, 101),
        y = rand(27, 101),
        r = rand(9, 28),
        g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, '#ffffff4e')
      g.addColorStop(1, '#ffffff00')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }
  })
  function sprite(map, col, add = true) {
    const m = new T.SpriteMaterial({
      map,
      color: col,
      transparent: true,
      depthWrite: false,
      blending: add ? T.AdditiveBlending : T.NormalBlending,
    })
    const o = new T.Sprite(m)
    scene.add(o)
    return o
  }
  const fire = [],
    cloud = [],
    fog = []
  const shade = new T.MeshBasicMaterial({
    map: glow,
    transparent: true,
    color: 0x020205,
    opacity: 0.86,
    depthWrite: false,
  })
  const chassis = mesh(scene, new T.PlaneGeometry(5.7, 11.2), shade)
  chassis.rotation.order = 'YXZ'
  chassis.rotation.x = -PI / 2
  const contacts = Array.from({ length: 9 }, () => {
    const o = mesh(scene, new T.PlaneGeometry(2.67, 1.72), shade)
    o.rotation.x = -PI / 2
    return o
  })
  function ground(actors) {
    chassis.position.copy(env.van.g.position)
    chassis.position.y = 0.024
    chassis.rotation.y = env.van.g.rotation.y
    contacts.forEach((o, i) => {
      const a = actors[i]
      o.visible = !!a && !a.air && a.root.visible && a.root.position.y < 0.56
      if (o.visible) {
        o.position.copy(a.root.position)
        o.position.y = 0.026
        o.scale.y = Math.abs(a.root.rotation.x) > 0.5 ? 2.36 : 1
      }
    })
  }
  for (const l of env.lights) {
    const o = sprite(glow, 0xff9831)
    o.position.copy(l.position)
    o.scale.setScalar(3)
    o.material.color.multiplyScalar(2.45)
  }
  for (let i = 0; i < 82; i++) {
    const o = sprite(i % 3 ? smoke : glow, 0xff7516)
    o.material.fog = false
    fire.push({
      o,
      x: (i % 2 ? -4 : 2.62) + rand(-1.9, 1.9),
      z: rand(-26, -23.1),
      speed: rand(0.43, 1.06),
      k: Math.random(),
    })
  }
  for (let i = 0; i < 28; i++)
    cloud.push({ o: sprite(smoke, 0x14161c, false), k: Math.random(), x: i % 2 ? -4 : 2.6 })
  for (let i = 0; i < 19; i++) {
    const o = sprite(smoke, 0x91a8cd, false)
    o.material.opacity = 0.089
    o.scale.set(19, 4.7, 1)
    o.position.set(rand(-13, 13), rand(1, 6), rand(-47, 9))
    fog.push(o)
  }
  const plumes=Array.from({length:26},(_,i)=>sprite(i<9?glow:smoke,i<9?0xff6c16:0x13151a,i<9))
  const geo = new T.BufferGeometry(),
    points = new Float32Array(340 * 3)
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  const embers = new T.Points(
    geo,
    new T.PointsMaterial({
      color: new T.Color(6, 1.28, 0.06),
      map: glow,
      size: 0.139,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  embers.frustumCulled = false
  scene.add(embers)
  const pool = [],
    flashes = []
  for (let j = 0; j < 2; j++) {
    const l = new T.PointLight(0xff9a36, 0, 6)
    scene.add(l)
    flashes.push(l)
  }
  function streak(a, b, color, duration = 0.084, width = 0.014, v = null) {
    let n = pool.find((e) => e.time <= 0)
    if (!n) {
      const o = tube(
        scene,
        new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
        0,
        0,
        0,
        1,
        1,
        'y',
        1,
        5,
      )
      n = { o }
      pool.push(n)
    }
    const dir = b.clone().sub(a),
      o = n.o
    n.v = v
    n.time = n.duration = duration
    o.visible = true
    o.position.copy(a).lerp(b, 0.5)
    o.scale.set(width, dir.length(), width)
    o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize())
    o.material.color.set(color).multiplyScalar(4)
    o.material.opacity = 1
  }
  function sparks(pos, n = 9, col = 0xffae38) {
    for (let i = 0; i < n; i++) {
      const v = V(rand(-3, 3), rand(0.9, 4), rand(-3, 3))
      streak(pos, pos.clone().addScaledVector(v, 0.044), col, rand(0.16, 0.4), rand(0.008, 0.024), v)
    }
  }
  function shot(from, to, ally) {
    const light = flashes[ally ? 0 : 1]
    light.position.copy(from)
    light.intensity = ally ? 23 : 19
    streak(from, to, ally ? 0xffcd69 : 0xff5121, 0.086, ally ? 0.009 : 0.018)
    sparks(from, 4)
  }
  function update(dt, t) {
    storm.material.uniforms.clock.value = t
    const follow=env.van.g.position.z
    storm.material.uniforms.roadZ.value=Math.abs(follow)>20?follow:0
    const shift=env.wreckage.position.x
    plumes.forEach((o,i)=>{
      o.visible=env.road.scout.scale.y<.9
      if(!o.visible)return
      const a=(t*(i<9?.83:.28)+.731*i)%1
      o.position.copy(env.road.scout.position).add(V(.7*Math.cos(i)+a*1.3,1+a*(i<9?1.8:6),Math.sin(i*7)*1.3))
      o.scale.setScalar(i<9?1.8-a:1.4+2.7*a)
      o.material.opacity=Math.sin(PI*a)*(i<9?.74:.58)
    })
    for (const f of fire) {
      const a = (f.k + t * f.speed) % 1,
        o = f.o
      o.position.set(shift + f.x + Math.sin(t * 3 + f.x) * 0.35 + a * 0.62, 0.69 + a * 4.86, f.z)
      o.scale.set(1.84 - a, 3.98 - a * 2.25, 1)
      o.material.rotation = Math.sin(f.x + t * 3) * 0.32
      o.material.color.setRGB(2.34, 0.63 * (1 - a) ** 3 + 0.066, 0.002)
      o.material.opacity = (1 - a ** 2) * 0.52
    }
    for (const f of cloud) {
      const a = (f.k + t * 0.148) % 1,
        o = f.o
      o.position.set(shift + f.x + a * 4.6 + Math.cos(f.k * 435), 2.9 + 14 * a, -25 - a * 4)
      o.scale.setScalar(4 + 7 * a)
      o.material.rotation = f.k * 13 + t * 0.12
      o.material.opacity = Math.sin(PI * a) ** 0.6 * 0.81
    }
    fog.forEach((o, i) => {
      o.position.z=((i*13.13)%56)-34+(Math.abs(follow)>20?follow:0)
      o.position.x += dt * 0.39
      if (o.position.x > 19) o.position.x = -19
    })
    for (let i = 0; i < points.length; i += 3) {
      const f = (i * 0.34127 + t * (0.17 + (i % 11) * 0.015)) % 1
      points[i] = shift + (i % 2 ? -4 : 2.81) + Math.sin(i) * 2.75 + f * 3
      points[i + 1] = 0.46 + f * randHeight(i)
      points[i + 2] = -24 + Math.cos(i * 1.22) * 3 + f * 8
    }
    geo.attributes.position.needsUpdate = true
    env.flames.forEach((l) => (l.intensity = rand(185, 320)))
    flashes.forEach((l) => (l.intensity *= Math.exp(-dt * 42)))
    for (const n of pool)
      if (n.time > 0) {
        n.time -= dt
        n.o.visible = n.time > 0
        n.o.material.opacity = Math.max(0, n.time / n.duration)
        if (n.v) {
          n.v.y -= dt * 10
          n.o.position.addScaledVector(n.v, dt)
        }
      }
  }
  function randHeight(i) {
    return 4 + (i % 8)
  }
  function reset() {
    for (const n of pool) {
      n.time = 0
      n.o.visible = false
    }
    flashes.forEach((l) => (l.intensity = 0))
  }
  return { ground, update, shot, sparks, streak, reset }
}
