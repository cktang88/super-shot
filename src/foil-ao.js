import { BufferAttribute } from 'three/webgpu'

// Local contact bake for the non-indexed gold surfaces, in metres. Seven
// cells reach 10 mm, with a resolution cap for unusually long props.
const reach=7, thickness=.85

// Project each triangle onto its largest face, keeping all layers in a
// bit grid so a distant shell can't hide closer occluders from the bake.
function rasterize(p, facet, bits, stride) {
  for(let i=0;i<p.length;i+=9) {
    if(!facet[i/3]) continue
    const x=p[i+3]-p[i], y=p[i+4]-p[i+1], z=p[i+5]-p[i+2]
    const u=p[i+6]-p[i], v=p[i+7]-p[i+1], w=p[i+8]-p[i+2]
    const nx=Math.abs(y*w-z*v), ny=Math.abs(z*u-x*w), nz=Math.abs(x*v-y*u)
    const k=nx>ny && nx>nz ? 0 : ny>nz ? 1 : 2
    const a=(k+1)%3, b=(k+2)%3
    const ax=p[i+a], ay=p[i+b], az=p[i+k]
    const bx=p[i+a+3]-ax, by=p[i+b+3]-ay, bz=p[i+k+3]-az
    const cx=p[i+a+6]-ax, cy=p[i+b+6]-ay, cz=p[i+k+6]-az
    const det=bx*cy-by*cx
    if(Math.abs(det)<1e-6) continue
    const left=Math.ceil(ax+Math.min(0,bx,cx)), right=ax+Math.max(0,bx,cx)
    const top=Math.ceil(ay+Math.min(0,by,cy)), bottom=ay+Math.max(0,by,cy)
    for(let j=top;j<=bottom;j++) for(let h=left;h<=right;h++) {
      const r=((h-ax)*cy-(j-ay)*cx)/det
      const s=((j-ay)*bx-(h-ax)*by)/det
      if(r<0 || s<0 || r+s>1) continue
      // Fill enough depth to prevent diagonal rays from skipping a thin
      // sheet. Reject the same thickness in the tangent test below.
      const depth=az+r*bz+s*cz
      const base=h*stride[a]+j*stride[b]
      const near=base+Math.ceil(depth-thickness)*stride[k]
      const far=base+Math.floor(depth+thickness)*stride[k]
      bits[near>>>5]|=1<<(near&31)
      bits[far>>>5]|=1<<(far&31)
    }
  }
}

// Cast a cosine-weighted hemisphere of short rays from each vertex. Use
// the signed distance from the tangent plane to skip self intersections.
function visibility(p, n, i, rays, bits, stride) {
  const x=Math.round(p[i]), y=Math.round(p[i+1]), z=Math.round(p[i+2])
  const start=x+y*stride[1]+z*stride[2]
  const nx=n[i], ny=n[i+1], nz=n[i+2]
  const bias=thickness+.01+(p[i]-x)*nx+(p[i+1]-y)*ny+(p[i+2]-z)*nz
  let blocked=0, sum=0
  for(let j=0;j<rays.length;j+=5) {
    const dot=nx*rays[j]+ny*rays[j+1]+nz*rays[j+2]
    if(dot<=.28) continue
    const weight=dot/rays[j+3]
    sum+=weight
    const delta=rays[j+4]
    const offset=dot>bias ? 1 : 2
    let cell=start+offset*delta
    for(let k=offset;k*rays[j+3]<reach;k++,cell+=delta) {
      if((bits[cell>>>5] & (1<<(cell&31))) && k*dot>bias) {
        blocked+=weight*(1-k*rays[j+3]/reach)
        break
      }
    }
  }
  return sum ? 1-blocked/sum : 1
}

export function bakeFoilAO(geometries) {
  const low=[Infinity,Infinity,Infinity], high=[-Infinity,-Infinity,-Infinity]
  for(const {attributes:{position,facet}} of geometries) {
    const p=position.array
    for(let i=0;i<p.length;i+=3) {
      if(!facet.array[i/3]) continue
      for(let j=0;j<3;j++) {
        low[j]=Math.min(low[j],p[i+j])
        high[j]=Math.max(high[j],p[i+j])
      }
    }
  }
  if(!Number.isFinite(low[0])) {
    for(const g of geometries) g.setAttribute('cavity',new BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1))
    return
  }
  const span=high.map((v,j)=>v-low[j])
  const density=Math.min(700,650/Math.max(...span))
  // Pad by a full ray on all sides so probes never wrap to another row.
  const [w,h,d]=span.map(v=>Math.ceil(v*density)+2*reach+2)
  const origin=low.map(v=>Math.floor(v*density)-reach)
  const stride=[1,w,w*h]
  const bits=new Uint32Array(Math.ceil(w*h*d/32))
  const rays=[]
  for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++) {
    if(x||y||z) rays.push(x,y,z,Math.hypot(x,y,z),x+y*w+z*w*h)
  }
  const layers=geometries.map(({attributes:{position,facet}})=>{
    const p=position.array.slice()
    for(let i=0;i<p.length;i++) p[i]=p[i]*density-origin[i%3]
    rasterize(p,facet.array,bits,stride)
    return p
  })
  geometries.forEach((g,l)=>{
    const {position,normal,facet}=g.attributes
    const ao=new Float32Array(position.count)
    const p=layers[l], n=normal.array
    for(let i=0;i<ao.length;i++) {
      if(!facet.array[i]) { ao[i]=1; continue }
      // Non-indexed faces repeat shared vertices, especially across each
      // quad's diagonal. Keep separate values on sharp edges.
      const a=i*3
      const end=Math.max(0,i-6)
      let j=i-1
      for(;j>=end;j--) {
        const b=j*3
        if(p[a]===p[b] && p[a+1]===p[b+1] && p[a+2]===p[b+2] &&
          n[a]===n[b] && n[a+1]===n[b+1] && n[a+2]===n[b+2] && facet.array[j]) break
      }
      ao[i]=j>=end ? ao[j] : visibility(p,n,a,rays,bits,stride)
    }
    g.setAttribute('cavity',new BufferAttribute(ao,1))
  })
}
