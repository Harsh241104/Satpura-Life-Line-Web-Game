import {V, PI, lerp, clamp, poseLegs, armPose, reach} from './model.js'
import {seat,truckPoint,hatch} from './convoy.js'
import {impact,gateZ,start} from './roadside.js'
import * as audio from './audio.js'
import { $, radar } from './ui.js'
import {MathUtils} from 'three'

const smooth=(a,b,t)=>MathUtils.smoothstep(t,a,b)
const seats=[[.52,-.42],[-.52,.91],[.52,.91],[-.52,-.42]]
const parked=[[-3.2,14.16],[-2,14.1],[-.95,14.08],[.15,14.14],[1.32,14.2]]
const runTo=[[-3.58,13.6],[-2,14.1],[-1.83,16.14],[-.69,15.72],[-2.92,15.87]]
const wallX=[5.04,6.64]

function foot(a,x,z,yaw,phase=0,stride=0,duck=0){
  a.aboard=false
  a.vehicle=null
  a.root.visible=true
  a.root.position.set(x,0,z)
  a.root.rotation.set(0,yaw,0)
  poseLegs(a,phase,stride,duck)
  a.rig.position.y=a.legs[0].position.y-.018
  a.rig.rotation.set(-.11-.17*stride-.21*duck,0,0)
  a.head.rotation.set(0,0,0)
  a.primary.visible=true
  a.primary.rotation.x=-a.rig.rotation.x
  armPose(a)
}
export function crawl(a,i,progress,stand=0){
  const phase=progress*14+i*PI
  foot(a,wallX[i],8.77-2.34*progress,0,phase,0,.95)
  const low=1-stand
  a.rig.rotation.x=-.25-low*1.05
  a.rig.position.y-=low*.092
  a.primary.rotation.x=-a.rig.rotation.x
  armPose(a)
  for(let j=0;j<2;j++){
    const drag=Math.sin(phase)*(j?1:-1)
    if(low>.5)reach(a,j,V(j?.29:-.29,.72+drag*.19,-.24))
    a.legs[j].rotation.x=lerp(a.legs[j].rotation.x,-.74+.18*drag,low)
    a.knees[j].rotation.x=lerp(a.knees[j].rotation.x,-.9-.31*drag,low)
    a.boots[j].rotation.x=lerp(a.boots[j].rotation.x,1.42,low)
  }
}
export function rearGuard(actors){
  foot(actors.driver,-3.58,13.6,0,0,0,.87)
  foot(actors.hero,-2.2,12.04,0,0,0,.87)
}
function trapped(a,progress){
  const seated=1-smooth(.06,.59,progress)
  const crouch=1-smooth(.5,1,progress)
  const {x,z}=start
  foot(a,x+.31*seated,z-.8*seated,PI*crouch)
  poseLegs(a,0,0,crouch,0,0,seated)
  a.rig.position.y=a.legs[0].position.y-.016
  a.rig.rotation.x=lerp(1.49,-.11,smooth(0,.61,progress))-.36*Math.sin(progress*PI)
  a.primary.visible=progress>.69
  if(progress<=.69)for(let i=0;i<2;i++)reach(a,i,V(i?.27:-.27,.33+.34*progress,-.29-.34*progress))
  else armPose(a)
}

export function director({env,cam,actors,opening,squad,fx,blast,light,sheet,portrait,keys,speak,switchTo,change,report,reset,finish,clip,look,noise}){
  const {road,van}=env
  const {driver,hero:side,phones:ear,photo:rear,quiet:support}=actors
  const companions=[driver,rear,ear,support]
  let time=0,stage, speed,steer,started,skidX,skidZ,heat,fireWait,suppressed,rounds,loading,heave,gear,signalled,firstHit,secondHit
  const eye=V(),target=V()
  function camera(from,to,fov=58,roll=0){
    cam.position.copy(from);cam.lookAt(to)
    cam.rotateZ(roll)
    cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()
  }
  function scene(id,title,task,guide=''){
    stage=id;time=0
    change(id)
    $('scene').textContent=title
    $('task').textContent=task
    $('detail').textContent=''
    $('guide').textContent=guide
    $('prompt').textContent=''
  }
  function startDrive(escape=false){
    speed=steer=gear=0;started=false;signalled=false
    heat=fireWait=suppressed=loading=rounds=0
    heave=null
    if(!escape){
      firstHit=secondHit=null
      road.wreck(false)
      hatch(van,0)
      van.g.rotation.set(0,0,0)
      van.g.position.set(-1.5,0,167)
      van.wheel.rotation.z=0
      sheet.visible=portrait.visible=false
      for(const e of opening)e.root.visible=false
      speak('brief')
    }else{
      env.clearLane(true)
      road.seal.material=road.green
      light.intensity=0
      audio.sfx('horn');speak('escape')
    }
    road.gate.visible=escape
    scene(escape?'escape':'drive',escape?'ACT 06   //   EXTRACTION':'ACT 01   //   PENCH TIGER RESERVE',
      escape?'REACH THE GREEN GATE':'FOLLOW THE SCOUT  /  NH 44',
      'W  ACCELERATE    ·    A / D  STEER    ·    S  BRAKE    ·    MOUSE  LOOK    ·    ESC  PAUSE')
    switchTo(driver)
    drive(0)
  }
  function occupy(t){
    seat(driver,van,t)
    const jeep=road.escort
    squad.slice(1).forEach((a,i)=>{
      const [x,z]=seats[i]
      seat(a,van,t)
      a.vehicle='escort'
      a.root.position.copy(jeep.localToWorld(V(x,.3,z)))
      a.root.quaternion.copy(jeep.quaternion)
      a.head.rotation.y=i===0?-.86:i===1?1.24:i===2?.29:-.32
      a.rig.rotation.y=i===1?1.27:0
      if(i===2)reach(a,1,V(.25,.62,-.04))
      if(i===3){
        a.primary.visible=true
        a.primary.rotation.x=.34
        armPose(a,a.primary,.5+.5*Math.sin(t*6))
      }
      if(i===0)for(let j=0;j<2;j++)reach(a,j,V(j?.17:-.17,.28,-.47))
    })
  }
  function drive(dt){
    const escaping=stage==='escape'
    const pos=van.g.position
    const accel=keys.has('KeyW'),brake=keys.has('KeyS')
    if(accel)started=true
    const max=escaping?27:13
    speed=clamp(speed+dt*(brake?-18:accel?8:-4),0,max)
    steer=lerp(steer,Number(keys.has('KeyD'))-Number(keys.has('KeyA')),1-Math.exp(-8*dt))
    pos.z=Math.max(escaping?gateZ:22,pos.z-speed*dt)
    pos.x=clamp(pos.x+steer*dt*speed*.35,-5.8,5.8)
    const steerYaw=-steer*.19*speed/max
    let yaw=steerYaw
    if(escaping){
      // Merge out from the damaged shoulder before passing the scout wreck.
      const pull=smooth(11.73,2,pos.z)
      const p=smooth(0,1,(11.73-pos.z)/9.73)
      const rightLane=1-smooth(28,36,-pos.z)
      pos.x=clamp(pos.x,lerp(-5.9,1.7,p)*rightLane-5.8*(1-rightLane),lerp(-5.9,3.10,p)*rightLane+5.8*(1-rightLane))
      yaw=lerp(lerp(.27,0,p)-.82*Math.sin(p*PI),steerYaw,smooth(0,1,p))
    }else{
      const merge=1-smooth(22,60,pos.z)
      pos.x=clamp(pos.x,-5.8+merge*.29,5.8-merge*11.31)
      road.scout.position.set(lerp(pos.x,impact.x,merge),0,pos.z-20.55)
      road.escort.position.set(pos.x,0,pos.z+9.27)
      road.scout.rotation.y=road.escort.rotation.y=steerYaw*(1-merge)
    }
    van.g.rotation.set(0,yaw,0)
    van.wheel.rotation.z=-steer*.63
    if(escaping)for(const a of squad)seat(a,van,time)
    else occupy(time)
    const n=Math.floor(speed/7)
    if(n!==gear){gear=n;audio.sfx('gear')}
    const meters=Math.ceil(pos.z-(escaping?gateZ:22))
    $('detail').textContent=Math.round(speed*3.6)+' KM/H   ·   '+(escaping?meters+' M   /   5 ABOARD':'18:42 IST   ·   CRYO-VAULT SEALED')
    $('prompt').textContent=speed<.5?'W   /   DRIVE':''
    const aim=look()
    const a=aim.yaw
    eye.set(pos.x+Math.sin(a)*10.2,5.34-aim.pitch*3,pos.z+Math.cos(a)*10.2)
    target.set(pos.x-Math.sin(a)*11,1.4+aim.pitch*3,pos.z-Math.cos(a)*11)
    camera(eye,target,61+speed*.19,-steer*.024)
    if(!escaping){
      const dist=167-pos.z
      if(dist>30 && dist<86){
        const jeep=road.escort
        const rearView=dist>=55
        const local=(x,y,z)=>jeep.localToWorld(V(x,y,z))
        camera(rearView?local(-.08,2.25,-1.69):local(-.11,2.12,.46),
          rearView?local(-.08,1.56,.92):local(.38,1.69,-.73),rearView?64:71)
        light.position.copy(local(0,2.1,.32));light.intensity=1.9
        $('detail').textContent=rearView?'ESCORT 02   //   REAR CHECK':'ESCORT 02   //   DRIVER SIDE'
      }else light.intensity=0
      if(dist>=108&&!signalled){
        signalled=true;audio.sfx('static')
      }
      radar(pos,0,[],signalled,time)
      noise(0,signalled?.14:0,0)
      if(pos.z<=22){
        skidX=pos.x;skidZ=pos.z
        scene('impact','ACT 02   //   AMBUSH','SCOUT HIT')
        detonate(false)
        audio.sfx('brake');speak('blast')
        hitScene(0)
      }
    }
    audio.ambience(.24+.76*speed/max,escaping?.12:.035,signalled?.78:0,0)
    if(escaping&&pos.z<=gateZ)finish(true)
  }
  function detonate(second){
    if(second)secondHit=impact.clone()
    else firstHit=impact.clone()
    road.scout.scale.y=.593
    blast.position.copy(impact)
    blast.intensity=780
    fx.sparks(impact,82)
    fx.sparks(impact,32,0xff5118)
    audio.sfx('crash')
  }
  function rocket(q){
    const tip=V(10.7,4.2,-9).lerp(impact,q)
    fx.streak(tip.clone().lerp(V(10.7,4.2,-9),.16),tip,0xff8524,.12,.076)
  }
  function hitScene(dt){
    const p=1-(1-clamp(time/1.63,0,1))**2
    van.g.position.set(lerp(skidX,-5.9,p),0,lerp(skidZ,11.73,p))
    van.g.rotation.set(0,.27*p+.33*Math.sin(PI*p),0)
    road.escort.position.set(lerp(skidX,-2.45,p),0,lerp(skidZ+9.27,21,p))
    occupy(time)
    const shake=.09*Math.exp(-time*3)
    camera(V(2.46,3.45,10.5+time*2),V(-5.4,1.59,lerp(1.45,11.73,p)),67,.13*Math.sin(PI*p)+shake*Math.sin(time*58))
    if(time>1.64){
      if(!opening[0].root.visible){
        road.wreck()
        opening.forEach((a,i)=>foot(a,i?6.2:-.46,i?-5.1:-4,PI))
        audio.sfx('boot')
      }
      const q=smooth(1.65,3.64,time)
      squad.forEach((a,i)=>{
        const [x,z]=parked[i]
        const fromX=[-3.55,-.86,-3.96,-.91,-3.95][i]
        const fromZ=i===0?10.57:i<=2?20.4:22.12
        const pace=Math.sin(PI*q)
        foot(a,lerp(fromX,x,q),lerp(fromZ,z,q),0,q*22,pace,.88*smooth(.8,1,q))
      })
      hatch(van,1-smooth(1.84,2.54,time))
      camera(V(5.16,3.01,18.46),V(-1.9,1.22,14.42),63)
      if(time>=3.64){
        scene('suppress','ACT 02   //   DRIVER SIDE','SUPPRESS THE GUNNERS','MOUSE  AIM   ·   HOLD LEFT  FIRE   ·   RIGHT  RELOAD   ·   ESC  PAUSE')
        switchTo(side);speak('blind')
        heat=fireWait=suppressed=loading=0;rounds=30
        suppress(0,false)
      }
    }
  }
  function burst(a,to,ally){
    const src=a.primary.localToWorld(V(0,0,-.728))
    const end=to.clone()
    if(clip(src,end))fx.sparks(end,3)
    fx.shot(src,end,ally)
    audio.sfx(ally?'rifle':'hostile',a.root.position.x/9)
  }
  function reload(){
    if(stage==='suppress'&&rounds<30&&!loading){
      loading=1.29;audio.sfx('reload')
    }
  }
  function suppress(dt,held){
    const {yaw,pitch}=look()
    const heading=clamp(yaw,-1.22,1.22)
    const h=clamp(pitch,-.38,.49)
    const dir=V(-Math.sin(heading)*Math.cos(h),Math.sin(h),-Math.cos(heading)*Math.cos(h))
    const eye=V(-1.35,1.73,16.48)
    camera(eye,eye.clone().add(dir),57)
    foot(side,-2,14.1,heading,0,0,held?.04:.6)
    side.rig.rotation.x=h-.13;armPose(side,side.primary,loading?Math.sin(PI*loading/1.29):0)
    fireWait -= dt
    if (!held || loading) fireWait = Math.max(0, fireWait)
    if(loading>0){
      loading=Math.max(0,loading-dt)
      if(!loading)rounds=30
    }
    const zone=eye.clone().addScaledVector(dir,20)
    const lined=zone.x>-5.4&&zone.x<9.6&&zone.y>-.4&&zone.y<5.3
    if(held&&fireWait<=0&&!loading){
      if(rounds){
        burst(side,eye.clone().addScaledVector(dir,31),true)
        fireWait += .093;rounds--
        if(lined){heat=Math.min(1,heat+.102);suppressed++}
        if(rounds===3)audio.sfx('dry')
      }else reload()
    }
    if(heat>=1)suppressed=Math.min(99,suppressed+dt)
    const move=Math.min(heat,smooth(.46,4.4,time))
    companions.forEach((a,j)=>{
      const i=squad.indexOf(a)
      const [x,z]=parked[i],[tx,tz]=runTo[i]
      const run=clamp((move-j*.045)/.865,0,1)
      const stride=Math.sin(PI*run)
      foot(a,lerp(x,tx,run),lerp(z,tz,run)+.38*stride,0,run*13,stride,.86)
      a.rig.rotation.x=.23
      a.primary.position.y=.87
      a.primary.rotation.x=-.22
      armPose(a)
    })
    if(Math.floor(time*9)>Math.floor((time-dt)*9)){
      const j=Math.floor(time*9)
      const foe=opening[j%2]
      burst(foe,V(-2+j%4,.9,14),false)
      if(j%3===0)burst(companions[j%4],foe.root.position.clone().add(V(0,1.3,0)),true)
      if(j%7===0)audio.sfx('ricochet',.77)
    }
    $('detail').textContent=Math.round(move*100)+'% REGROUPED   /   '+(loading?'RELOADING':rounds+' ROUNDS')
    $('prompt').textContent=heat>=1?'SQUAD MOVING TO THE TRUCK':lined?'HOLD LEFT   /   COVER THE ROAD':'AIM AT THE GUNNERS AHEAD'
    radar(side.root.position,heading,[],true,time)
    if(move>=1){
      for(const a of squad)a.primary.position.y=.374
      scene('scatter','ACT 03   //   SECOND STRIKE','GET TO THE DHABA')
      speak('second');audio.sfx('whistle')
      report()
    }
  }
  function scatter(dt){
    if(time<.76){
      rocket(time/.76)
      camera(V(.69,3.4,17.6),V(-4,1.15,3),64)
      return
    }
    if(time-dt<.76)detonate(true)
    const q=smooth(.76,2.22,time)
    const walk=Math.sin(q*PI)
    const from=runTo[3]
    foot(ear,lerp(from[0],start.x+.31,q),lerp(from[1],start.z-.8,q),PI*q,q*15,walk,.9*q)
    ear.root.position.y=walk*.84
    ear.rig.rotation.x=1.49*q
    ear.primary.visible=false
    if(q===1)trapped(ear,0)
    foot(driver,-3.58,13.6,.34,q*9,walk,.9)
    foot(side,-2-.2*q,14.1-2.06*q,0,q*9,walk,.9)
    const progress=smooth(2.22,5.77,time)
    for(const [i,a] of [rear,support].entries()){
      const [x,z]=runTo[i?4:2]
      if(q<1){
        const lane=smooth(.76,1.78,time)
        foot(a,lerp(x,wallX[i],lane),lerp(z,8.77,smooth(1.25,2.22,time)),-1.12*(1-q),q*21,walk,q)
      } else crawl(a,i,progress)
    }
    sheet.visible=true
    const fall=smooth(1.51,2.58,time)
    sheet.position.set(lerp(7.55,start.x,fall),lerp(3.58,.79,fall),start.z)
    sheet.rotation.set(.09,.13,lerp(-.54,.11,fall))
    if(time-dt<2.52&&time>=2.52){audio.sfx('metal');fx.sparks(sheet.position,32)}
    if(time-dt<2.72&&time>=2.72)speak('wall')
    if(time-dt<4.2&&time>=4.2)audio.sfx('crawl')
    if(time-dt<5.48&&time>=5.48)speak('parcel')
    if(time<2.75)camera(V(-.22,3.33,11.92),V(5,1.52,8.3),69,.19*walk)
    else if(time<5.45)camera(V(2.13,1.24,10.24),V(6.06,.69,6.57),64)
    else camera(V(.71,1.64,16.78),V(-4.6,1.32,13.35),58)
    if(time>=7.47){
      scene('recover','','')
      switchTo(ear)
      $('black').style.opacity=1
      audio.quiet();audio.sfx('ring');speak(null)
      heave=null
    }
  }
  function lift(){
    if(stage!=='recover'||time<2.46||heave!==null)return
    heave=time
    audio.drop();audio.sfx('metal');speak('rise')
    fx.sparks(sheet.position,29)
    $('prompt').textContent=''
  }
  function recover(dt){
    if(time>=.47&&time-dt<.47)audio.music(true)
    const fade=smooth(1.22,2.43,time)
    $('black').style.opacity=1-fade
    if(time>=2.46&&heave===null){
      $('prompt').textContent='SPACE  /  F     HEAVE THE TIN SHEET'
      if(keys.has('Space')||keys.has('KeyF'))lift()
    }
    const s=heave===null?0:time-heave
    const rise=smooth(.34,2.78,s), toss=smooth(0,1.92,s), hand=smooth(1.38,3.27,s)
    trapped(ear,rise)
    sheet.position.set(start.x+5*toss,.79-.65*toss+Math.sin(PI*toss)*2.58,start.z+.51*toss)
    sheet.rotation.set(.09+toss*PI*2,.13+.59*toss,.11+PI*toss)
    light.position.set(4.64,.45,7.02);light.color.set(0xff6221)
    light.intensity=fade*(12+3*Math.sin(time*11))*(1-hand)
    noise((1-fade)*1.6+.33*(1-rise),0,.006*(1-rise))
    const {x,z}=start
    eye.set(x-1.93,1.07,z+1.81)
    target.set(x,.65,z)
    if(s<.32){
      eye.set(x-.23,.51,z-.16);target.set(x+.15,.89,z-.82)
    }else{
      eye.lerp(V(x+.647,1.672,z+2.29),hand)
      target.y+=rise*.67
      target.lerp(V(x+.647,1.36,z-6.17),hand)
    }
    camera(eye,target,61-3*hand)
    if(s>=3.27){light.color.set(0x76d9ff);reset(false)}
  }
  function update(dt,held){
    const old=time;time+=dt
    blast.intensity*=Math.exp(-dt*5)
    switch(stage){
      case 'drive': {
        const distance=167-van.g.position.z
        drive(dt)
        const current=167-van.g.position.z
        for(const [at,line] of [[30,'side'],[55,'rear'],[79,'ready'],[98,'warning']]){
          if(distance<at&&current>=at){speak(line);if(line==='ready')audio.sfx('reload')}
        }
        if(distance<134&&current>=134)audio.sfx('whistle')
        if(current>134&&stage==='drive')rocket((current-134)/11)
        break
      }
      case 'impact':hitScene(dt);break
      case 'suppress':suppress(dt,held);break
      case 'scatter':scatter(dt);break
      case 'recover':recover(dt);break
      case 'escape':drive(dt);break
    }
  }
  return {startDrive,update,lift,reload,shoot:()=>suppress(0,true),
    state:()=>({time,stage,speed,heat,rounds,loading,heave,firstHit,secondHit})}
}
