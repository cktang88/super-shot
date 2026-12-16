import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, LinearMipmapLinearFilter, RepeatWrapping } from 'three/webgpu'
import { bosses } from '../src/bosses.js'
import { createHands, makeRelic } from '../src/relics.js'
import { ForegroundLight } from '../src/exposure.js'
import { foilTile } from '../src/gilding.js'

test('the foil tile packs two normal components, height and roughness with mipmaps',()=>{
  const map=foilTile()
  assert.equal(foilTile(),map)
  assert.equal(map.wrapS,RepeatWrapping)
  assert.equal(map.wrapT,RepeatWrapping)
  assert.equal(map.generateMipmaps,true)
  assert.equal(map.minFilter,LinearMipmapLinearFilter)
  const {width,height,data}=map.image
  assert.equal(data.length,width*height*4)
  for(let channel=0;channel<4;channel++) {
    let min=255,max=0
    for(let i=channel;i<data.length;i+=4) {
      min=Math.min(min,data[i])
      max=Math.max(max,data[i])
    }
    assert.ok(max-min>80,'insufficient contrast on channel '+channel)
  }
})

test('all collectible models retain their relief across animation, pickup and display',()=>{
  const count=obj=>obj.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0)
  for(const [id,{cast}] of Object.entries(bosses)) {
    const kind=cast[0]
    const held=makeRelic(kind,false,true,id)
    const drop=makeRelic(kind,true,false,id)
    const carried=makeRelic(kind,false,false,id)
    const regular=makeRelic(kind,false,true)
    assert.ok(count(held)>count(regular),kind)
    assert.ok(new Box3().setFromObject(held).equals(new Box3().setFromObject(drop)))
    assert.equal(held.children.length,regular.children.length)
    for(const [i,m] of held.children.entries()) {
      assert.equal(m.geometry,drop.children[i].geometry)
      assert.equal(m.geometry,carried.children[i].geometry)
      assert.notEqual(m.geometry,regular.children[i].geometry)
      assert.equal(regular.children[i].geometry.hasAttribute('cavity'),false)
      const {cavity,position,uv}=m.geometry.attributes
      assert.equal(cavity.count,position.count)
      assert.equal(uv.count,position.count)
      assert.ok(cavity.array.every(v=>v>=0&&v<=1))
      assert.ok(uv.array.every(Number.isFinite))
    }
    assert.ok(held.children.some(m=>m.geometry.attributes.cavity.array.some(v=>v<.8)))
  }
})

test('foreground gold uses a private light receiver across item changes',()=>{
  const hands=createHands()
  const lighting=new ForegroundLight(hands)
  const world=makeRelic('pulse',false,false,true).children[0].material
  hands.equip('pulse',null,null,true)
  lighting.bind(hands.item)
  const receiver=hands.item.children[0].material
  assert.notEqual(receiver,world)
  assert.notEqual(receiver.colorNode,world.colorNode)
  hands.equip('pulse')
  lighting.bind(hands.item)
  assert.notEqual(receiver,hands.item.children[0].material)
  hands.equip('pulse',null,null,true)
  lighting.bind(hands.item)
  assert.equal(receiver,hands.item.children[0].material)
  assert.equal(makeRelic('pulse',false,false,true).children[0].material,world)
})
