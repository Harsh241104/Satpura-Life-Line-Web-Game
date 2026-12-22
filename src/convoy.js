import { V, PI, lerp, person, label, reach, poseLegs } from './model.js'
import crew from './crew.json'
import { MathUtils } from 'three'

export function createCrew(scene) {
  const actors = Object.entries(crew).map(([id, spec]) => {
    const a=person(scene,spec.role)
    a.id=a.root.name=id
    a.seat=spec.seat
    a.vehicle=null
    a.duty=spec.duty
    a.aboard=false
    label(a.rig,id,'#12212a','#edf3e6',0,.167,.36,.24,.061)
    return a
  })
  return Object.fromEntries(actors.map(a=>[a.role,a]))
}

export function truckPoint(van,x,y,z) {
  return V(x,y,z).applyQuaternion(van.g.quaternion).add(van.g.position)
}

export function seat(a,van,time,lean=0) {
  const [x,z,yaw]=a.seat
  a.aboard=true
  a.vehicle='truck'
  a.root.visible=true
  a.root.position.copy(truckPoint(van,x,1.06,z))
  a.root.quaternion.copy(van.g.quaternion)
  a.root.rotateY(yaw)
  if(a.primary)a.primary.visible=false
  a.rig.position.y=.9
  a.rig.rotation.set(-.087+.025*Math.sin(time*4+x)-lean,0,0)
  a.head.rotation.set(.06*Math.cos(time*3+x),.13*Math.sin(time*1.7+z),0)
  for(let i=0;i<2;i++){
    const side=i?1:-1
    a.legs[i].position.y=.914
    a.legs[i].rotation.set(1.47,side*-.12,0)
    a.knees[i].rotation.x=-1.28
    a.boots[i].rotation.set(-.19,0,0)
    const target=a.role==='driver'
      ?a.rig.worldToLocal(van.wheel.localToWorld(V(side*.207,.04,0)))
      :V(side*.19,.043,-.35)
    reach(a,i,target)
  }
}

// A sliding door and folding steps on the shoulder side keep the parcel bay sealed.
export function hatch(van,open) {
  van.door.position.z=-.51+1.44*open
  van.steps.visible=open>.02
  van.steps.position.x=-1.1*(1-open)
}

const smooth=(a,b,t)=>MathUtils.smoothstep(t,a,b)
// Approach the aisle from separate lanes. The far seats fill first.
const paths=[
  ['driver',2.9,-2.31],
  ['hero',4.1,-1.55],
  ['photo',5.6,-.15],
  ['phones',5.7,1.35],
  ['quiet',3.47,2.43],
]
export const boardingEnd=10.1
export function boardingShot(actors,van,cam,light,time) {
  const open=smooth(0,.65,time)-smooth(7.71,8.05,time)
  hatch(van,open)
  for(const [index,[role,x,z]] of paths.entries()){
    const a=actors[role], t=time-1.23*index
    if(t>=2.72){
      seat(a,van,time)
      continue
    }
    a.aboard=false
    a.vehicle=null
    a.root.visible=true
    a.primary.visible=false
    const walk=smooth(-.65,1.08,t), up=smooth(1,1.92,t)
    const inside=smooth(1.84,2.58,t), sit=smooth(2.32,2.72,t)
    const [sx,sz,yaw]=a.seat
    const px=lerp(lerp(x,2.58,walk)-1.44*up,sx,inside)
    const pz=lerp(lerp(z,-.51,walk),sz,smooth(2.14,2.65,t))
    a.root.position.copy(truckPoint(van,px,1.4*up-.34*sit,pz))
    const travel=lerp(Math.atan2(x-2.58,z+.51),PI/2,walk)
    a.root.rotation.set(0,van.g.rotation.y+lerp(travel,yaw,smooth(2,2.64,t)),0)
    const crouch=smooth(1.19,1.85,t)*(1-sit)
    const speed=smooth(-.7,0,t)*(1-smooth(1.88,2.66,t))
    const phase=walk*7+up*PI*4+inside*5
    poseLegs(a,phase,speed,crouch,Math.sin(PI*up)*.5)
    a.rig.position.y=a.legs[0].position.y-.016
    a.rig.rotation.set(-.09-.2*speed-.22*crouch,0,0)
    a.head.rotation.set(0,.15*Math.sin(2*time+index),0)
    for(let i=0;i<2;i++){
      const side=i?1:-1
      const swing=side*speed*Math.cos(phase)
      reach(a,i,V(side*.26,.026+.13*speed,-.17-.26*swing-.13*crouch))
      const leg=a.legs[i]
      leg.rotation.x=lerp(leg.rotation.x,1.47,sit)
      a.knees[i].rotation.x=lerp(a.knees[i].rotation.x,-1.28,sit)
      a.boots[i].rotation.x=lerp(a.boots[i].rotation.x,-.19,sit)
    }
  }
  light.position.copy(truckPoint(van,.86,2.85,-.49))
  light.intensity=3.2
  const pan=smooth(0,7.9,time)
  if(time<8.05){
    cam.position.copy(truckPoint(van,9.3-2*pan,3.1-.98*pan,3.15-4.43*pan))
    cam.lookAt(truckPoint(van,1.55,1.58,-.41))
    cam.fov=53
  }else{
    const drift=smooth(8.05,boardingEnd,time)
    cam.position.copy(truckPoint(van,3.8+drift*2,2.55,-5.9-drift*1.8))
    cam.lookAt(truckPoint(van,0,2.12,-1.18))
    cam.fov=42
  }
  cam.updateProjectionMatrix()
}
