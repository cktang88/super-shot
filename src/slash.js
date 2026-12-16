import * as T from 'three/webgpu'

// The blade may already be following through when the player reads the
// spark. Bridge the two projections with a tapered, two-tone brush stroke.
export class Slash {
  constructor(lens) {
    this.point=new T.Vector3()
    this.edge=new T.Vector3()
    const g=new T.BufferGeometry(), indices=[], colors=[]
    for(let strip=0;strip<2;strip++) {
      for(let i=0;i<=16;i++) {
        const n=strip*34+i*2
        if(i) indices.push(n-2,n-1,n,n,n-1,n+1)
        for(let k=0;k<2;k++) colors.push(...(strip ? [1.9,1.6,1.24] : [.023,.012,.009]))
      }
    }
    this.p=new T.Float32BufferAttribute(new Float32Array(colors.length),3)
    g.setAttribute('position',this.p)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(indices)
    this.mesh=new T.Mesh(g,new T.MeshBasicNodeMaterial({
      vertexColors:true,transparent:true,depthWrite:false,depthTest:false,
      side:T.DoubleSide,forceSinglePass:true,
    }))
    this.mesh.frustumCulled=this.mesh.visible=false
    this.mesh.renderOrder=4
    lens.add(this.mesh)
    this.left=0
  }
  strike(pos) {
    this.point.copy(pos)
    this.left=.105
  }
  update(dt,camera,item) {
    const m=this.mesh
    m.visible=false
    if(this.left<=0 || item.name!=='saber') { this.left=0;return }
    const fade=this.left/.105
    this.left-=dt
    const a=camera.worldToLocal(this.edge.copy(this.point))
    if(a.z>-.045) return
    const x=-a.x/a.z, y=-a.y/a.z
    const b=item.localToWorld(this.edge.set(0,.023,-.43))
    if(b.z>-.04) return
    const dx=-b.x/b.z-x, dy=-b.y/b.z-y, length=Math.hypot(dx,dy)
    if(length<.07 || length>1.7) return
    m.visible=true
    m.material.opacity=fade
    for(let i=0;i<=16;i++) {
      const t=i/16, bulge=4*t*(1-t)
      for(let j=0;j<4;j++) {
        const w=(j<2 ? .012 : .006)*bulge*fade*(j%2 ? 1 : -1)
        const bow=bulge*.146+w/length
        this.p.setXYZ(i*2+(j%2)+(j>1?34:0),x+dx*t-dy*bow,y+dy*t+dx*bow,-1)
      }
    }
    this.p.needsUpdate=true
  }
}
