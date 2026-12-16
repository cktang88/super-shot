import test from 'node:test'
import assert from 'node:assert/strict'
import { guardDisplay,guardHelp } from '../src/duel-hud.js'

test('the last shield still blocks until the final counter ends',()=>{
  const boss={marks:1,counter:0}
  assert.equal(guardDisplay(boss).state,'open')
  boss.marks=0
  for(const [seconds,clock] of [[3.75,'3.8s'],[1.5,'1.5s'],[.001,'0.1s']]) {
    boss.counter=seconds
    assert.deepEqual(guardDisplay(boss),{state:'blocking',action:'Blocking · Dodge',clock})
    assert.match(guardHelp(boss),/zero/)
  }
  boss.counter=0
  assert.deepEqual(guardDisplay(boss),{state:'broken',action:'Guard broken · Attack',clock:''})
  assert.match(guardHelp(boss),/rest of this fight/)
})

test('an imminent strike takes priority over an invitation to attack',()=>{
  for(const marks of [0,2]) {
    const boss={marks,counter:0}
    assert.doesNotMatch(guardDisplay(boss,true).action,/Hit now|Attack/)
    assert.match(guardDisplay(boss,false).action,/Hit now|Attack/)
  }
})
