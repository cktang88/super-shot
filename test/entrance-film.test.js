import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three/webgpu'
import { EntranceFilm } from '../src/entrance-film.js'
import { Game, warningTime } from '../src/game.js'
import { maps } from '../src/levels.js'
import { up } from '../src/space.js'

function pair(index) {
  const map=maps[index],slots=map.entries.map(e=>[map.spawns.indexOf(e.to),'pulse',0])
  const game=new Game({...map,waves:[slots]},index,1,false)
  game.reinforce(1)
  assert.equal(game.entryCues.length,2)
  return game
}

test('the camera visits both physical entrances in sequence while warnings and live actors stay frozen',()=>{
  const g=pair(0),film=new EntranceFilm(),sounds=[]
  const before=g.entryCues.map(c=>c.actor.pos.clone())
  const emit=name=>sounds.push(name)
  film.scan(g,emit)
  const seen=new Set()
  for(let i=0;i<300 && film.playing;i++) {
    const current=film.current
    seen.add(current.entry.key)
    const preview=film.display(current)
    assert.notEqual(preview.actor,current.actor)
    assert.equal(preview.actor.inkAge,warningTime)
    film.step(g,1/60,emit)
  }
  assert.deepEqual([...seen],['heli','stairwell'])
  assert.equal(film.playing,false)
  assert.ok(sounds.includes('rotor'))
  assert.equal(sounds.filter(name=>name==='entry').length,2)
  assert.deepEqual(g.entryCues.map(c=>c.actor.pos),before)
  assert.deepEqual(g.warnings.map(w=>w.left),[4,4])

  // Normal HUD gets the real warning tint again. No repeat cut or
  // backwards motion as the preview and live gait meet on the last step.
  const last=g.entryCues.map(c=>film.display(c).actor.pos.clone())
  for(let i=1;i<=240;i++) {
    g.reinforce(1/60)
    film.scan(g,emit)
    assert.ok(!film.playing)
    for(const [j,c] of g.entryCues.entries()) {
      const a=film.display(c).actor
      assert.ok(a.pos.distanceTo(last[j])<.08)
      if(i<240) assert.equal(a.inkAge,c.age)
      last[j].copy(a.pos)
    }
  }
  assert.equal(g.enemies.length,2)
  assert.equal(film.copies.size,0)
})

test('skip drops the entire batch without advancing a queued arrival or replaying it',()=>{
  const g=pair(5),film=new EntranceFilm()
  const second=g.entryCues[1]
  film.scan(g)
  film.step(g,.36)
  film.skip()
  film.scan(g)
  assert.equal(film.playing,false)
  assert.equal(film.display(second),second)
  assert.equal(second.age,1)
  // A later cue with its own ID still gets an introduction.
  const other=pair(1)
  film.scan(other)
  assert.equal(film.current.entry.key,'stationLift')
})

test('cancelled cues and ordinary materializations never take over the camera',()=>{
  const g=pair(1)
  g.entryCues.forEach(c=>c.cancelled=true)
  const film=new EntranceFilm()
  film.scan(g)
  assert.equal(film.playing,false)
  const opening=new Game(maps[0],0,1,false)
  opening.reinforce(1.2)
  film.scan(opening)
  assert.ok(opening.warnings.length>0 && !film.playing)
})

for(const aspect of [16/9,9/16]) test('all 18 entrance shots show the approaching suit inside the bars at '+aspect.toFixed(2),()=>{
  for(const i of maps.keys()) {
    const g=pair(i),film=new EntranceFilm()
    const camera=new PerspectiveCamera(60,aspect,.045,180)
    const checked=new Set()
    film.scan(g)
    for(let j=0;film.playing && j<240;j++) {
      film.step(g,1/45)
      if(!film.playing || film.enter<1 || film.leave>0 || film.fade>.02) continue
      film.camera(g,camera)
      const {actor,entry,age}=film.display(film.current)
      if(age<(entry.walkStart ?? 2.32)) continue
      checked.add(entry.key)
      for(const h of [0,1.8]) {
        const p=up(actor.pos,h).project(camera)
        assert.ok(Math.abs(p.x)<.9 && Math.abs(p.y)<.85 && p.z<1,entry.key+' '+age+' at '+p.toArray())
      }
      assert.ok(g.space.clear(camera.position,up(actor.pos,1.15)),entry.key)
    }
    assert.equal(checked.size,2)
  }
})
