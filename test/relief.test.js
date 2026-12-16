import test from 'node:test'
import assert from 'node:assert/strict'
import { packRelief } from '../src/relief.js'

test('flat scans produce neutral gradients regardless of selected height channel',()=>{
  for(const channel of [0,2]) {
    const pixels=new Uint8ClampedArray([64,0,202,255,64,88,202,0])
    packRelief(pixels,2,1,channel)
    const expected=[128,128,channel===0?64:202,255]
    assert.deepEqual([...pixels],[...expected,...expected])
  }
})

test('relief slopes use unmodified neighbors, wrap at seams and follow texture V',()=>{
  const data=new Uint8ClampedArray(3*3*4)
  for(let y=0;y<3;y++) for(let x=0;x<3;x++) data[4*(3*y+x)]=32+x*20+y*40
  packRelief(data,3,3,0)
  assert.deepEqual([...data.slice(16,20)],[148,88,92,255])
  assert.deepEqual([...data.slice(0,4)],[118,148,32,255])
  assert.deepEqual([...data.slice(32,36)],[118,148,152,255])
})
