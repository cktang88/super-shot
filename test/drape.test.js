import test from 'node:test'
import assert from 'node:assert/strict'
import { Drape, fabricClock, exposure } from '../src/drape.js'

test('tie pivots at the collar and preserves its length through gusts, turns and impact',()=>{
  for (const kind of ['ranger','runner','warden']) {
    const drape=new Drape(kind)
    const {path,tail}=drape
    assert.ok(path.at(-1)[0]>0, "The opening crosswind carries each tie to the right")
    let excursion=0
    for(let i=0;i<180;i++) {
      const t=i/60
      drape.update(fabricClock(t*.07,t),13,exposure[0],Math.sin(t),{x:.2,z:.5},
        i<60 ? 1:0,.25,i>80 ? .73 : 0, i===96?1:0)
      assert.equal(tail[0].length(),0)
      for(let j=1;j<path.length;j++) {
        const v=path[j].slice(0,3).map((x,k)=>(x-path[j-1][k])/1000)
        const moved=v.map((x,k)=>x+tail[j].getComponent(k)-tail[j-1].getComponent(k))
        assert.ok(Math.abs(Math.hypot(...v)-Math.hypot(...moved))<1e-7)
      }
      excursion=Math.max(excursion,Math.abs(tail.at(-1).y))
    }
    assert.ok(excursion>.02 && excursion<.45)
  }
})

test('a held clock freezes the cloth, while stopping movement leaves the lining in motion',()=>{
  const rig=new Drape('ranger')
  const tick=(t,v)=>rig.update(t,2,1,0,null,v,0,0,0)
  tick(0,1)
  tick(.05,0)
  assert.ok(rig.drive.x>0 && rig.drive.x<1)
  const pose=rig.tail.map(p=>p.clone())
  tick(.05,0)
  assert.deepEqual(rig.tail,pose)
  tick(.3,0)
  assert.ok(rig.drive.x<.2)
  assert.notDeepEqual(rig.tail,pose)
})
