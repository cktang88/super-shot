import test from 'node:test'
import assert from 'node:assert/strict'
import { maps, randomGenerator } from '../src/arena.js'
import { cityPlan } from '../src/streetscape.js'

for (const [index,map] of maps.entries()) {
  test(['Rooftop','High Line','The Works'][index]+' has clear streets and separated building footprints',()=>{
    const blocks=cityPlan(index,randomGenerator(1143+index))
    const [width,depth]=map.bounds
    for(const [k,[x,z,w,d,h]] of blocks.entries()) {
      assert.ok([x,z,w,d,h].every(Number.isFinite) && w>0 && d>0 && h>0)
      assert.ok(Math.abs(x)-w/2>width || Math.abs(z)-d/2>depth,'encroaches on play space')
      if(index===1) assert.ok(Math.abs(z+20.61)>d/2+3.45,'obstructs the moving train')
      // Allow space for the coping that projects beyond the wall faces.
      for(const [u,v,a,b] of blocks.slice(k+1)) {
        assert.ok(Math.abs(x-u)>(w+a)/2+.53 || Math.abs(z-v)>(d+b)/2+.53,
          'overlapping roof edges at '+[x,z]+' and '+[u,v])
      }
    }
  })
}
