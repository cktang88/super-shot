import test from 'node:test'
import assert from 'node:assert/strict'
import { groupPairs } from '../src/pairs.js'
import { Game, warningTime } from '../src/game.js'
import { vec } from '../src/space.js'
import { campaign } from '../src/levels.js'

const points=Array.from({length:8},(_,i)=>vec(2*i,0,0))

test('pairs share a clock and a reachable gate without changing the authored cast',()=>{
  const slots=[
    {spot:0,j:0,kind:'pulse',at:0,down:0},
    {spot:1,j:1,kind:'saber',at:0,down:1,armored:true},
    {spot:2,j:2,kind:'maul',at:0,down:2},
    {spot:3,j:3,kind:'scatter',at:1,down:3,deflector:true},
    {spot:4,j:4,kind:'stream',at:4,down:2},
    {spot:5,j:5,kind:'pulse',at:4,down:3},
  ]
  const original=structuredClone(slots)
  const paired=groupPairs(slots,points)
  assert.deepEqual(slots,original)
  assert.deepEqual(paired.map(({at,down})=>[at,down]),[
    [0,0],[0,0],[1.25,2],[1.25,2],[4,3],[4,3],
  ])
  const cast=({at,down,...rest})=>rest
  assert.deepEqual(paired.map(cast),slots.map(cast))
})

test('a lone lead gets a different role at a free mark without duplicating special traits',()=>{
  const slots=[{j:6,spot:0,kind:'saber',at:3,down:2,deflector:true}]
  const spawns=[vec(),vec(.8,0,0),vec(0,3,0),vec(5,0,0)]
  const [a,b]=groupPairs(slots,spawns)
  assert.equal(a.at,0)
  assert.equal(b.at,0)
  assert.equal(b.down,0)
  assert.equal(b.spot,3)
  assert.equal(b.j,7)
  assert.equal(b.kind,'pulse')
  assert.ok(!b.deflector && !b.armored)
  assert.deepEqual(groupPairs([],points),[])
})

test('coincident entrances move apart, keeping a free mark for the final partner',()=>{
  const slots=[0,1,2].map(j=>({j,spot:j,kind:'stream',at:0}))
  const spawns=[vec(),vec(.8,0,0),...points.slice(2)]
  const paired=groupPairs(slots,spawns)
  assert.deepEqual(groupPairs(slots,spawns),paired)
  assert.equal(paired[0].spot,0)
  assert.equal(paired[2].spot,2)
  assert.equal(paired[3].kind,'saber')
  for(const [i,s] of paired.entries()) for(const t of paired.slice(0,i))
    assert.ok(spawns[s.spot].distanceTo(spawns[t.spot])>1.2)
})

test('every authored wave pairs in order with a separate reachable entrance for each extra',()=>{
  for(const levels of campaign) for(const level of levels) for(const wave of level.waves) {
    const spawns=level.spawns.map(([x,z,y=0])=>vec(x,y,z))
    const slots=wave.map(([spot,kind,at,armored=false,down=0],j)=>({spot,kind,at,armored,down,j}))
    const paired=groupPairs(slots,spawns)
    assert.equal(paired.length,2*Math.ceil(slots.length/2))
    assert.deepEqual(paired.slice(0,slots.length).map(s=>s.spot),slots.map(s=>s.spot))
    for(let i=0;i<paired.length;i+=2) {
      const a=paired[i],b=paired[i+1]
      assert.ok(i===0 ? a.at===0 : a.at>paired[i-2].at)
      assert.equal(a.at,b.at)
      assert.equal(a.down,b.down)
      assert.ok(a.down<=i)
      assert.ok(spawns[a.spot].distanceTo(spawns[b.spot])>1.2)
    }
    if(slots.length%2) {
      const extra=spawns[paired.at(-1).spot]
      assert.ok(slots.every(s=>spawns[s.spot].distanceTo(extra)>1.2))
    }
  }
})

test('camping one warning restarts both countdowns before either partner arrives',()=>{
  const map={
    boxes:[],items:[],bounds:[14,14],start:[0,9],
    spawns:[[0,0],[4,0],[8,0],[-7,0]],
    waves:[[[0,'pulse',0],[1,'saber',2,false,1]]],
  }
  const g=new Game(map,1,1,false,undefined,false,undefined,['pairs'])
  assert.equal(g.warnings.length,2)
  const old=g.warnings.slice()
  g.pos.copy(old[0].pos)
  g.reinforce(warningTime)
  assert.equal(g.remaining,0)
  assert.ok(old.every(w=>w.cancelled))
  assert.equal(g.warnings.length,2)
  assert.ok(g.warnings.every(w=>w.left===warningTime && w.pos.distanceTo(g.pos)>3.3))
  g.reinforce(warningTime-.01)
  assert.equal(g.remaining,0)
  g.reinforce(.01)
  assert.equal(g.remaining,2)
  assert.equal(g.pending.length,0)
  assert.equal(g.warnings.length,0)
})
