import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { maps, arenas } from '../src/levels.js'
import { Space, up, vec } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

test('an intact obstacle diverts a route but does not permanently shut the lane',()=>{
  const drum={box:[0,0,.64,.64,.92,0],intact:true}
  const space=new Space({bounds:[6,6],boxes:[]},[drum])
  const a=vec(-3,0,0), b=vec(3,0,0)
  const detour=space.route(a,b)
  assert.ok(Number.isFinite(detour.distance) && detour.distance>6)
  assert.ok(space.walkable(a,detour.next,.365))
  assert.ok(space.clear(a,b))
  drum.intact=false
  assert.equal(space.route(a,b).next,b)
})

test('a diagonal corner graze cannot slip between floor probes',()=>{
  const space=new Space({bounds:[5,5],boxes:[[0,0,2,2,3],[0,0,10,10,.1,3]]})
  const a=vec(-3,0,.28), b=vec(.28,0,-3)
  assert.equal(space.walkable(a,b,.365),false)
  const detour=space.route(a,b)
  assert.ok(Number.isFinite(detour.distance) && detour.distance>a.distanceTo(b))
})

test('a player pressed against the far side of cover still gets a valid approach',()=>{
  const space=new Space({bounds:[6,6],boxes:[[0,0,2,3,2]]})
  const a=vec(-4,0,0), b=vec(1.33,0,0)
  const turn=space.waypoint(a,b)
  assert.ok(space.walkable(a,turn,.365))
  assert.ok(Math.abs(turn.z)>1.5)
  assert.equal(b.x,1.33)
})

test('overlapping runners separate into different lanes without losing forward progress',()=>{
  const game=skipOpening(new Game({
    bounds:[12,12],start:[0,9],boxes:[],items:[],spawns:[[-1,0],[1,0]],
    waves:[[[0,'saber',0],[1,'saber',0]]],
  },0,1,false))
  const [a,b]=game.enemies
  a.pos.set(0,0,0)
  b.pos.copy(a.pos)
  for(let i=0;i<60;i++) for(const e of game.enemies) game.stepEnemy(e,1/60,1/60)
  assert.ok(Math.abs(a.pos.x-b.pos.x)>.8)
  assert.ok(a.pos.z>2.5 && b.pos.z>2.5)
})

// Replay the live steering and collision code. Hold combat until arrival
// so a missed corner cannot be hidden by an early attack or a player death.
for (const [index,map] of maps.entries()) {
  test(arenas[index]+' pursuit reaches the player from every entrance without reversing at corners',()=>{
    const game=skipOpening(new Game(map,index,1,false))
    const original=game.enemies[0], start=game.pos.clone()
    const points=map.spawns.map(([x,z,y=0])=>vec(x,y,z))
    const runs=points.map((from,i)=>[i,start])
    if (index===5) {
      // Two sharp bends behind the station, a narrow upper passage,
      // and the approach to a target below the bottom of the stairs.
      for (const [i,j] of [[18,17],[4,9],[5,21]]) runs.push([i,points[j]])
    }
    for (const [i,target] of runs) {
      const e={...original,pos:points[i].clone(),kind:'saber',type:'runner',wait:60}
      game.enemies=[e]
      game.pos.copy(target)
      for (const prop of game.scenery.objects) prop.intact=true
      const label='entrance '+i+' to '+target.toArray()
      const dt=1/30
      let last, reversals=0
      for (game.time=0;game.time<24;game.time+=dt) {
        const prev=e.pos.clone()
        game.stepEnemy(e,dt,dt)
        const step=e.pos.clone().sub(prev).setY(0).normalize()
        if (last && last.dot(step)<-.5) reversals++
        last=step
        if (e.pos.distanceTo(target)<1.7 && game.space.clear(up(e.pos,1),up(target,1))) break
      }
      assert.ok(game.time<24,label+' stuck at '+e.pos.toArray())
      assert.ok(reversals<=1,label+' reversed '+reversals+' times')
    }
  })
}

test('an overlapping or cornered ranged actor can make space and resume an attack',()=>{
  for (const boss of [undefined,'king','counter','breaker']) for (const gap of [0,.85]) {
    const game=skipOpening(new Game({
      bounds:[10,10],start:[0,5],boxes:[],spawns:[[0,0]],items:[],waves:[[[0,'pulse',0]]],
    },1,1,false))
    const [e]=game.enemies
    Object.assign(e,{boss,wait:0})
    e.pos.set(-9.635,0,-9.635)
    game.pos.copy(e.pos).add(vec(gap,0,gap))
    for(let i=0;i<60*7 && !game.bolts.length;i++) {
      game.time+=1/60
      game.stepEnemy(e,1/60,1/60)
      assert.ok(e.pos.x>=-9.635 && e.pos.z>=-9.635)
    }
    assert.ok(game.bolts.length>0,(boss ?? 'standard')+' stuck at '+e.pos.toArray()+' gap '+gap)
    assert.ok(e.pos.distanceTo(game.pos)>=1.85)
  }
})
