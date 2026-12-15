// Cast from one set of landmarks in millimetres. The brow, cheekbone, nose,
// lips and chin are part of the same surface, so the silhouette also works
// in profile. Positive Z is forward in the face joint's coordinate system.
const SKIN=2, INK=3, SILVER=4, SLATE=5, WINE=6, BRASS=7
const {sin,cos,PI}=Math

export function portrait({cut,tri,ribbon,kind}) {
  const broad=kind==='warden', lean=kind==='runner'
  const width=broad?1.065:lean?.945:1, height=broad?1.035:lean?.969:1
  const pt=(x,y,z)=>[x*width,y*height,z]
  const panel=(points,material)=>{
    for(let j=1;j<points.length-1;j++) tri(points[0],points[j],points[j+1],material)
  }
  const jaw=broad?7:lean?-5:0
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
    [ -37,68,    126,118,105,86,70,33,-91,4],
    [ -29,69,    124,118, 99,88,72,36,-94,3],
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
  let previous
  for (const [y,r,f,n,m,c,h,t,back,lift] of levels) {
    const middle=y< -90?(t+back)*.55:-4
    const half=[[0,f],[.097,n],[.23,m],[.42,c],[.72,h],[.928,t],[1,middle],
      [.965,middle+(back-middle)*.36],[.81,middle+(back-middle)*.65],
      [.59,middle+(back-middle)*.84],[.31,middle+(back-middle)*.965],[0,back]]
    const row=[...half,...half.slice(1,-1).reverse().map(([u,z])=>[-u,z])].map(([u,z])=>
      pt(u*r,y+lift*u*u,z))
    if(previous) ribbon(previous,row,broad && y<=-91?SLATE:SKIN)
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
    // Nose plane, lower lip and a shadow tucked under the cheek.
    face([[5,-44,110],[11,-41,111],[17,-42,102],[13,-45,103]],SLATE)
    face([[31,-45,84],[54,-28,68],[42,-52,75]],SKIN)
    const corner=lean && s>0?-64:broad?-75:-70
    strip([[0,-71,102],[10,-71,101],[21,-70,96],[28,corner,89]],
      [[0,-68,103],[10,-67,103],[21,-68,96],[28,corner+1,90]],INK)
    face([[0,-82,96],[16,-78,94],[10,-82,94]],SLATE)
    if(broad) {
      strip([[0,-100,101],[21,-98,95],[45,-90,76],[66,-77,41],[75,-69,12]],
        [[0,-85,99],[20,-85,95],[44,-70,76],[64,-54,44],[72,-26,11]],SLATE)
      face([[0,-82,98],[14,-79,96],[11,-93,99],[0,-96,101]],INK)
    }
    const lift=s===1&&!broad?3:0
    strip([[5,10,108],[20,13,105],[47,20+lift,91],[61,16,72]],
      [[8,20,108],[21,23,105],[47,27+lift,90],[61,17,72]],INK)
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
      face([[78,9,64],[79,12,56],[80,7,44],[79,6,57]],SILVER)
      face([[16,7,115],[57,9+sweep,101],[42,6,110],[23,4,115]],SLATE)
      if(s<0) face([[27,7,114],[37,8,111],[56,-14,101]],SILVER)
      else face([[29,7,115],[21,7,116],[14,-9,115]],SILVER)
    }
  }
  if(!lean) cut([[.5,10,4,112],[3,12,5,113],[8,13,4,112]],10,INK,.06)

  haircut({pt,ribbon,tri,broad,lean})
}

function haircut({pt,ribbon,tri,broad,lean}) {
  let prev
  for(let j=0;j<6;j++) {
    const lifts=broad?[0,9,65,91,117,133]:[0,12,74,105,129,146]
    const row=[]
    for(let k=0;k<32;k++) {
      const a=k*PI/16, front=cos(a), side=sin(a)
      const edge=front<0?20+78*front:20+57*front**3
      const y=j<2?edge+lifts[j]:j===2?lifts[j]+24*front:lifts[j]
      const rx=[79,83,84,72,51,24][j]
      const rz=[108,113,111,99,77,49][j]
      row.push(pt(side*rx-(broad?0:j*1.74),y,front*rz-6))
    }
    if(prev)ribbon(prev,row,INK)
    prev=row
  }
  const peak=pt(broad?0:-12,broad?135:148,-13)
  for(let i=0;i<prev.length;i++) tri(prev[i],prev[(i+1)%prev.length],peak,INK)
}
