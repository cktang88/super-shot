import assert from 'node:assert/strict'
import test from 'node:test'
import { Game, boltSpeed } from '../src/game.js'
import { vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

function arena() {
  return skipOpening(new Game({bounds:[14,14],start:[0,6],boxes:[],items:[],
    spawns:[[0,-4]],waves:[[[0,'scatter',0]]]},1,1,false))
}

function checkCone(bolts,hostile) {
  assert.equal(bolts.length,hostile ? 5 : 9)
  const [center,...outer]=bolts
  const offsets=outer.map(b=>{
    assert.equal(b.hostile,hostile)
    assert.equal(b.speed,boltSpeed)
    assert.deepEqual(b.source,center.source)
    assert.ok(Math.abs(b.dir.length()-1)<1e-8)
    const parallel=b.dir.dot(center.dir)
    assert.ok(parallel>.99 && parallel<.998)
    return b.dir.clone().addScaledVector(center.dir,-parallel)
  })
  assert.ok(offsets.reduce((v,p)=>v.add(p),vec()).length()<1e-8)
  // Two equal principal widths in the plane of travel rule out a fan.
  const x=offsets[0].clone().normalize()
  const y=vec().crossVectors(center.dir,x)
  const variance=axis=>offsets.reduce((sum,v)=>sum+axis.dot(v)**2,0)
  assert.ok(variance(y)>.02)
  assert.ok(Math.abs(variance(y)-variance(x))<1e-8)
}

test('player and enemy scatter attacks occupy both dimensions of a cone',()=>{
  const g=arena(),e=g.enemies[0]
  g.item={kind:'scatter',ammo:3}
  g.attack()
  checkCone(g.bolts,false)
  g.bolts.length=0
  e.wait=0
  for(let i=0;i<500 && !g.bolts.length;i++) g.stepEnemy(e,1/144,1/144)
  checkCone(g.bolts,true)
  assert.ok(g.bolts.some(b=>b.dir.y>.04) && g.bolts.some(b=>b.dir.y<-.04))
})

test('steep volleys rotate reproducibly and stay centered on the same axis',()=>{
  const run=()=>{
    const game=arena()
    const result=[]
    for (const hostile of [true,false]) for(const y of [1,-1,.2]) {
      const axis=vec(0,y,Math.sqrt(1-y*y))
      for(let i=0;i<2;i++) {
        game.bolts=[]
        game.volley(vec(1,1,1),axis,'scatter',hostile)
        checkCone(game.bolts,hostile)
        assert.ok(game.bolts[0].dir.distanceTo(axis)<1e-8)
        result.push(game.bolts[1].dir)
      }
    }
    assert.notDeepEqual(result[0],result[1])
    return result
  }
  assert.deepEqual(run(),run())
})
