import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three/webgpu'
import { createSentinel } from '../src/sentinels.js'
import { makeRelic } from '../src/relics.js'
import { enemyPose } from '../src/shot.js'
import { contactShadow, standIn, sunOffset } from '../src/contact.js'

test('the sun view frames the posed costume and the raised rifle along each location\'s light',()=>{
  const rig=createSentinel('ranger'), scene=new Scene()
  scene.add(rig.root)
  rig.socket.add(makeRelic('lance'))
  const e={pos:new Vector3(2.3,0,-1.4),death:0}
  rig.root.position.copy(e.pos)
  rig.root.rotation.y=.7
  rig.animate({kind:'lance',charge:1,aim:1,armed:true,melee:false,
    firingPose:enemyPose('lance',new Vector3(.4,1.3,6))})
  const shade=contactShadow(rig)
  const {geometry}=rig.body, {position,costume}=geometry.attributes
  const point=new Vector3()
  for(const index of [0,1,2,3,4,5,8]) {
    shade.update(e,{index,space:{floor:()=>0}})
    const inside=label=>{
      point.applyMatrix4(shade.view)
      assert.ok(Math.abs(point.x)<.97 && Math.abs(point.y)<.97,label+' on location '+index)
    }
    for(let i=0;i<position.count;i+=7) {
      point.fromBufferAttribute(position,i).applyMatrix4(rig.joints[costume.getX(i)].matrix)
        .applyMatrix4(rig.root.matrixWorld)
      inside('costume')
    }
    rig.socket.traverse(m=>{
      if(!m.isMesh) return
      const {array}=m.geometry.attributes.position
      for(let i=0;i<array.length;i+=9) {
        point.fromArray(array,i).applyMatrix4(m.matrixWorld)
        inside('rifle')
      }
    })
    // A point and the deck spot it shades share one texel.
    const [dx,dz]=sunOffset(index)
    const head=new Vector3(2.1,1.7,-1.2), print=head.clone().add(new Vector3(dx*1.7,-1.7,dz*1.7))
    head.applyMatrix4(shade.view)
    print.applyMatrix4(shade.view)
    assert.ok(Math.hypot(head.x-print.x,head.y-print.y)<1e-6,'location '+index)
  }
  shade.dispose()
})

test('the stand-in keeps every joint\'s outline with far fewer triangles',()=>{
  for(const kind of ['ranger','runner','warden','player']) {
    const geometry=createSentinel(kind).body.geometry
    const copy=standIn(geometry)
    assert.equal(standIn(geometry),copy)
    assert.ok(copy.index.count<geometry.attributes.position.count*.42,kind)
    const bounds=g=>{
      const list=[], {position,costume}=g.attributes, p=new Vector3()
      for(let i=0;i<position.count;i++) {
        list[costume.getX(i)]??=new Box3()
        list[costume.getX(i)].expandByPoint(p.fromBufferAttribute(position,i))
      }
      return list
    }
    const before=bounds(geometry), after=bounds(copy)
    before.forEach((box,j)=>{
      for(const side of ['min','max']) for(const axis of ['x','y','z']) {
        assert.ok(Math.abs(box[side][axis]-after[j][side][axis])<.04,kind+' joint '+j)
      }
    })
  }
})
