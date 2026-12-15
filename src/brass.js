import { makeBrass } from './relics.js'
import { advanceDebris } from './fx.js'
import { vec, clamp } from './space.js'

// Brief foreground accents become world debris. Once airborne they stay
// behind when the camera turns, and share the scene's slow clock.
export class Brass {
  constructor(scene) {
    this.pool = Array.from({length:12},()=>{
      const mesh = makeBrass()
      scene.add(mesh)
      return {mesh,velocity:vec()}
    })
    this.clear()
  }

  clear() {
    this.next = 0
    for (const p of this.pool) {
      p.age = Infinity
      p.mesh.visible = false
    }
  }

  release(item,camera) {
    const i = this.next++
    const p = this.pool[i % this.pool.length]
    const point = p.mesh.position
    item.localToWorld(point.set(.039,.094,-.053))
    if (point.z>-.17) return
    point.applyMatrix4(camera.matrixWorld)
    p.age = 0
    p.bounces = 0
    p.spin = 23+5*Math.sin(i*2.3)
    p.size = item.name==='scatter' ? 1.26 : item.name==='stream' ? .83 : 1
    p.mesh.rotation.set(.75,i,.28)
    p.velocity.set(1.24+.14*Math.cos(i),1.61+.27*Math.sin(i*1.7),-.095)
      .applyQuaternion(camera.quaternion)
    p.mesh.visible = true
    p.mesh.scale.setScalar(p.size)
  }

  update(world,camera,space) {
    for (const p of this.pool) {
      if (p.age===Infinity) continue
      const {mesh,velocity} = p
      p.age += world
      if (p.age>=1.16) {
        p.age = Infinity
        mesh.visible = false
        continue
      }
      advanceDebris(mesh.position,velocity,world,.41,8.4)
      const floor = space.floor(mesh.position,.03)+.012
      if (mesh.position.y<floor && velocity.y<0) {
        mesh.position.y=floor
        velocity.multiplyScalar(.53)
        velocity.y *= p.bounces++<2 ? -.74 : 0
        p.spin *= .48
      }
      mesh.rotation.x += world*p.spin
      mesh.rotation.y += world*p.spin*.58
      mesh.rotation.z += world*p.spin*.37
      const fade = clamp((1.16-p.age)*6)
      const near = clamp((mesh.position.distanceTo(camera.position)-.13)*4)
      mesh.scale.setScalar(p.size*fade*near)
    }
  }
}
