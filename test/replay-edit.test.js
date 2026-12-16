import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three/webgpu'
import { ReplayCamera } from '../src/replay-camera.js'
import { editRate, planHighlights } from '../src/replay-edit.js'
import { Take } from '../src/replay.js'
import { tutorial } from '../src/itinerary.js'
import { up } from '../src/space.js'

const frames=Array.from({length:300},(_,i)=>({at:i*.1,world:i*.08}))
const mark=(frame,combo=1,style='')=>({frame,combo,style})

test('the edit skips routine singles, ranks whole chains and spaces out three cuts',()=>{
  const cuts=planHighlights(frames,[
    mark(12),mark(30,1,'Disc'),mark(60),mark(69,2),mark(74,3),
    mark(120),mark(121,2),mark(152,1,'Blade'),mark(158),mark(163,2),mark(173,3),mark(175,4)
  ])
  assert.deepEqual(cuts.map(c=>c.label),['3× chain','2× chain','4× chain'])
  for(const cut of cuts) {
    assert.equal(editRate(cut,cut.start),1)
    assert.equal(editRate(cut,cut.end),1)
    assert.ok(editRate(cut,cut.hits.at(-1).at)<.3)
  }
  assert.equal(planHighlights(frames,[mark(5),mark(80)]).length,0)
  assert.equal(planHighlights(frames,[mark(5,1,'Finisher'),mark(9,1,'Blade')]).length,1)
})

function longTake() {
  const tape=new Take(tutorial)
  const game=tape.create()
  // Back against the practice room wall to force a short initial rail.
  for(let i=0;i<1000 && !game.finished;i++) {
    if(i===301) tape.apply(game,'attack')
    tape.record(game,1/60,{x:0,z:i<44 ? -1 : i>301 ? 1 : 0})
  }
  assert.equal(game.finished,'won')
  assert.ok(tape.marks[0].flight.distance>7)
  return tape
}

test('camera tracks a recorded hit from a tight start, pushes in and holds its target',()=>{
  const tape=longTake()
  for(const aspect of [16/9,9/16]) {
    const replay=tape.playback(),g=replay.game
    const rig=new ReplayCamera(false),cam=new PerspectiveCamera(60,aspect,.045,180)
    const lenses=[]
    let count=0,impact=false,done=false
    for(let i=0;i<600 && !done;i++) {
      const clip=replay.advance(1/60,()=>count++)
      done=clip.complete
      rig.update(g,cam,clip,1/60)
      if(!rig.lastChase) continue
      lenses.push(cam.fov)
      const shot=rig.lastChase
      if(g.kills) {
        const p=up(shot.point,.58).project(cam)
        assert.ok(Math.abs(p.y)<.9 && Math.abs(p.x)<.95 && p.z<1)
        assert.ok(cam.position.distanceTo(shot.point)>2)
        impact=true
      } else if(g.bolts.length) {
        const p=g.bolts[0].pos.clone().project(cam)
        assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && p.z<1)
      }
    }
    assert.ok(impact && done)
    assert.ok(lenses[0]-lenses.at(-1)>15)
    assert.equal(count,tape.frames.length)
    assert.equal(g.finished,'won')
    assert.equal(tape.marks.length,1)
  }
})

test('reduced motion omits the special cuts and preserves recorded results',()=>{
  const tape=longTake()
  const replay=tape.playback(undefined,true)
  assert.deepEqual(replay.cuts,[])
  while(!replay.advance(.05).complete) assert.equal(replay.rate,1)
  assert.equal(replay.game.kills,1)
  assert.equal(replay.game.finished,'won')
})

test('a shattered rooftop pane leaves the high planter rail between the lens and player',()=>{
  const game=new Take(0,1,false,false).create()
  game.pos.set(-.29,0,-6.93)
  game.yaw=.40
  for(const prop of game.scenery.objects) if(prop.kind==='glass') prop.intact=false
  const rig=new ReplayCamera(false),camera=new PerspectiveCamera(60,16/9,.045,180)
  rig.update(game,camera,{at:0},1/60)
  const eye=up(game.pos,1.45)
  const ray=camera.position.clone().sub(eye)
  const t=(-5.4-eye.z)/ray.z
  assert.ok(t<0 || t>1 || eye.y+ray.y*t>2.11)
  assert.ok(camera.position.distanceTo(eye)>1.6)
})
