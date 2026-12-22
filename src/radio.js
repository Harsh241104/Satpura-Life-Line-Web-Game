// The last field of each subtitle is a phonetic score. Uppercase symbols
// represent sh, ch, th and ng. Generate only the lines heard this session.
export const profiles = {
  Prakash: [91,.89,540,.95], 'UNIT-2':[164,1.075,1830,.87],
  'UNIT-3':[114,.96,810,1], 'UNIT-4':[148,1.02,1260,.98],
  'UNIT-5':[191,1.13,2160,.82],
}
const formants={
  a:[735,1260,2530], e:[540,1830,2500], i:[285,2300,2980],
  o:[520,864,2450], u:[350,819,2270], y:[295,2190,2880],
  l:[390,1120,2700], r:[440,1300,1660], w:[300,712,2150],
  m:[240,980,2000], n:[265,1530,2650], N:[270,1800,2490],
}
export function synth(ctx,[speaker,,seconds,score]){
  const [base,size,,rate]=profiles[speaker]
  const hz=22050
  const units=[...score].map(ch=>({
    ch,weight:/[aeiou]/.test(ch)?1.6: /[!.,?]/.test(ch)?1.35:ch===' '?.42:.84
  }))
  const step=Math.min(.091*rate,(seconds-.08)/units.reduce((s,u)=>s+u.weight,0))
  const length=units.reduce((s,u)=>s+Math.round(hz*step*u.weight),0)
  const buf=ctx.createBuffer(1,length,hz)
  const data=buf.getChannelData(0)
  let phase=0, k=0, lastNoise=0
  const channels=[0,1,2].map(j=>({a:0,b:0,r:Math.exp(-Math.PI*(85+j*43)/hz),f:formants.e[j]}))
  for(const {ch,weight} of units){
    const count=Math.round(hz*step*weight)
    const vowel=formants[ch], stop=/[ptkbdgCj]/.test(ch), silent=/[ !.,?]/.test(ch)
    const voice=!!vowel||/[bdgvDzj]/.test(ch)
    const consonant=/[sz]/.test(ch)?6400:/[SCj]/.test(ch)?3500:ch==='h'?1450:2450
    const target=vowel||[300,consonant,consonant+470]
    for(let i=0;i<count;i++,k++){
      const q=i/count
      const pitch=base*(1.1+.082*Math.sin(27*k/hz)+.039*Math.sin(10*k/hz)-.19*k/length)
      phase=(phase+pitch/hz)%1
      const noise=Math.random()*2-1
      const burst=stop? (q<.5?0:Math.exp(-9*(q-.5))):1
      const buzz=(1-2*phase)*.48
      const src=silent?0:burst*((voice?buzz:0)+(vowel?.018:.49)*(noise-lastNoise*.52))
      lastNoise=noise
      let val=0
      for(let j=0;j<3;j++){
        const v=channels[j]
        v.f+=.009*(target[j]*size-v.f)
        const out=src*(1-v.r)+2*v.r*Math.cos(2*Math.PI*v.f/hz)*v.a-v.r*v.r*v.b
        v.b=v.a;v.a=out
        val+=out*[1,.68,.32][j]
      }
      data[k]=Math.tanh(val*3.1)*(vowel?.85:.56)*Math.min(1,(length-k)/120)
    }
  }
  return buf
}