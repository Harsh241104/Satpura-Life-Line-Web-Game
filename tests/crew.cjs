const assert = require('node:assert/strict')
const crew = require('../src/crew.json')
const lines = require('../src/dialogue.json')
const ids = ['Prakash','UNIT-2','UNIT-3','UNIT-4','UNIT-5']
module.exports = function verifyCrew(page) {
  assert.deepEqual(Object.keys(crew),ids)
  assert.deepEqual(Object.values(crew).map(a=>a.role),['driver','hero','photo','phones','quiet'])
  assert.equal(new Set(Object.values(crew).map(a=>a.seat.slice(0,2).join(','))).size,5)
  assert.deepEqual([...new Set(Object.values(lines).map(a=>a[0]))].sort(),ids)
  for(const [speaker,text,seconds,score] of Object.values(lines))assert.ok(text&&seconds>0&&score)
  let refs
  return async (mode,count=0)=>{
    const {p,s,finite}=await page.evaluate(()=>({p:probe.crew(),s:probe.state(),finite:probe.finite()}))
    assert.equal(s.mode,mode)
    assert.ok(finite,'nonfinite matrix in '+mode)
    assert.deepEqual(p.map(a=>a.id),ids)
    refs??=p.map(a=>a.uuid)
    assert.deepEqual(p.map(a=>a.uuid),refs)
    if(mode==='drive'){
      assert.deepEqual(p.map(a=>a.vehicle),['truck','escort','escort','escort','escort'])
      assert.ok(s.scout.z<s.truck.z && s.truck.z<s.escort.z)
    }else assert.equal(p.filter(a=>a.aboard).length,count,'aboard in '+mode)
    for(const a of p)if(a.vehicle==='truck'){
      const [x,z]=crew[a.id].seat
      assert.ok(Math.hypot(a.local.x-x,a.local.y-1.06,a.local.z-z)<.00001)
      assert.equal(a.armed,false)
    }
    if(mode==='boarding')assert.equal(await page.locator('#aboard').textContent(),count+' / 5 ABOARD')
  }
}