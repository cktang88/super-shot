import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, gear } from '../src/game.js'
import { maps } from '../src/levels.js'
import { vec } from '../src/space.js'
import { createSentinel } from '../src/sentinels.js'
import { skipOpening } from '../tools/fixture.js'

const idle={x:0,z:0}
function scene(items,boxes=[],spawns=[[0,0]]) {
  const events=[]
  const g=skipOpening(new Game({
    bounds:[14,14],start:[0,8],boxes,items,spawns,
    waves:[spawns.map((_,i)=>[i,'stream',0])],
  },1,1,false,(name,data)=>events.push({name,data})))
  for(const actor of g.enemies) {
    g.dislodge(actor,true).remove=true
    actor.stun=1
  }
  return {g,e:g.enemies[0],events}
}

function until(g,done,input=idle) {
  for(let i=0;i<3600 && !g.finished && !done();i++) g.update(1/30,input)
  assert.ok(done(), 'timed out waiting for '+done)
}

test('recovery waits out stagger and picks the shortest walk around walls',()=>{
  const {g,e}=scene([[0,3,'mug'],[0,3.1,'pulse'],[0,3.4,'saber'],[1.2,2.6,'scatter'],[-3,3,'lance']],
    [[.6,2.6,.3,5,2.5]])
  g.drops[1].ammo=0
  g.drops[2].ground=false
  g.drops[2].vel.y=10
  until(g,()=>g.time>=.94)
  assert.equal(e.kind,'fists')
  assert.ok(!e.seek)
  until(g,()=>!!e.seek)
  assert.equal(e.seek.kind,'lance')
  until(g,()=>e.kind==='lance')
  assert.equal(g.drops.filter(d=>d.kind==='lance').length,0)
  assert.ok(e.pickup.held)
  assert.equal(e.charge,0)
})

test('a player can take the item during the approach or reach without duplication',()=>{
  for(const atHand of [false,true]) {
    const {g,e,events}=scene([[0,5,'pulse'],[-6,3,'maul']])
    g.item={kind:'fists',ammo:Infinity}
    until(g,()=>atHand ? e.pickup?.time>.15 : !!e.seek)
    assert.equal(e.seek.kind,'pulse')
    g.look(0,.43)
    assert.equal(g.target().obj,e.seek)
    g.take()
    assert.equal(g.item.kind,'pulse')
    until(g,()=>e.kind==='maul')
    assert.deepEqual(events.filter(a=>a.name==='rearm').map(a=>a.data.kind),['maul'])
    assert.equal(g.drops.length,0)
  }
})

test('two actors reserve different items and a defeated actor releases its claim',()=>{
  const {g,events}=scene([[0,4,'pulse'],[12,3,'saber']],[],[[-1,0],[1,0]])
  until(g,()=>g.enemies.every(e=>e.seek))
  const owner=g.enemies.find(e=>e.seek.kind==='pulse')
  const survivor=g.enemies.find(e=>e!==owner)
  assert.equal(survivor.seek.kind,'saber')
  g.hit(owner,vec(1,0,0),10)
  until(g,()=>survivor.kind!=='fists')
  assert.equal(survivor.kind,'pulse')
  assert.equal(events.filter(a=>a.name==='rearm').length,1)
})

test('hand reaches the item, then the actor stands before using the new role',()=>{
  const {g,e,events}=scene([[1.2,2,'pulse']])
  g.drops[0].ammo=2
  const model=createSentinel(e.type)
  until(g,()=>e.pickup?.held)
  model.root.position.copy(e.pos)
  model.root.rotation.y=e.gait.yaw
  model.animate({...e,armed:true,melee:!!gear[e.kind].range,time:g.time})
  assert.ok(model.socket.getWorldPosition(vec()).distanceTo(e.pickup.drop.pos)<.14)
  until(g,()=>!e.pickup)
  assert.equal(e.charge,0)
  assert.ok(e.wait>0)
  until(g,()=>events.some(a=>a.name==='enemyFire'))
  assert.equal(events.find(a=>a.name==='enemyFire').data.kind,'pulse')
  assert.equal(g.dislodge(e,true).ammo,2)
})

test('an actor can climb the headquarters stairs to the only available item',()=>{
  const g=skipOpening(new Game({...maps[3],items:[[-11.28,5.5,'lance',3.6]],
    spawns:[[-9.45,14.3]],waves:[[[0,'pulse',0]]]},3,1,false))
  const e=g.enemies[0]
  g.dislodge(e,true).remove=true
  e.searchAt=0
  until(g,()=>e.kind==='lance',{x:1,z:0})
  assert.equal(e.pos.y,3.6)
})

test('on every location an isolated disarmed enemy can return to play',()=>{
  for(const [i,map] of maps.entries()) {
    const g=skipOpening(new Game(map,i,1,false))
    const e=g.enemies[0]
    g.enemies=[e]
    g.pending=[]
    g.dislodge(e,true)
    e.stun=1
    until(g,()=>e.kind!=='fists'&&!e.pickup,{x:1,z:0})
    assert.ok(g.time<10,map.name)
  }
})

test('a reachable counter item is picked up without walking onto the counter',()=>{
  const {g,e}=scene([[0,3.26,'pulse',.86,.86,.32]],[[0,3.5,2,1,.86]])
  e.searchAt=0
  until(g,()=>!!e.pickup?.held)
  assert.equal(e.kind,'pulse')
  assert.ok(e.pos.z<2.64 && e.pos.y===0)
  assert.ok(Math.abs(e.pickup.height-.86)<.01)
  const model=createSentinel(e.type)
  model.root.position.copy(e.pos)
  model.root.rotation.y=e.gait.yaw
  model.animate({...e,armed:true,melee:false,time:g.time})
  assert.ok(model.socket.getWorldPosition(vec()).distanceTo(vec(0,.96,3.26))<.1)
})

test('an upper gallery drop against a wall can be reached from the walking side',()=>{
  const {g,e}=scene([[0,3.38,'pulse',3.24]],[
    [0,0,14,14,.24,3], [0,4,4,1,3,3.24]
  ],[[0,0,3.24]])
  e.searchAt=e.stun=0
  g.stepEnemy(e,.01,.01)
  assert.equal(e.seek?.kind,'pulse')
  until(g,()=>!!e.pickup?.held)
  assert.equal(e.pos.y,3.24)
  assert.ok(e.pos.z<=3.5-.365)
})

test('an actor abandons the reach when a loose item rolls away or falls off its support',()=>{
  for(const falls of [false,true]) {
    const {g,e,events}=scene([[0,.47,'pulse']])
    e.searchAt=e.stun=0
    until(g,()=>e.pickup?.time>.15)
    const d=e.pickup.drop
    if(falls) d.ground=false
    else d.pos.x+=1.35
    for(let i=0;i<30;i++) g.stepEnemy(e,.01,.01)
    assert.equal(e.kind,'fists')
    assert.ok(!d.remove)
    assert.equal(events.filter(a=>a.name==='rearm').length,0)
  }
})
