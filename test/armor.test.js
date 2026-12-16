import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.js'
import { vec } from '../src/space.js'
import { suitContact, suitPose } from '../src/armor.js'

function scene(kind='pulse',yaw=0) {
  const events=[]
  const g=new Game({bounds:[10,10],start:[0,6],items:[],boxes:[],
    spawns:[[0,0]],waves:[[[0,kind,0,true]]]},1,1,false,(name,data)=>events.push({name,data}))
  g.reinforce(5)
  const e=g.enemies[0]
  e.gait.yaw=yaw
  return {g,e,events}
}
function cross(g,x,y,kind='pulse',step=1/144) {
  const b=g.bolt(vec(x,y,1.1),vec(0,0,-1),kind)
  for(let i=0;i<300 && !b.remove && b.pos.z>-.8;i++) g.stepBolt(b,step)
  return b
}

test('the coat stops repeated contacts, without a guard or a damage reaction',()=>{
  const {g,e,events}=scene()
  e.charge=.43
  for(const kind of ['pulse','lance','stream','scatter']) {
    g.real+=1
    const b=cross(g,0,.99,kind)
    assert.ok(b.remove)
    assert.ok(e.armored && !e.dead)
    assert.equal(e.guard,0)
    assert.equal(e.charge,.43)
    assert.equal(e.stun,0)
    assert.equal(e.kind,'pulse')
    assert.equal(e.life,1)
  }
  const flecks=events.filter(x=>x.name==='armor')
  assert.equal(flecks.length,4)
  assert.ok(flecks.every(({data})=>data.pos.y===.99 && data.pos.z>0))
  assert.equal(g.score,0)
  assert.ok(events.every(x=>!['hit','kill','deflect'].includes(x.name)))
})

test('a single exposed hit resolves every black suit, including the heavy silhouette',()=>{
  for(const kind of ['pulse','maul','saber','lance']) for(const zone of ['head','shirt']){
    for(const step of [1/144,.07]) {
      const {g,e,events}=scene(kind)
      const {head,torso}=suitPose(g,e)
      const p=zone==='head'?head.position:vec(0,.43,.15).applyQuaternion(torso.quaternion).add(torso.position)
      cross(g,p.x,p.y,'pulse',step)
      assert.ok(e.dead && e.armored,kind+' '+zone)
      assert.equal(events.at(-1).data.style,zone==='head'?'Headshot':'Precision')
      assert.equal(g.kills,1)
    }
  }
})

test('the front panel rotates with its wearer and is protected from behind and the side',()=>{
  for(const yaw of [Math.PI,Math.PI/2,-Math.PI/2]) {
    const {g,e}=scene('pulse',yaw)
    const b=cross(g,0,1.34)
    assert.ok(b.remove && !e.dead)
    const p=suitPose(g,e).head.position.clone().applyAxisAngle(vec(0,1,0),yaw)
    cross(g,p.x,p.y)
    assert.ok(e.dead)
  }
})

test('near misses pass through the air beside the head and over a fallen suit',()=>{
  const {g,e}=scene()
  assert.ok(!cross(g,.28,1.74).remove)
  g.stagger(e,g.dir,'kick',e.pos)
  g.stagger(e,g.dir,'punch',e.pos)
  assert.ok(e.knockdown)
  e.knockdown.time=.79
  g.time+=.79
  assert.ok(!cross(g,0,1.35).remove)
  const head=suitPose(g,e).head.position.clone().applyAxisAngle(vec(0,1,0),e.gait.yaw)
  const trace=suitContact(g,e,head.clone().add(vec(0,.4,0)),vec(0,-.5,0))
  assert.equal(trace.zone,'head')
})

test('one blocked pellet does not cancel a later exposed contact in the same volley',()=>{
  const {g,e,events}=scene()
  g.volley(vec(-.05,1.10,2.04),vec(0,0,-1),'scatter')
  for(const b of g.bolts) g.stepBolt(b,.32)
  assert.equal(events.filter(event=>event.name==='armor').length,1)
  assert.equal(g.kills,1)
  assert.ok(e.armored)
})

test('a moving shirt cannot cross a projectile between substeps unnoticed',()=>{
  const {g,e}=scene()
  const pose=suitPose(g,e)
  const front=vec(0,.432,.157).applyQuaternion(pose.torso.quaternion).add(pose.torso.position)
  const start=front.clone().add(vec(0,0,.003))
  g.time+=.005
  e.pos.z+=.011
  const contact=suitContact(g,e,start,vec(0,0,-.0375),.005)
  assert.equal(contact?.zone,'shirt')
  assert.ok(contact.pos.distanceTo(start)<.004)
})
