import test from 'node:test'
import assert from 'node:assert/strict'
import {Take} from '../src/replay.js'
import {itinerary,nextStop,tutorial} from '../src/itinerary.js'
import {campaign} from '../src/levels.js'

test('the tour visits every location once per level, starting after rehearsal',()=>{
  let stop=nextStop(tutorial,0,3)
  assert.equal(new Set(itinerary).size,campaign.length)
  for(let stage=0;stage<3;stage++) for(const level of itinerary){
    assert.deepEqual(stop,{level,stage})
    assert.ok(campaign[level][stage])
    stop=nextStop(level,stage,3)
  }
  assert.equal(stop,null)
})

test('rehearsal offers unlimited attempts, one stationary target and a direct exit',()=>{
  const g=new Take(tutorial,2,false,false).create()
  const idle={x:0,z:0}
  g.update(6,idle)
  assert.equal(g.remaining,1)
  const start=g.enemies[0].pos.clone()
  g.update(12,idle)
  assert.deepEqual(g.enemies[0].pos,start)
  assert.equal(g.bolts.length,0)
  g.toss()
  assert.equal(g.item.ammo,Infinity)
  g.attack()
  g.update(15,idle)
  assert.equal(g.finished,'won')
  assert.equal(g.wave,1)
})
