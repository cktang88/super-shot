import test from 'node:test'
import assert from 'node:assert/strict'
import {createSentinel} from '../src/sentinels.js'
import {seamDepth, shirtFront} from '../src/suiting.js'
import {vermilion} from '../src/boss-clothes.js'

const roles=['ranger','runner','warden']

test('the simulation-only rig tracks the rendered joints and moving shirt without a mesh',()=>{
  for(const kind of roles){
    const actor=createSentinel(kind)
    const simulation=createSentinel(kind,true)
    simulation.root.traverse(obj=>assert.ok(!obj.isMesh))
    let min=1,max=0
    for(let i=0;i<90;i++) {
      const pose={id:12,armored:true,time:i/60,phase:i*.17,speed:i<25?0:1,
        strafe:.4,charge:i<60?i/60:0,stun:i<60?0:(90-i)/30}
      actor.animate(pose)
      simulation.animate(pose)
      assert.equal(actor.landmarks.opening,simulation.landmarks.opening)
      min=Math.min(min,simulation.landmarks.opening)
      max=Math.max(max,simulation.landmarks.opening)
      for(const [key,part] of Object.entries(actor.landmarks)) {
        if(key==='opening') continue
        const other=simulation.landmarks[key]
        if(Array.isArray(part)) part.forEach((j,k)=>assert.ok(j.matrix.equals(other[k].matrix)))
        else assert.ok(part.matrix.equals(other.matrix))
      }
    }
    assert.ok(max-min>.55)
  }
})

test('the folded chest panel matches every contact triangle through a stride',()=>{
  const near=(a,b)=>Math.abs(a-b)<1e-6
  for(const kind of roles){
    const actor=createSentinel(kind)
    const mesh=actor.root.children[0], base=mesh.geometry
    actor.animate({armored:true})
    assert.notEqual(mesh.geometry,base)
    const {position,costume}=mesh.geometry.attributes
    const triangles=[]
    for(let i=0;i<costume.count;i+=3) {
      if(costume.getX(i)!==1 || costume.getW(i)!==4) continue
      if([i,i+1,i+2].some(j=>costume.getY(j)>=13)) triangles.push(i)
    }
    for(const opening of [0,.3,.7,1]) {
      const front=shirtFront(kind,opening)
      assert.equal(triangles.length,(front.length-1)*4)
      const point=i=>{
        const x=position.getX(i)
        const travel=Math.max(0,costume.getY(i)-13)*opening
        return [x+Math.sign(x)*travel,position.getY(i),position.getZ(i)-travel*seamDepth]
      }
      let index=0
      for(const side of [-1,1]) {
        let lastLeft,lastRight
        for(const [y,half,z,edge] of front) {
          const center=[0,y,z],outer=[side*half,y,edge]
          const [left,right]=side<0 ? [outer,center] : [center,outer]
          if(lastLeft) {
            for(const expected of [[lastLeft,lastRight,left],[left,lastRight,right]]) {
              const first=triangles[index++]
              const actual=[point(first),point(first+1),point(first+2)].flat()
              assert.ok(expected.flat().every((n,i)=>near(n,actual[i])),kind+' seam at '+y)
            }
          }
          lastLeft=left
          lastRight=right
        }
      }
    }
    actor.animate({deflector:true})
    assert.equal(mesh.geometry,base)
    assert.equal(actor.landmarks.opening,0)
  }
})

test('scarlet lining follows the armored coat on both sides without recoloring the shirt or ordinary suits',()=>{
  for(const kind of roles) {
    const actor=createSentinel(kind)
    const mesh=actor.root.children[0]
    function lining(pose) {
      actor.animate(pose)
      const {position,costume,baseInk}=mesh.geometry.attributes
      const sides=new Set()
      for(let i=0;i<costume.count;i++) {
        if(costume.getX(i)!==1 || costume.getW(i)!==vermilion) continue
        assert.ok(costume.getY(i)<13,'the moving shirt seam retains its linen ink')
        assert.ok(baseInk.getX(i)>.8 && baseInk.getY(i)<.2)
        if(costume.getY(i)===1) {
          const vent=position.getZ(i)>0 ? 'front' : 'back'
          sides.add(vent+Math.sign(position.getX(i)))
        }
      }
      return sides
    }
    assert.deepEqual(lining({armored:true}),new Set(['front-1','front1','back-1','back1']))
    assert.equal(lining({deflector:true}).size,0)
    assert.equal(lining({}).size,0)
  }
})
