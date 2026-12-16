import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { fallTime, knockdownTime } from '../src/knockdown.js'
import { vec, up } from '../src/space.js'
import { skipOpening } from '../tools/fixture.js'

function scene(boxes=[],props=[]) {
  const g=skipOpening(new Game({
    start:[0,5],bounds:[10,10],boxes,props,items:[],spawns:[[0,0]],
    waves:Array(3).fill([[0,'pulse',0]])
  },1,1,false))
  const [e]=g.enemies
  e.wait=10
  g.pos.z=1.2
  return {g,e}
}

for(const [kind,reach] of [['punch',1.75],['kick',1.95]]) {
  test(kind+' requires proximity, a clear path and a target inside the facing cone',()=>{
    for(const [deg,distance,hit] of [[0,.33,true],[29,1.2,true],[31,1.2,false],[-40,1,false],
      [180,.4,false],[0,reach-.01,true],[0,reach+.01,false]]) {
      const {g,e}=scene()
      g.pos.z=distance
      g.yaw=deg*Math.PI/180
      g.strikeImpact(kind)
      assert.equal(!!e.reel,hit,deg+'° at '+distance)
    }
    const {g,e}=scene([[0,.55,2,.1,2.3]])
    g.strikeImpact(kind)
    assert.equal(e.kind,'pulse')
    const steep=scene()
    steep.g.pitch=1.1
    steep.g.strikeImpact(kind)
    assert.equal(steep.e.kind,'pulse')
  })

  test(kind+' can topple a staggering opponent from either side, front or behind',()=>{
    for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
      const {g,e}=scene()
      e.gait.yaw=yaw
      g.stagger(e,vec(0,0,-1),'book',up(e.pos,1))
      assert.ok(e.reel && !e.knockdown)
      g.strikeImpact(kind)
      const state=e.knockdown
      assert.ok(state && !e.reel && !e.dead)
      assert.ok(Math.abs(state.back-Math.cos(yaw))<1e-6)
      assert.ok(Math.abs(state.lateral-Math.sin(yaw))<1e-6)
      g.yaw=Math.PI/2
      g.stepEnemy(e,.25,.25)
      assert.ok(e.pos.z<-.3 && Math.abs(e.pos.x)<1e-6)
      assert.equal(g.kills,0)
      assert.equal(g.score,50)
    }
  })
}

test('a wall or intact pane redirects a fall along the available floor',()=>{
  const wall=[0,-.77,4,.12,2]
  for(const {g,e} of [scene([wall]),scene([],[[...wall,'glass']])]) {
    g.strikeImpact('punch')
    g.strikeImpact('kick')
    assert.ok(Math.abs(e.knockdown.axis.x)>.9)
    for(let i=0;i<90;i++) g.stepEnemy(e,1/60,1/60)
    assert.ok(e.pos.z>-.3)
  }
})

test('a low silhouette replaces the standing hit volume at the start of the rise',()=>{
  const {g,e}=scene()
  g.strikeImpact('punch')
  g.strikeImpact('kick')
  for(let i=0;i<60;i++) g.stepEnemy(e,1/60,1/60)
  const shot=(h,z)=>{
    const b=g.bolt(up(e.pos,h).add(vec(0,0,z)),vec(0,0,-1),'pulse')
    g.stepBolt(b,1/120)
    return b
  }
  assert.ok(!shot(1.32,.1).remove && !e.dead)
  assert.ok(shot(.2,-.61).remove && e.dead)
  assert.equal(g.kills,1)
})

test('the rise starts on landing and later hits cannot prolong it',()=>{
  assert.equal(knockdownTime,fallTime+1.04)
  for(const hz of [30,60,144]) {
    const {g,e}=scene()
    g.strikeImpact('kick')
    g.strikeImpact('punch')
    const state=e.knockdown
    for(let i=1;i<knockdownTime*hz;i++) {
      g.stepEnemy(e,1/hz,1/hz)
      assert.ok(!e.seek && !e.pickup && !e.attack && e.kind==='fists')
      if(i/hz>fallTime && i/hz<fallTime+.45) {
        g.stagger(e,vec(1,0,0),'brick',e.pos)
      }
      assert.equal(e.knockdown,state)
      assert.ok(Math.abs(state.time-i/hz)<1e-6)
    }
    g.stepEnemy(e,1/hz,1/hz)
    assert.ok(!e.stun && !e.knockdown && !e.dead)
    assert.equal(g.kills,0)
    g.strikeImpact('kick')
    assert.ok(e.reel && !e.knockdown)
  }
})

test('a late turn or a step out of reach defeats the follow-up at contact',()=>{
  for(const action of ['turn','distance','expired']) {
    const {g,e}=scene()
    g.attack(true)
    g.update(.57,{x:0,z:0})
    assert.ok(e.reel)
    if(action==='expired') {
      while(e.reel) g.stepEnemy(e,1/120,1/120)
    }
    g.kick()
    g.update(.18,{x:0,z:0})
    if(action==='turn') g.look(Math.PI/3,0)
    if(action==='distance') g.pos.z+=.9
    g.update(.02,{x:0,z:0})
    assert.ok(!e.knockdown && !e.dead)
    assert.equal(e.reel?.force,action==='expired' ? 1.18 : .9)
  }
})

function onFloor(time=.69) {
  const {g,e}=scene()
  const events=[]
  g.emit=(name,data)=>events.push({name,data})
  g.strikeImpact('punch')
  g.strikeImpact('kick')
  e.life=2
  for(let i=0;i<100;i++) g.stepEnemy(e,time/100,time/100)
  // Stepping the actor alone bypasses the initial hit-stop and focus clocks.
  g.stop=g.focus=g.beat=0
  g.pos.z=e.pos.z+1.12
  g.pitch=-.91
  return {g,e,events}
}

for(const kind of ['punch','kick','saber','maul']) {
  test(kind+' finishes a downed opponent once, including a two-hit suit',()=>{
    const {g,e,events}=onFloor()
    if(kind==='kick') g.kick()
    else if(kind==='punch') g.attack(true)
    else {
      g.item={kind,ammo:Infinity}
      g.attack()
    }
    g.update(.25,{x:0,z:0})
    assert.ok(e.dead)
    assert.equal(g.kills,1)
    assert.equal(g.score,200)
    assert.ok(e.knockdown)
    const kills=events.filter(event=>event.name==='kill')
    assert.equal(kills.length,1)
    assert.equal(kills[0].data.style,'Finisher')
    assert.ok(kills[0].data.pos.y<.6)
  })
}

test('finishers check the landing phase, aim, reach and cover when the blow lands',()=>{
  for(const kind of ['punch','kick']) {
    for(const t of [.32,.5,.53,.8,1.23,1.28,1.6,1.77,1.79]) {
      const {g,e}=onFloor(t)
      if(t>1.5) g.pitch=-.38
      g.strikeImpact(kind)
      assert.equal(e.dead,t>=.52 && t<knockdownTime,kind+' time '+t)
    }
    for(const miss of ['back','away','level','distant','covered']) {
      const {g,e}=onFloor()
      if(miss==='back') g.yaw=Math.PI
      if(miss==='away') g.pitch=.4
      if(miss==='level') { g.pitch=0; g.pos.z=e.pos.z+1.9 }
      if(miss==='distant') g.pos.z+=2
      if(miss==='covered') g.space.solids.push([0,g.pos.z-.3,2,.08,2])
      g.strikeImpact(kind)
      assert.ok(!e.dead && e.life===2,kind+' '+miss)
    }
  }
})

test('finish at chest height near the end of recovery, never after standing',()=>{
  for(const kind of ['punch','kick','saber','maul']) for(const time of [1.72,1.79]) {
    const {g,e,events}=onFloor(time)
    g.pitch=0
    if(kind==='punch'||kind==='kick') g.strikeImpact(kind)
    else g.swingImpact(kind)
    const finished=events.some(event=>event.name==='kill' && event.data.style==='Finisher')
    assert.equal(finished,time<knockdownTime,kind+' time '+time)
  }
})

test('a kick started during recovery checks the last frame at contact',()=>{
  const a=onFloor(1.22), b=onFloor(1.776)
  for(const {g} of [a,b]) {
    g.pitch=-.5
    g.kick()
    g.update(.2,{x:0,z:0})
  }
  assert.ok(a.e.knockdown.time>1.26 && a.e.dead)
  assert.ok(!b.e.knockdown && !b.e.dead)
})

function meleeScene(hz) {
  const {g,e}=scene()
  g.pos.z=.86
  const step=()=>g.update(1/hz,{x:0,z:0})
  const strike=kind=>{
    while(g.meleeWait>0) step()
    if(kind==='kick') g.kick()
    else g.attack(true)
  }
  return {g,e,step,strike}
}

test('single and chained reactions ease out of hit-stop and through recovery',()=>{
  for(const hz of [30,60,144]) for(const kind of ['punch','kick']) for(const chain of [false,true]) {
    const {g,e,step,strike}=meleeScene(hz)
    if(chain) strike(kind)
    strike(kind)
    const clock=()=>chain ? e.knockdown.time : (1-e.stun)*e.reel.duration
    for(let i=0;i<hz && !(chain ? e.knockdown : e.reel);i++) step()
    const label=kind+' '+(chain ? 'fall' : 'reel')+' at '+hz
    const peak=!chain ? .59 : kind==='kick' ? .91 : 1.21
    const start=g.real, world=g.time
    let t=clock(), previous, landed
    for(let i=0;i<4*hz;i++) {
      step()
      if(!e.stun) break
      const next=clock(), rate=(next-t)*hz
      assert.ok(rate>0 && rate<=peak,label)
      if(previous!==undefined) {
        const acceleration=(rate-previous)*hz
        assert.ok(acceleration<(chain ? 17 : 9),label+' jumps out of hit-stop')
        if(g.real-start>.2) assert.ok(acceleration>-2,label+' brakes abruptly')
      }
      if(chain && next>=.52 && !landed) {
        landed=g.real-start
        assert.ok(g.time-world<.15,'the rest of the world stays slow')
      }
      previous=rate
      t=next
    }
    assert.ok(!e.stun && !e.dead,label)
    if(chain) {
      const [early,late]=kind==='kick' ? [.60,.71] : [.45,.53]
      assert.ok(landed>=early && landed<=late,label+' landed at '+landed)
    } else assert.ok(g.real-start>1.45 && g.real-start<2.1,label)
  }
})

test('the next legal melee contact can finish a fall even in deep slow motion',()=>{
  const moves=['punch','kick']
  for(const hz of [30,60,144]) for(const first of moves) for(const second of moves) for(const finish of moves) {
    const {g,e,step,strike}=meleeScene(hz)
    const events=[]
    g.emit=name=>events.push(name)
    const label=[first,second,finish,hz].join(' ')
    strike(first)
    // The kick can push the opponent past the shorter punch range.
    if(first==='kick' && second==='punch') {
      while(g.meleeWait>0) step()
      g.pos.z=e.pos.z+1.3
    }
    strike(second)
    assert.ok(e.stun>0 && e.reel,label)
    for(let i=0;i<hz && !e.knockdown;i++) step()
    assert.ok(e.knockdown,label)
    // Step in again and look down for the finishing hit.
    while(g.meleeWait>0) step()
    g.pos.z=e.pos.z+1.1
    g.pitch=-.87
    strike(finish)
    for(let i=0;i<Math.ceil(.22*hz);i++) step()
    assert.equal(e.dead,true,label)
    assert.equal(events.filter(n=>n==='kill').length,1)
  }
})
