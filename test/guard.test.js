import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, gear, guardCooldown, boltSpeed } from '../src/game.js'
import {prepareGuard} from '../src/view.js'
import { vec, up } from '../src/space.js'
import { campaign } from '../src/levels.js'
import { skipOpening } from '../tools/fixture.js'

const idle={x:0,z:0}
const dt=1/144
const direction=vec(0,0,-1)
function scene(deflector=true) {
  const events=[]
  const game=skipOpening(new Game({
    bounds:[9,9],start:[0,5],boxes:[],spawns:[[0,0]],items:[],waves:Array(3).fill([[0,'pulse',0]]),
  },1,1,false,(name,data)=>events.push({name,data})))
  const [e]=game.enemies
  e.deflector=deflector
  e.wait=10
  const toss=kind=>{
    const d=game.drop({kind,ammo:1},up(e.pos,1.2).add(vec(0,0,.56)),vec(0,0,-6),true)
    game.stepDrop(d,dt,dt)
    return d
  }
  const shoot=(kind='pulse',y=1.25)=>{
    const b=game.bolt(up(e.pos,y).add(vec(0,0,.45)),direction,kind)
    game.stepBolt(b,dt)
    return b
  }
  return {game,e,events,toss,shoot}
}

test('blunt throws and unarmed hits before landing cannot finish a disarmed target',()=>{
  const {game,e,toss,events}=scene(false)
  for (let n=0;n<3;n++) {
    for(const kind of Object.keys(gear)) if(!['saber','disc','fists'].includes(kind)) {
      toss(kind)
      assert.equal(e.life,1,kind)
      assert.ok(e.reel && !e.dead && e.kind==='fists')
    }
    e.pos.z=3.5
    for(const kind of ['kick','punch']) {
      game.strikeImpact(kind)
      assert.equal(e.life,1)
      assert.ok(e.knockdown && !e.dead)
    }
    for(let frame=0;frame<190;frame++) game.stepEnemy(e,1/60,1/60)
    assert.ok(!e.knockdown && !e.dead)
  }
  assert.equal(game.kills,0)
  assert.equal(game.score,50)
  assert.equal(events.filter(event=>event.name==='disarm').length,1)
})

test('guard redirects harmless trails and recovers in world time',()=>{
  const {game,e,shoot,events}=scene()
  e.charge=.8
  const first=shoot('lance')
  assert.equal(first.speed,boltSpeed)
  assert.ok(first.deflected && !first.hostile && !e.dead)
  assert.equal(e.charge,0)
  const extra={...e,id:999,pos:first.pos.clone().addScaledVector(first.dir,.72)}
  extra.pos.y=0
  game.enemies.push(extra)
  for(let i=0;i<60 && !first.remove;i++) game.stepBolt(first,dt)
  assert.ok(first.remove && !extra.dead)
  const flash=events.find(event=>event.name==='deflect').data.pos
  assert.deepEqual(e.guardContact,flash.clone().sub(e.pos))
  assert.ok(first.pos.distanceTo(flash)>.1)
  game.enemies.pop()
  game.update(1,idle)
  assert.ok(Math.abs(e.guard+game.time-guardCooldown)<1e-7)
  game.stepEnemy(e,e.guard+.001,0)
  assert.equal(e.guard,0)
  assert.equal(e.guardContact,null)
  assert.ok(shoot().deflected)
  assert.ok(shoot('stream').deflected && !e.dead)
  assert.equal(events.filter(event=>event.name==='deflect').length,3)
})

test('a burst stays blocked for one world second without refreshing the guard',()=>{
  const {game,e,shoot}=scene()
  e.wait=0
  assert.ok(shoot('stream').deflected)
  for(let i=0;i<9;i++) {
    game.stepEnemy(e,.11,.11)
    assert.ok(shoot('stream').deflected && !e.dead)
    assert.equal(e.charge,0)
  }
  game.stepEnemy(e,.02,.02)
  assert.ok(Math.abs(e.guard-(guardCooldown-1.01))<1e-7)
  assert.ok(!shoot('stream').deflected && e.dead)
})

test('nearby impacts cannot drag the defended patch away from the first contact',()=>{
  const {e,shoot}=scene()
  assert.ok(shoot('stream',1.25).deflected)
  assert.ok(shoot('stream',1.39).deflected)
  assert.ok(!shoot('stream',1.53).deflected && e.dead)
})

test('a tight volley is blocked together, but a wider spread can hit outside the cuff',()=>{
  for(const range of [1.2,2.8]) {
    const {game,e}=scene()
    game.volley(vec(0,1.3,range),direction,'scatter')
    for(let i=0;i<60;i++) for(const b of game.bolts) if(!b.remove) game.stepBolt(b,dt)
    assert.ok(game.bolts[0].deflected)
    assert.equal(game.bolts.every(b=>b.deflected),range===1.2)
    assert.equal(!!e.dead,range===2.8)
  }
})

test('stagger breaks an active brace without refunding the guard',()=>{
  const {game,e,shoot}=scene()
  e.pos.z=3.4
  assert.ok(shoot().deflected)
  game.strikeImpact('kick')
  assert.ok(e.stun && e.guard && !e.guardContact && !e.guardBrace)
  assert.ok(!shoot().deflected && e.dead)
})

test('throws spend the same guard, with recoverable items, a returning disc and no spurious disarm',()=>{
  for(const kind of Object.keys(gear).filter(k=>k!=='fists')){
    const {game,e,toss,shoot}=scene()
    const d=toss(kind)
    assert.equal(e.guard,guardCooldown,kind)
    assert.deepEqual(e.guardContact,d.pos.clone().sub(e.pos))
    assert.ok(!e.dead && !e.stun && e.kind==='pulse' && !d.remove,kind)
    if(kind==='disc') assert.ok(d.returning)
    else assert.ok(!d.thrown && d.vel.z>0)
    shoot()
    assert.equal(game.kills,1)
  }
  for(const kind of ['saber','disc']){
    const {game,shoot,toss}=scene()
    shoot()
    toss(kind)
    assert.equal(game.kills,1)
  }
})

test('melee bypasses a fresh guard and a reeling suit cannot deflect',()=>{
  for(const kind of ['kick','punch','saber','maul']){
    const {game,e,shoot}=scene()
    e.pos.z=3.4
    if(kind==='kick') game.kick()
    else {
      game.item={kind:kind==='punch' ? 'fists' : kind, ammo:Infinity}
      game.attack()
    }
    game.update(.2,idle)
    assert.equal(e.guard,0)
    if(kind==='kick'||kind==='punch') {
      assert.ok(e.reel && !e.dead && e.kind==='fists')
      shoot()
    }
    assert.ok(e.dead)
  }
})

test('every stage scales blue suit numbers across difficulty, preserving armor and announced slots',()=>{
  for(const stages of campaign) for(const map of stages) {
    const counts=[0,1,2].map(difficulty=>{
      const game=new Game({...map,boxes:[],items:[],props:[],stairs:[],patrols:null},1,difficulty,false)
      let n=0
      for(let i=0;i<3;i++) {
        if(i)game.spawnWave()
        for(const slot of game.pending) {
          if(slot.deflector) n++
          assert.ok(!slot.deflector || !slot.armored)
          if(slot.warning) assert.equal(slot.warning.deflector,!!slot.deflector)
        }
        const announced=new Set(game.warnings.filter(w=>w.deflector).map(w=>w.id))
        skipOpening(game)
        assert.deepEqual(new Set(game.enemies.filter(e=>e.deflector).map(e=>e.id)),announced)
        game.enemies=[]
      }
      return n
    })
    assert.ok(counts[0]===0 && counts[1]>0 && counts[2]>counts[1],counts.join(','))
  }
})

test('the sleeve rises in anticipation without spending a deflection on misses or hidden shots',()=>{
  const {game,e}=scene()
  const b=game.bolt(vec(0,1.31,2.4),direction,'pulse')
  assert.equal(prepareGuard(e,game),0)
  b.pos.z=1.65
  assert.ok(prepareGuard(e,game)>.12 && prepareGuard(e,game)<.5)
  b.pos.z=1
  assert.ok(prepareGuard(e,game)>.4 && prepareGuard(e,game)<.9)
  b.pos.z=.5
  assert.equal(prepareGuard(e,game),1)
  b.pos.x=1
  assert.equal(prepareGuard(e,game),0)
  b.remove=true
  game.drop({kind:'disc',ammo:1},vec(0,1.15,.65),vec(0,0,-6),true)
  assert.equal(prepareGuard(e,game),1)
  game.space.boxes.push([0,.3,4,.12,3])
  game.space.solids.push(game.space.boxes.at(-1))
  assert.equal(prepareGuard(e,game),0)
  assert.equal(e.guard,0)
})

test('Rookie trims scripted and shuffled entrances without stranding a kill gate',()=>{
  for(const stages of campaign) for(const map of stages) for(const shuffle of [false,true]) {
    const game=new Game({...map,boxes:[],items:[],props:[],stairs:[],patrols:null},1,0,true,undefined,shuffle,()=>.32)
    for(let i=0;i<6;i++) {
      if(i) game.spawnWave()
      const size=i<3 ? map.waves[i].length : 5+i
      assert.equal(game.pending.length,Math.round(size*.6))
      assert.equal(game.pending[0].at,0)
      for (const [n,slot] of game.pending.entries()) {
        assert.ok(slot.down<=n && !slot.deflector)
        if(!shuffle && i<3) assert.equal(slot.at,map.waves[i][slot.j][2])
      }
    }
  }
})
