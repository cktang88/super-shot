import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three/webgpu'
import { Game } from '../src/game.js'
import { kickContact, kickDuration, punchContact, throwTime } from '../src/motion.js'
import { ReplayActor } from '../src/replay-actor.js'

function setup() {
  const scene=new Scene(), actor=new ReplayActor(scene)
  let game
  game=new Game({bounds:[12,12],boxes:[],items:[],start:[0,0],spawns:[[0,-4]],waves:[[[0,'saber',0]]]},
    0,1,false,(name,data)=>actor.event(name,data,game))
  const step=(dt,input={x:0,z:0})=>{
    game.update(dt,input)
    actor.update(game,dt,input)
  }
  actor.update(game,0)
  return {game,actor,scene,step,...actor.rig.landmarks}
}

test('replay follows recorded displacement and heading with a single hideable root',()=>{
  const {game,actor,scene,step}=setup()
  actor.root.visible=true
  game.yaw=.8
  for(let i=0;i<8;i++) step(.016,{x:1,z:0})
  assert.deepEqual(actor.root.position,game.pos)
  assert.ok(Math.abs(Math.sin(actor.root.rotation.y-game.yaw))<1e-6)
  assert.ok(actor.gait.speed>.5)
  actor.root.visible=false
  game.attack()
  step(.026)
  assert.equal(actor.root.visible,false)
  assert.equal(actor.flash.visible,true)
  assert.equal(actor.item.name,game.item.kind)
  assert.deepEqual(scene.children,[actor.root])
  step(.09)
  assert.equal(actor.flash.visible,false)
  actor.dispose()
  assert.equal(scene.children.length,0)
})

test('the boot and free hand extend on the recorded impact beats, then return',()=>{
  const {game,step,boots,hands}=setup()
  game.kick()
  step(kickContact/2)
  const chamber=boots[0].position.z
  step(kickContact/2)
  assert.equal(game.kicking,0)
  assert.ok(boots[0].position.z>chamber+.53)
  assert.ok(boots[0].position.y>.92 && boots[1].position.y<.13)
  for (let i=0;i<10;i++) step((kickDuration-kickContact)/10)
  assert.ok(boots[0].position.y<.13)
  game.attack(true)
  step(punchContact)
  assert.equal(game.punching,0)
  assert.ok(hands[1].position.z>hands[0].position.z+.37)
  for(let i=0;i<5;i++) step(.09)
  assert.ok(hands[0].position.distanceTo(hands[1].position)<.1)
})

test('a gold prop stays in the hand during windup and leaves it exactly once on release',()=>{
  const {game,actor,step,hands}=setup()
  game.item.gold=true
  const duration=throwTime(game.item.kind)
  game.toss()
  step(duration*.52)
  assert.equal(game.item.kind,'fists')
  assert.equal(actor.item.userData.gold,true)
  assert.equal(actor.item.visible,true)
  assert.ok(hands[0].position.y>1.55)
  game.update(duration*.48,{x:0,z:0})
  assert.equal(game.throwing,null)
  assert.equal(actor.item.visible,true)
  assert.ok(hands[0].position.z>.5)
  actor.update(game,duration*.48)
  assert.equal(actor.item.visible,false)
  assert.ok(hands[0].position.z>.5)
  game.item=game.equip('disc')
  game.emit('catch',{ground:false})
  step(.034)
  assert.equal(actor.item.name,'disc')
  assert.equal(actor.item.visible,true)
  assert.equal(actor.rig.socket.children.length,2)
})

test('a crouch lowers both grips with the head, and a jump lifts both feet off the deck',()=>{
  const {game,step,actor,hands,head,hip,boots}=setup()
  game.item=game.equip('scatter')
  game.slide=1
  actor.update(game,.05)
  for(const hand of hands) assert.ok(hand.position.y<head.position.y)
  game.slide=0
  game.jump()
  for(let i=0;i<18;i++) step(1/60)
  assert.ok(game.pos.y>1 && hip.position.y>.79)
  assert.equal(actor.shade.mesh.visible,false)
  assert.ok(boots.every(boot=>boot.position.y>.25))
  assert.ok(boots[1].position.z-boots[0].position.z>.6)
})

test('a dash carries the boots with the hips and blends back into a running stride',()=>{
  const {game,step,boots,hip}=setup()
  const forward={x:0,z:1}
  const previous=boots.map(boot=>boot.position.clone())
  for(let i=0;i<35;i++) {
    if(i===12) game.evade(forward)
    step(1/60,forward)
    assert.ok(hip.position.y>.44)
    boots.forEach((boot,k)=>{
      assert.ok(boot.position.distanceTo(previous[k])<.32)
      previous[k].copy(boot.position)
    })
  }
  assert.equal(game.dash,0)
})
