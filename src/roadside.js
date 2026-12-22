import * as T from 'three'
import {V, PI, group, glow, box, rod, ball, mesh, tube, label, red, gold, black, metal, bake} from './model.js'

export const gateZ = 11.73 - 200
export const impact = V(-5.51, 1.21, 1.45)
export const bay = V(-4.69, 0, 16.1)
export const start = V(3.37,0,7.75)
const green = glow(0x33ff97,3)

function jeep(scene, scout) {
  const car=group(scene)
  const body=group(car)
  const paint=scout ? 0x806344 : 0x354737
  box(body,black,0,.54,0,2.02,.31,4.13,.08)
  box(body,paint,0,.94,-1.56,2.06,.65,1.23,.09)
  box(body,paint,0,.99,1.81,2.12,.79,.4,.04)
  box(body,black,0,.82,-2.21,2.28,.24,.18)
  for(let i=-4;i<=4;i++) box(body,black,.13*i,1.04,-2.183,.074,.32,.06,.015)
  for(const s of [-1,1]){
    for(const z of [-1.46,1.34]){
      tube(body,black,1.03*s,.44,z,.44,.32,'x',1,24)
      tube(body,metal,1.2*s,.44,z,.274,.045,'x')
      tube(body,black,1.23*s,.44,z,.12,.04,'x')
      box(body,paint,1.01*s,.96,z,.48,.1,1.09,.03)
    }
    for(const z of [-1,.33,1.7]){
      rod(body,metal,V(1.02*s,1.07,z),V(.96*s,2.37,z+.12),.052)
      rod(body,black,V(-.96,2.37,z+.12),V(.96,2.37,z+.12),.05)
    }
    box(body,paint,s,1.01,.34,.15,.64,2.76,.035)
    box(body,black,s*.97,2.38,.45,.11,.1,2.82)
    box(body,red,s*.85,1.15,2.03,.21,.18,.074)
    tube(body,gold,s*.83,1.1,-2.196,.141,.053,'z')
    box(body,0xd3a243,s*1.083,1.16,.28,.022,.07,2.61)
    for(const z of [-.42,.91]){
      box(body,black,s*.52,1.02,z,.68,.17,.6,.047)
      box(body,black,s*.52,1.31,z+.29,.68,.68,.13,.053)
    }
  }
  const wheel=mesh(body,new T.TorusGeometry(.19,.025,8,22),black,.52,1.48,-.94)
  box(body,black,.52,1.48,-.94,.37,.036,.032)
  if(scout){
    box(body,paint,0,2.4,.47,2.09,.14,2.92,.05)
    box(body,0x112432,0,1.82,-.86,1.96,1.02,.09)
    tube(body,metal,0,2.62,.24,.08,.47)
    ball(body,red,0,2.88,.24,.091,.091,.091)
    label(body,'SCOUT  /  01','#42311d','#f5cd73',0,1.1,2.022,1.36,.32)
  } else label(body,'ESCORT  /  02','#19251e','#eefad1',0,1.12,2.022,1.38,.32)
  bake(body)
  return car
}
function dhaba(scene,block) {
  const g=group(scene,10,0,8)
  g.rotation.y=-PI/2
  box(g,0x996743,0,1.72,-1.96,9,3.5,4)
  block(11.96,8,4,9,3.5)
  for (const x of [-2,2]) {
    box(g,black,x,1.45,.064,3.64,2.89,.11)
    for(let j=0;j<26;j++) box(g,j%3===0?0x465154:0x546160,x,.125+j*.103,.15,3.54,.095,.094,.013)
    box(g,metal,x,1.36,.22,.1,2.68,.08)
    box(g,0xc98829,x,1.01,.28,.23,.21,.08)
  }
  for(let j=0;j<58;j++){
    box(g,j%2?0x868788:0x55463d,-4.84+.17*j,3.53,-.86,.18,.053,6.71).rotation.z=j%2?.25:-.25
  }
  for(const x of [-4.23,4.23]){
    tube(g,0x91562c,x,1.74,2.01,.076,3.49)
    block(7.99,8+x,.16,.16,3.49)
  }
  box(g,0x593522,0,3.19,2.11,9.84,.78,.105)
  label(g,'PENCH   •   PUNJABI  DHABA','#874021','#ffd182',0,3.21,2.18,9.57,.68)
  label(g,'CLOSED','#612112','#ffddad',0,1.72,.32,1.52,.46)
  label(g,'NH 44   /   चाय','#163839','#ffd291',-3.1,2.53,.28,1.19,.34)
  for(const z of [6.4,10]){
    const cot=group(scene,8.75,0,z)
    for(const x of [-.42,.42]){
      for(const side of [-1,1])tube(cot,0x784e29,x,.27,side*.92,.06,.54)
      box(cot,0x75421c,x,.44,0,.084,.092,1.91)
    }
    for(let i=-12;i<=12;i++)box(cot,i%3?0xb58853:0x844b39,0,.44,i*.074,.85,.045,.064)
    for(let i=-6;i<=6;i++)box(cot,0xceaf72,i*.061,.46,0,.023,.013,1.83)
    block(8.75,z,1,2,.54)
    bake(cot)
  }
  tube(g,black,1.34,2.68,1.97,.019,.61)
  ball(g,gold,1.34,2.31,1.97,.086,.12,.086)
  bake(g)
  const bulb=new T.PointLight(0xffa338,14,7)
  bulb.position.set(7.84,2.28,9.34)
  scene.add(bulb)
  return bulb
}
export function roadside(scene,block,van){
  const bulb=dhaba(scene,block)
  const escort=jeep(scene,false),scout=jeep(scene,true)
  const {x,z}=impact
  block(x,z,2.44,4.47,1.72)
  block(-2.45,21,2.44,4.47,2.4)
  const lock=group(van.g,0,1.68,3.44)
  box(lock,black,0,0,0,1.81,.76,.12,.06)
  label(lock,'CRYO-VAULT   06','#121b20','#94e5ff',0,.12,.07,1.66,.33)
  const seal=box(lock,green,0,-.16,.075,1.31,.058,.025)
  const vault=box(van.g,0x293d46,0,2.39,2.02,2.49,.52,2.11,.09)
  const zone=group(scene,bay.x,.041,bay.z)
  for(const r of [1.47,1.61]){
    const ring=mesh(zone,new T.RingGeometry(r-.055,r,64),green)
    ring.rotation.x=-PI/2
  }
  const halo=mesh(zone,new T.CylinderGeometry(1.53,1.53,.46,64,1,true),
    new T.MeshBasicMaterial({color:0x25ff92,transparent:true,opacity:.12,side:T.DoubleSide,depthWrite:false}),0,.24,0)
  const gate=group(scene,0,0,gateZ)
  for(const side of [-1,1]){
    box(gate,green,side*7.41,3.54,0,.14,7.08,.14)
    for(let i=0;i<6;i++){
      box(gate,green,side*7.37,.08,.88*i,.47,.1,.31)
      box(gate,green,side*6.67,1.2+i*.48,0,.64,.23,.08).rotation.z=side*.42
    }
  }
  box(gate,green,0,7,0,14.86,.18,.16)
  box(gate,green,0,.036,0,15,.022,.42)
  label(gate,'EXIT   //   SAFE CORRIDOR','#155142','#b0ffee',0,6.21,.12,9,1.24)
  bake(gate)
  function wreck(damaged=true){
    scout.position.set(x,0,z)
    scout.rotation.set(0,0,0)
    scout.scale.y=damaged?.593:1
    escort.position.set(-2.45,0,21)
    escort.rotation.y=0
    van.g.position.set(-5.9,0,11.73)
    van.g.rotation.set(0,.27,0)
    seal.material=damaged?gold:green
  }
  function animate(t){
    bulb.intensity=13+Math.sin(t*47)*2-(Math.cos(t*8)>.91?11:0)
    halo.material.opacity=.16+.08*Math.sin(t*4)
  }
  return {bulb,escort,scout,zone,gate,seal,wreck,animate,green}
}