// Cast from one set of landmarks in millimetres. The brow, cheekbone, nose,
// lips and chin are part of the same surface, so the silhouette also works
// in profile. Positive Z is forward in the face joint's coordinate system.
const SKIN=2, INK=3, SILVER=4, SLATE=5, BRASS=7
const {sin,cos,PI}=Math

export function portrait({cut,tri,ribbon,kind}) {
  const broad=kind==='warden', lean=kind==='runner'
  const width=broad ? 1.065 : lean ? .945 : 1, height=broad ? 1.035 : lean ? .969 : 1
  const pt=(x,y,z)=>[x*width,y*height,z]
  const panel=(points,material)=>{
    for(let j=1;j<points.length-1;j++) tri(points[0],points[j],points[j+1],material)
  }
  const jaw=broad?4:lean?-4:0
  // Y, radius, centre, bridge, philtrum, mouth corner, cheek, temple,
  // occiput, mandibular slope. The narrow central strip runs up the nose.
  const levels=[
    [-118,28+jaw, 79,79,77,73,66,57, 42,  6],
    [-113,45+jaw, 94,94,92,84,68,44,  3, 11],
    [-103,56+jaw,100,99,96,88,65,31,-16, 18],
    [ -91,63+jaw, 96,96,93,84,63,26,-31, 18],
    [ -81,64+jaw, 95,95,93,86,64,27,-41, 15],
    [ -75,65+jaw,100,99,95,87,65,28,-50, 12],
    [ -71,65+jaw,100,99,95,88,66,29,-60, 10],
    [ -66,65+jaw,102,101,96,88,65,30,-66,9],
    [ -57,65+jaw, 98,99,94,85,65,31,-73, 7],
    [ -48,66+jaw,100,100,96,85,66,31,-80,6],
    [ -42,67,    111,108,103,85,68,32,-88,5],
    [ -37,68,    121,118,105,86,70,33,-91,4],
    [ -29,69,    119,114, 99,88,72,36,-94,3],
    [ -18,72,    117,110, 94,92,78,44,-98,2],
    [  -9,74,    110,103, 88,88,76,44,-101,0],
    [  -2,74,    106, 99, 85,83,72,43,-103,0],
    [   8,74,    105,101, 95,91,77,46,-104,0],
    [  17,75,    106,105,103,99,84,49,-105,0],
    [  27,76,    103,102,101,97,83,50,-103,0],
    [  46,77,     97, 97, 96,92,78,47,-101,0],
    [  68,76,     90, 90, 89,85,73,43,-94,0],
    [  88,69,     76, 76, 74,71,59,36,-83,0],
    [ 109,50,     54, 54, 53,49,41,24,-62,0],
    [ 121,28,     25, 25, 24,22,17,10,-32,0],
  ]
  // Cut one diagonal line through the lower cheeks for the warden's beard.
  // This preserves the same profile across skin and stubble.
  function beard(lo,hi) {
    const edge=[-88,-88,-86,-81,-65,-48,-36,-42,-57,-72,-82,-87]
    for(let i=0;i<lo.length;i++) {
      const k=(i+1)%lo.length
      const quad=[lo[i],lo[k],hi[k],hi[i]]
      const delta=quad.map((p,j)=>{
        const col=(j===0 || j===3) ? i : k
        return p[1]/height-edge[Math.min(col,lo.length-col)]-.12
      })
      const skin=[], stubble=[]
      for(let a=0;a<4;a++) {
        const b=(a+1)%4
        const side=delta[a]>0?skin:stubble
        side.push(quad[a])
        if(delta[a]*delta[b]<0) {
          const f=delta[a]/(delta[a]-delta[b])
          const p=quad[a].map((n,j)=>n+(quad[b][j]-n)*f)
          skin.push(p)
          stubble.push(p)
        }
      }
      panel(skin,SKIN)
      panel(stubble,SLATE)
    }
  }
  let previous
  for (const [y,r,f,n,m,c,h,t,back,lift] of levels) {
    const middle=y< -90?(t+back)*.55:-4
    const half=[[0,f],[.097,n],[.23,m],[.42,c],[.72,h],[.928,t],[1,middle],
      [.965,middle+(back-middle)*.36],[.81,middle+(back-middle)*.65],
      [.59,middle+(back-middle)*.84],[.31,middle+(back-middle)*.965],[0,back]]
    const row=[...half,...half.slice(1,-1).reverse().map(([u,z])=>[-u,z])].map(([u,z])=>
      pt(u*r,y+lift*u*u,z))
    if(previous && broad && y<=-29) beard(previous,row)
    else if(previous) ribbon(previous,row,SKIN)
    if(!previous || y===121) {
      const band=previous?row:row.slice().reverse()
      const pivot=previous?pt(0,126,-6):pt(0,-118,58)
      for(let j=0;j<band.length;j++) tri(band[j],band[(j+1)%band.length],pivot,broad?SLATE:SKIN)
    }
    previous=row
  }

  for(const s of [-1,1]) {
    const pts=points=>points.map(([x,y,z])=>pt(s*x,y,z))
    const face=(points,paint)=>panel(pts(points),paint)
    const strip=(bottom,top,paint)=>ribbon(pts(bottom),pts(top),paint,false)
    // The tragus, helix and earlobe share a base under the glasses' arm.
    cut([[-44,5,6,-2,68],[-34,10,12,-2,73],[-6,11,16,-6,76],
      [10,10,15,-8,78],[17,5,9,-10,77]].map(([y,w,d,z,x])=>[y*height,w,d,z,x*s*width]),12,SKIN,.22)
    face([[84,8,4],[86,-4,1],[83,-22,4],[80,-25,11],[81,-9,8]],SLATE)
    if(lean && s<0) cut([[-40,2,2,5,-74],[-36,5,5,5,-74],[-32,2,2,5,-74]],8,BRASS,.1)
    // Tapered cheek shadows, the plane of the nose and two pen strokes
    // below each temple. The unlit side gets an extra plane under the eye.
    strip([[61,-19,73],[55,-39,69],[43,-48,79]],
      [[65,-12,61],[60,-28,65],[43,-48,79]],11)
    strip([[66,-20,54],[63,-49,45],[48,-84,70],[25,-109,95],[7,-116,89]],
      [[68,-20,51],[66,-48,34],[54,-84,58],[30,-110,91],[8,-118,81]],11)
    face([[48,-25,87],[41,-30,89],[30,-31,94]],11)
    face([[45,-29,89],[40,-34,90],[35,-34,93]],11)
    if(s>0) {
      face([[8,-7,106],[17,-17,100],[9,-29,115],[6,-38,122]],SLATE)
      face([[15,-16,101],[62,-15,80],[39,-29,90]],11)
      // The temple and jaw recede under a single heavy side plane.
      strip([[65,38,66],[71,-4,57],[64,-36,63]],
        [[61,55,72],[57,-8,79],[48,-33,82]],SLATE)
      face([[64,-36,63],[48,-33,82],[52,-76,67]],SLATE)
      face([[62,56,74],[25,27,100],[51,39,92]],SLATE)
      face([[32,-62,94],[53,-39,83],[48,-54,81]],11)
      face([[21,-95,96],[36,-97,90],[49,-80,74]],11)
      face([[20,-90,97],[22,-104,97],[32,-107,90]],SLATE)
      face([[10,-116,94],[25,-110,92],[21,-115,90]],11)
    }
    face([[0,-44,111],[10,-38,118],[19,-43,102],[12,-48,104]],11)
    face([[2,-23,121],[0,-37,123],[6,-36,122]],SILVER)
    const corner=lean && s>0?-64:broad?-75:-70
    strip([[0,-73,103],[10,-73,104],[21,-72,97],[30,corner-1,89]],
      [[0,-67,105],[10,-66,105],[21,-67,97],[30,corner+2,90]],11)
    face([[0,-81,98],[18,-79,96],[10,-86,96],[0,-87,98]],SLATE)
    if(broad) {
      face([[0,-82,98],[14,-79,96],[11,-93,99],[0,-96,101]],INK)
    }
    const lift=s===1&&!broad?3:0
    face([[8,17,107],[13,42,103],[10,25,107]],SLATE)
    face([[19,28,104],[52,42,90],[25,33,103]],SLATE)
    strip([[5,10,108],[20,13,105],[41,19+lift,95],[55,16,83]],
      [[8,20,108],[21,23,105],[41,27+lift,95],[55,17,83]],INK)
    if(lean) {
      face([[12,-5,100],[22,3,98],[48,6,86],[56,4,80],[43,-8,91],[22,-9,97]],INK)
      face([[14,-5,101],[48,2,90],[40,-6,94],[24,-7,99]],SILVER)
      face([[25,-1,103],[36,1,100],[35,-7,101],[26,-8,103]],INK)
      face([[27,-2,104],[30,-1,104],[28,-4,105]],SILVER)
    } else {
      // Bent temples and bevelled, swept lenses, with the reflections on
      // the same world side of each lens.
      const sweep=broad?0:5
      const lens=[[6,8,113],[28,12,110],[58,11+sweep,95],[77,7+sweep,73],
        [73,-13,74],[60,-24,87],[28,-26,104],[15,-21,109],[8,-6,113]]
      const rim=lens.map(([x,y,z])=>[x,y,z-5])
      ribbon(pts(lens),pts(rim),INK)
      const centre=pt(s*40,-5,108)
      const outer=pts(lens)
      for(let i=0;i<outer.length;i++)tri(outer[i],outer[(i+1)%outer.length],centre,INK)
      strip([[6,6,115],[38,9,108],[62,8+sweep,93],[77,5+sweep,74]],
        [[6,11,115],[38,14,108],[62,13+sweep,93],[77,10+sweep,74]],INK)
      strip([[76,4,74],[79,6,43],[80,6,11],[81,-4,-17]],
        [[77,12,74],[80,14,43],[81,12,11],[82,2,-17]],INK)
      face([[79,9,64],[80,12,56],[81,7,44],[80,6,57]],broad?BRASS:SILVER)
      face([[15,7,115],[49,9+sweep,104],[39,6,111],[21,4,115]],SLATE)
      if(s<0) {
        face([[23,7,115],[33,8,113],[52,-14,102]],SILVER)
        face([[36,8,113],[40,8,112],[53,-9,102]],SLATE)
      } else face([[30,7,115],[21,7,116],[14,-9,115]],SILVER)
    }
  }
  if(!lean) cut([[.5,10,4,112],[3,12,5,113],[8,13,4,112]],10,INK,.06)

  haircut({pt,ribbon,tri,broad,lean})
}

function haircut({pt,ribbon,tri,broad,lean}) {
  // An inset under the hairline closes the silhouette at the temples and
  // follows the back of the skull closely enough to clear a raised collar.
  const edge=[[0,59,97],[18,64,96],[35,68,90],[49,62,85],[61,51,74],
    [68,34,62],[74,18,43],[78,16,20],[80,20,-4],[78,15,-22],
    [74,-12,-46],[64,-37,-62],[46,-53,-76],[25,-63,-83],[0,-65,-85]]
  const wrap=[...edge,...edge.slice(1,-1).reverse().map(([x,y,z])=>[-x,y,z])]
  const rowAt=(rise,radial)=>wrap.map(([x,y,z])=>pt(x*radial,y+rise,z*radial))
  let prev=rowAt(-7,.79)
  for(const row of [rowAt(0,1),rowAt(13,1.035)]) {
    ribbon(prev,row,INK)
    prev=row
  }
  const crown=broad ? [[56,84,107,42],[94,77,96,20],[122,59,76,3],[132,48,55,0]]
    : [[59,84,111,43],[97,79,103,24],[119,65,86,12],[140,38,58,0]]
  for(const [y,w,d,h] of crown) {
    const row=wrap.map(([x,,z])=>{
      const a=Math.atan2(x/.82,z)
      return pt(w*sin(a),y+cos(a)*h,d*cos(a)-5)
    })
    ribbon(prev,row,INK)
    prev=row
  }
  const peak=pt(0,broad?136:144,-9)
  for(let i=0;i<prev.length;i++) tri(prev[i],prev[(i+1)%prev.length],peak,INK)

  // Taper cross sections along each lock. The broad axis lies along the
  // scalp while the ridge catches a short, sharply directed highlight.
  const unit=v=>{
    const len=Math.hypot(...v)
    return v.map(n=>n/len)
  }
  const cross=([a,b,c],[x,y,z])=>unit([b*z-c*y,c*x-a*z,a*y-b*x])
  function lock(knots,paint=INK) {
    // Midpoints round each change of direction while keeping the tapered
    // ends, avoiding a flat crease across the widest part of the quiff.
    const path=[]
    for(let i=0;i<knots.length;i++) {
      const p=knots[i]
      path.push(p)
      if(i+1<knots.length) {
        const q=knots[i+1],a=knots[Math.max(i-1,0)],b=knots[Math.min(i+2,knots.length-1)]
        path.push(p.map((n,j)=>(9*(n+q[j])-a[j]-b[j])/16))
      }
    }
    let last
    path.forEach(([x,y,z,w],i)=>{
      const lo=path[Math.max(0,i-1)], hi=path[Math.min(path.length-1,i+1)]
      const along=[hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]]
      const side=cross(along,[x*1.4,y-21,z])
      const up=cross(side,along)
      const ring=[[1,0],[.56,.44],[-.19,.59],[-.71,.31],[-1,0],[0,-1]].map(([a,b])=>
        pt(...[x,y,z].map((c,j)=>c+w*(side[j]*a+up[j]*b))))
      if(last)ribbon(last,ring,paint)
      last=ring
    })
  }
  for(const s of [-1,1]) {
    lock([[74*s,-16,34,1],[76*s,19,34,12],[74*s,49,41,14],[68*s,82,31,10]])
    lock([[71*s,42,61,1],[75*s,62,43,16],[78*s,71,7,17],[76*s,65,-39,12],[60*s,51,-75,1]],broad?SLATE:INK)
    lock([[75*s,20,40,1],[79*s,34,20,7],[80*s,40,-10,6],[75*s,38,-39,1]],SLATE)
  }
  // Stray ink shapes break the edge of the hair against an ivory sky.
  if(!broad) {
    lock([[-50,73,85,19],[-82,90,54,18],[-104,120,23,9],[-108,150,-8,.3]])
    lock([[-61,68,72,14],[-92,68,43,16],[-117,83,31,.3]])
    lock([[-52,101,53,17],[-83,130,25,13],[-91,149,14,7],[-87,163,11,.4]])
    lock([[58,43,71,15],[86,49,49,14],[106,73,30,.4]])
    lock([[52,64,41,19],[82,79,20,16],[97,102,-9,8],[91,132,-29,.3]])
    lock([[46,95,58,21],[42,130,42,19],[18,165,15,10],[-8,184,-4,.1]])
    lock([[-23,119,60,19],[-62,149,38,13],[-69,174,11,.2]])
  }
  if(broad) {
    for(let i=-3;i<=3;i++) {
      const f=Math.abs(i)/3,x=i*20
      lock([[x,58-12*f,92-28*f,2],[x,84,94-28*f,11],
        [x*.98,116-6*f,78-19*f,14],[x*.91,127-6*f,63-14*f,8],
        [x*.86,135-7*f,17,1]],i===-3?SLATE:INK)
    }
  } else if(lean) {
    lock([[-66,61,47,5],[-61,109,65,29],[-35,141,67,29],[1,158,56,1]])
    lock([[-42,103,67,6],[7,131,89,40],[46,106,91,33],[82,76,75,2]])
    lock([[-41,117,67,5],[-15,111,96,27],[13,81,114,24],[43,58,101,19],[71,57,94,1]],SLATE)
    lock([[11,131,79,3],[32,112,98,20],[57,80,94,16],[66,46,76,10],[60,28,77,1]])
    lock([[-46,118,71,2],[-46,84,88,22],[-25,54,110,17],[-2,20,118,1]])
    lock([[-63,92,51,1],[-67,76,78,15],[-52,46,87,10],[-52,30,97,1]],SLATE)
  } else {
    // Swept side part with a single loose forelock.
    lock([[49,54,77,4],[57,91,88,23],[44,124,72,24],[24,141,32,10],[8,140,-20,2]])
    lock([[35,65,92,2],[20,97,103,24],[-24,105,105,24],[-59,99,73,22],[-66,92,21,3]])
    lock([[29,82,96,1],[5,127,94,26],[-32,138,76,25],[-55,128,31,23],[-44,113,-39,1]])
    lock([[36,100,68,3],[19,143,66,15],[-16,156,44,17],[-45,146,-1,2]],SLATE)
    lock([[42,78,87,2],[27,112,94,5],[5,121,103,5],[-20,130,97,1]],SLATE)
    lock([[-54,80,75,2],[-39,78,92,14],[-18,82,103,13],[-4,69,101,8],[1,49,103,1]])
  }
}
