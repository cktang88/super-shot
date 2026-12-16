// Four props drawn from real service arms: a full-size striker pistol, a
// roller-delayed submachine gun with a forward-curved magazine, a pump
// shotgun and a bolt-action rifle in a thumbhole stock. Units are
// millimetres with the palm at the origin, +Y up and the bore along -Z.
// The body, the moving action and its inset share one object space, so
// recoil, palm contacts and resting silhouettes agree.
const half=Math.PI/2
const sides=[-1,1]

// Cross sections run counter-clockwise from the lower right. Different
// bevels along the top and underside give the dark finishes long
// highlights at a grazing angle, including in first person.
const ridge=[[1,.31],[.69,.9],[.52,1],[-.52,1],[-.69,.9],[-1,.31],
  [-1,-.81],[-.73,-1],[.73,-1],[1,-.81]]
const keel=[[1,.8],[.76,1],[-.76,1],[-1,.8],[-1,-.39],[-.45,-1],[.45,-1],[1,-.39]]
const edge=[[1,.52],[.65,1],[-.65,1],[-1,.52],[-1,-.56],[-.65,-1],[.65,-1],[1,-.56]]
// A pistol slide or rifle chassis: flat flanks, chamfered top, square base.
const slab=[[1,-1],[1,.56],[.66,1],[-.66,1],[-1,.56],[-1,-1]]
// Pressed receivers and stocks: flat flanks, rounded crown, soft underside.
const crown=[[1,-.82],[1,.46],[.84,.8],[.48,1],[-.48,1],[-.84,.8],[-1,.46],[-1,-.82],[-.8,-1],[.8,-1]]
// Slides and receivers: flat flanks rolling over a stepped shoulder, so a
// highlight runs along the top at most angles.
const roof=[[1,-1],[1,.38],[.97,.6],[.9,.78],[.76,.92],[.54,1],[-.54,1],[-.76,.92],[-.9,.78],[-.97,.6],[-1,.38],[-1,-1]]
// The top right of a slide, offset proud of it, for an ejection port.
const port=[[1.03,.36],[1.01,.6],[.94,.79],[.79,.94],[.56,1.03],[-.16,1.03],[-.16,.82],[.82,.26]]
// Stocks and handguards: a broad comb narrowing to a rounded belly.
const stock=[[.7,-1],[.96,-.55],[1,.42],[.86,.84],[.5,1],[-.5,1],[-.86,.84],[-1,.42],[-.96,-.55],[-.7,-1]]

function plane(m,paint,contour,rings,outline=0) {
  m.loft(paint,contour.length,rings,outline,0,contour)
}
// A straight or tapered round bar along Z: rings are [z, radius].
function rod(m,paint,rings,x=0,y=0,count=16,outline=0) {
  m.loft(paint,count,rings.map(([z,r,h=r])=>[z,r,h,x,y]),outline)
}
function block(m,paint,contour,z0,z1,w,h,x=0,y=0,outline=0) {
  plane(m,paint,contour,[[z0,w,h,x,y],[z1,w,h,x,y]],outline)
}
// Pins and screw heads seen on the flank, facing along X.
function coin(m,x,y,z,r,paint='nickel') {
  m.at(x,y,z,0,half,0,()=>{
    m.loft('ink',12,[[-2,r+1],[2,r+1]])
    m.loft(paint,10,[[-2.4,r*.79],[-2,r],[2,r],[2.4,r*.79]])
    m.loft('carbon',6,[[-2.6,r*.41],[2.6,r*.41]])
  })
}
// A bar from (y, z) to (Y, Z) in the side plane, `width` thick in that
// plane and `depth` either side of x.
function ribbon(m,paint,x,y,z,Y,Z,width,depth=1) {
  const dz=Z-z,dy=Y-y,l=Math.hypot(dz,dy)
  m.at(x,y,z,-Math.atan2(dy,dz),0,0,()=>{
    plane(m,paint,edge,[[0,depth*.62,width*.61],[l*.13,depth,width],
      [l*.87,depth,width],[l,depth*.62,width*.61]])
  })
}
// Straight-sided strip with square ends, for rails, slots and grooves.
function bar(m,paint,x,y,z,Y,Z,width,depth=1) {
  const dz=Z-z,dy=Y-y,l=Math.hypot(dz,dy)
  m.at(x,y,z,-Math.atan2(dy,dz),0,0,()=>block(m,paint,edge,0,l,depth,width))
}
// A trigger guard as one closed loop below the frame: the front bow drops
// from the frame, turns a short radius and runs back into the front strap.
// Square-ended bars overlap at every bend and a round knuckle fills each
// joint, so the loop keeps its full section all the way round.
function guard(m,paint,front,top,bottom,rear,rise,width=5,thick=2.6) {
  const path=[[top,front],[bottom+5,front+.8],[bottom+1.4,front+2.6],[bottom,front+6.4],[bottom+rise,rear]]
  for(let i=1;i<path.length;i++) {
    const [y,z]=path[i-1],[Y,Z]=path[i],l=Math.hypot(Y-y,Z-z),u=(Y-y)/l,v=(Z-z)/l,o=i===1 ? -2 : .4
    bar(m,paint,0,y-u*o,z-v*o,Y+u*.4,Z+v*.4,thick,width)
    if(i<path.length-1) m.at(0,Y,Z,0,half,0,()=>m.loft(paint,12,[[-width*.98,thick],[width*.98,thick]]))
  }
}
// A highlight strip seated on one corner (u, v) of a lofted section. It
// follows the section's rings between z0 and z1, so a taper never leaves
// it standing off the surface.
function seam(m,paint,rings,u,v,z0,z1,width=.5,depth=.7) {
  const full=rings.map(([z,w,h=w,x=0,y=0])=>[z,w,h,x,y])
  const at=z=>{
    const i=Math.max(1,full.findIndex(r=>r[0]>=z))
    const a=full[i-1],b=full[i],t=(z-a[0])/(b[0]-a[0])
    return a.map((n,k)=>n+(b[k]-n)*t)
  }
  const zs=[z0,...full.map(r=>r[0]).filter(z=>z>z0 && z<z1),z1]
  plane(m,paint,edge,zs.map(z=>{
    const [,w,h,x,y]=at(z)
    return [z,width,depth,x+u*w,y+v*h]
  }))
}
// A curved blade with a shoe that faces the finger.
function trigger(m,z,top,length,paint='ink') {
  ribbon(m,paint,0,top,z,top-length*.55,z-1.5,2.6,3.2)
  ribbon(m,paint,0,top-length*.5,z-1.5,top-length,z+5,2.8,3.4)
}

// The palm closes around this shell on every gun. A pinched waist and a
// heel flare leave a sliver of the glove visible at the base of the thumb.
function grip(m,end,lean,panel,base='ink') {
  m.at(0,0,0,lean,0,0,()=>{
    m.shell('carbon',[[-64,14,20],[-50,17,23],[-36,17,23],[-28,16,21,0,1],
      [-17,17,19,0,3],[3,18,22,0,3],[24,18,24,0,2],[end-9,16,23],
      [end-6,17,24],[end,18,25,0,-1]],.58)
    plane(m,base,keel,[[end-3,18,25],[end,19,26],[end+4,19,27,0,-2],[end+7,17,25,0,-2]],.4)
    for(const side of sides) {
      m.shell(panel,[[-30,1,5,side*16,4],[-16,2,14,side*17,3],
        [16,1.8,18,side*18,2],[end-12,2,16,side*17,2],[end-9,1,9,side*17,4]])
      // Stippled panel: short offset cuts read as texture at arm's length.
      for(let i=0;i<7;i++) ribbon(m,'ink',side*19,12,i*6-14,-9,i*6-5,.9,.8)
    }
    // Backstrap seam and the forward edge of the magazine well.
    plane(m,'ink',edge,[[end-11,1.2,1,0,23.6],[-40,1.2,1,0,23.8]])
  })
}

// Full-size striker pistol. A two-tone steel slide rides on a polymer
// frame with a squared trigger guard, a short rail and a beavertail that
// stops just behind the web of the hand. The slide is the moving action.
function pulse(m,a,b) {
  grip(m,57,1.16,'carbon','graphite')
  // Frame: rail under the dust cover, then the rails under the slide and
  // a short beavertail. It is narrower than the slide so the seam shows.
  plane(m,'carbon',slab,[[-214,10,5,0,58.5],[-209,12,6.5,0,59.5],[-112,12,6.5,0,59.5],
    [-104,12.4,6,0,60],[8,12.4,6,0,60],[16,12,5.2,0,59.4],[21,10.4,3.6,0,57.6],[23,8,2,0,56.4]],.5)
  for(let i=0;i<3;i++) bar(m,'ink',0,52.6,-198+i*13,52.6,-190+i*13,1.2,10.4)
  for(const s of sides) {
    bar(m,'ink',s*12.5,56.5,-206,56.5,-116,.6,.4)
    // Slide stop above the trigger and the takedown lever ahead of it.
    ribbon(m,'graphite',s*13,61.5,-104,62,-80,1.6,1.1)
    ribbon(m,'graphite',s*13,59,-122,60.5,-113,2.2,1)
    coin(m,s*12.8,57,-8,2.2,'graphite')
  }
  guard(m,'carbon',-112,56,21,-38,3,6.6,3.8)
  trigger(m,-63,55,22,'ink')
  ribbon(m,'graphite',0,50,-63.6,38,-64.2,.9,1.2)

  // Barrel: hidden under the slide until it runs back. The crown stands
  // a few millimetres proud and the bore is open.
  m.tube('graphite',18,-226,-222.4,7.6,4.9,0,78)
  rod(m,'graphite',[[-222.2,7.4],[-112,7.4],[-104,9]],0,78,14)

  // Slide, from the chamfered nose to the rear plate.
  plane(a,'alloy',roof,[[-222,12.4,13.2,0,83.8],[-218,13.6,15.4,0,82.4],[-214,14,16,0,82],
    [14,14,16,0,82],[18,13.4,15.4,0,82]],.55)
  // Rear slide plate and the striker channel behind it.
  block(a,'carbon',roof,18,19.2,9.6,11,0,81)
  block(a,'ink',edge,18.8,19.6,2.4,3.6,0,82)
  for(const s of sides) {
    // Rear and forward cocking serrations, raked very slightly forward.
    // The rear cuts catch light on their leading edges. The front cuts
    // stay plain ink, because the title close-up would break lit edges
    // that thin into speckle.
    for(let i=0;i<8;i++) {
      bar(a,'ink',s*14,68,-17+i*4.4,88.6,-18.2+i*4.4,.7,.5)
      bar(a,'polish',s*14,68.6,-15.7+i*4.4,88,-16.9+i*4.4,.22,.45)
    }
    for(let i=0;i<5;i++) bar(a,'ink',s*14,69,-201+i*4.4,88.6,-202.2+i*4.4,.7,.5)
    // Highlights along the top flat and down the chamfered shoulder.
    bar(a,'polish',s*7.6,98.05,-212,98.05,15,.3,.5)
    bar(a,'polish',s*13.58,91.6,-213,91.6,14,.3,.45)
    bar(a,'ink',s*14,66.4,-214,66.4,14,.5,.5)
  }
  // Ejection port with the barrel hood squared off inside it.
  plane(a,'ink',port,[[-121,14,16,0,82],[-66,14,16,0,82]])
  bar(a,'polish',14.3,86.4,-120,86.4,-67,.25,.4)
  block(a,'graphite',slab,-117,-72,5.4,1.2,3.4,97.9)
  block(a,'ink',edge,-118,-114,5.6,1.4,3.4,98.2)
  // Rear sight: a dovetailed block with a square notch and two dots.
  block(a,'ink',slab,1,12,8,2.2,0,99.4)
  for(const s of sides) {
    block(a,'ink',slab,1,12,2.7,4.6,s*5.4,102.6)
    a.loft('pearl',8,[[11.9,1.2],[12.4,1.2]].map(([z,r])=>[z,r,r,s*5.4,103.5]))
  }
  // Front sight post with a white face.
  block(a,'ink',slab,-212,-204,1.9,4.2,0,101.4)
  a.loft('pearl',8,[[-204.2,1.2,1.2,0,103],[-203.6,1.2,1.2,0,103]])
  // Extractor on the right flank of the port, moving with its slide.
  block(b,'graphite',edge,-112,-72,.9,2.4,14.3,88)
  coin(b,14.4,88,-70,1.4,'graphite')
}

// Roller-delayed submachine gun. Pressed receiver, cocking tube over the
// barrel with a hooded front post, slim tapered handguard, a 30-round
// magazine that curves forward and a two-strut retractable stock.
function stream(m,a,b) {
  grip(m,60,1.21,'carbon','graphite')
  // Receiver tube with its pressed flank rib and an end cap.
  plane(m,'graphite',roof,[[-152,18,24,0,84],[-146,19,25,0,84],[104,19,25,0,84],
    [110,18,23.6,0,84.4]],.55)
  m.loft('carbon',16,[[109,16.4,21],[114,16,20.4],[117,13,16]].map(([z,w,h])=>[z,w,h,0,85]),.4)
  for(const s of sides) {
    bar(m,'ink',s*19,92,-140,92,98,1.2,.7)
    bar(m,'polish',s*10.2,109.05,-144,109.05,104,.3,.5)
    bar(m,'ink',s*19,70,-140,70,-102,.8,.6)
    coin(m,s*19,74,-76,2.6,'graphite')
    coin(m,s*19,74,8,2.6,'graphite')
  }
  // Ejection port, then the bolt carrier and bolt head that cycle inside.
  block(m,'ink',edge,-136,-82,1.2,8.2,18.8,95)
  block(a,'alloy',edge,-133,-105,1.2,6.2,19.6,95)
  block(b,'graphite',edge,-111.4,-104,1.4,3.6,20.4,95)
  // Front trunnion, cocking tube and the hooded front sight.
  rod(m,'graphite',[[-284,10.5],[-152,10.5]],0,106,14,.4)
  m.loft('graphite',12,[[-298,13,10,0,98],[-284,14,11.4,0,98],[-276,14,11.4,0,98]],.4)
  m.tube('graphite',14,-296,-286,13,10.2,0,124,true)
  block(m,'graphite',edge,-292,-286,4,7,0,110.5)
  block(m,'ink',edge,-292.4,-289,.9,6,0,118)
  // Cocking lever out of its slot on the left, angled up, with a knob.
  bar(m,'ink',-11,104,-250,104,-168,1,1.2)
  m.at(-6.7,106,-238,-.5,-half,0,()=>{
    rod(m,'graphite',[[0,2.6],[17,2.2]],0,0,8)
    rod(m,'carbon',[[15,4.6],[17,5.4],[24,5.4],[25.4,4.6]],0,0,10,.35)
  })
  // Barrel stub with three locking lugs and an open crown.
  m.tube('graphite',16,-318,-300,8.4,4.8,0,81)
  rod(m,'graphite',[[-300.2,8.4],[-284,8.4]],0,81)
  for(let i=0;i<3;i++) m.at(0,81,-306,0,0,i*Math.PI*2/3+half,()=>block(m,'graphite',edge,0,8,2.6,3,0,10))
  // Slim handguard, deeper at the receiver, with finger grooves.
  const handguard=[[-268,13,14,0,77],[-262,15.4,16.6,0,76],[-232,16.4,18.4,0,75],
    [-180,17.4,21.4,0,73.6],[-156,17.6,22,0,73.4],[-152,16.6,21,0,73.6]]
  plane(m,'carbon',stock,handguard,.55)
  // Finger grooves across the flat of each flank.
  for(let i=0;i<7;i++) {
    const z=-252+i*13,k=handguard.findIndex(r=>r[0]>=z),a=handguard[k-1],c=handguard[k]
    const [w,h,y]=[1,2,4].map(n=>a[n]+(c[n]-a[n])*(z-a[0])/(c[0]-a[0]))
    for(const s of sides) bar(m,'ink',s*(.98*w+.2),y-.5*h,z,y+.4*h,z,.9,.6)
  }
  // Magazine well with a flared mouth and the paddle release behind it.
  plane(m,'graphite',slab,[[-152,14,10,0,52],[-148,15,11,0,51],[-98,15,11,0,51],[-94,14,10,0,52]],.45)
  plane(m,'graphite',edge,[[-152,14.6,2.4,0,41.6],[-94,14.6,2.4,0,41.6]])
  ribbon(m,'carbon',0,46,-90,32,-86,2.2,7)
  // Thirty rounds in a magazine that sweeps forward towards the muzzle.
  m.at(0,44,-124,half,0,0,()=>{
    const curve=d=>[0,-1.2,-4.8,-10.8,-19.2,-29.6][d]
    plane(m,'graphite',crown,[0,32,64,96,128,158].map((z,d)=>[z,11.4,16.4,0,curve(d)]),.5)
    for(const s of sides) {
      plane(m,'ink',edge,[0,32,64,96,128,150].map((z,d)=>[z+4,.9,2.4,s*11.6,curve(d)-6]))
      plane(m,'polish',edge,[0,32,64,96,128,150].map((z,d)=>[z+6,.4,.8,s*11.6,curve(d)+7]))
    }
  })
  m.at(0,-112,-153.2,half-.21,0,0,()=>{
    plane(m,'carbon',slab,[[0,12.6,18.6],[6,12.6,18.6],[9,11,17]],.4)
  })
  // Trigger housing, guard and ambidextrous selector.
  plane(m,'carbon',slab,[[-92,13.8,6,0,55],[-86,14.4,7,0,54],[14,14.4,7,0,54],[22,13,5.6,0,55]],.45)
  guard(m,'carbon',-92,52,19.5,-35,3,6.4,3.6)
  trigger(m,-60,52,22,'ink')
  for(const s of sides) {
    coin(m,s*14.4,56,-6,3.4,'graphite')
    ribbon(m,'graphite',s*15.4,56,-6,61,-22,2,1.2)
    coin(m,s*14.4,55,-86,2.4,'graphite')
  }
  // Drum rear sight between protective ears.
  block(m,'graphite',slab,58,98,9,3,0,110.5)
  m.at(0,119,78,0,half,0,()=>{
    m.loft('graphite',14,[[-10.5,10.5],[10.5,10.5]],.4)
    m.loft('ink',14,[[-11,4],[11,4]])
  })
  for(const s of sides) plane(m,'graphite',edge,[[64,1.4,6,s*13.6,113],[74,1.6,10,s*13.6,117],
    [92,1.4,10,s*13.6,117],[98,1.2,6,s*13.6,113]])
  // Retractable stock: two flat struts from channels in the receiver to a
  // hooked butt plate with a rubber face.
  for(const s of sides) {
    bar(m,'alloy',s*20.4,98,48,98,206,4,2.5)
    bar(m,'ink',s*20.4,98,42,98,110,.6,1.6)
    coin(m,s*20.6,98,200,3,'graphite')
  }
  plane(m,'carbon',slab,[[196,22,9,0,100],[210,22,9,0,100]],.45)
  // Hooked butt plate, concave towards the shoulder.
  m.at(0,136,206,half,0,0,()=>{
    const bow=[3,0,-2.4,-3,-2.4,0,4]
    plane(m,'carbon',stock,[0,12,40,70,100,124,132].map((d,i)=>[d,21,8.6,0,bow[i]]),.5)
    plane(m,'ink',stock,[2,12,40,70,100,124,130].map((d,i)=>[d,19,2.4,0,bow[i]+8.8]))
  })
}

// Pump shotgun. A steel receiver with the barrel and magazine tube in
// front, a ribbed walnut slide on the tube and a fixed walnut stock that
// runs straight back from the receiver to a raked rubber pad. The pump,
// its action bars and the bolt are the moving action.
function scatter(m,a,b) {
  grip(m,43,1.07,'walnut','graphite')
  // Receiver: flat flanks, rounded top sloping down into the stock.
  plane(m,'alloy',roof,[[-180,15.4,29,0,74],[-174,16.6,31,0,75],[-8,16.6,31,0,75],
    [14,16.6,29.6,0,73.6],[22,16,27,0,71.4]],.6)
  for(const s of sides) {
    bar(m,'polish',s*9,106.05,-172,106.05,-8,.3,.5)
    coin(m,s*16.6,52,-96,3,'graphite')
    coin(m,s*16.6,52,-22,3,'graphite')
  }
  // Ejection port on the right and the loading port underneath.
  block(m,'ink',edge,-152,-78,1.2,10,16.2,88)
  block(m,'ink',edge,-148,-64,11,1.2,0,44.4)
  // Bolt face in the port and the action bars along the magazine tube.
  block(b,'alloy',edge,-150,-118,1.2,8,17,88)
  for(const s of sides) bar(a,'alloy',s*10.6,58,-212,58,-150,1.4,1.4)
  // Trigger plate, guard and cross-bolt safety.
  guard(m,'graphite',-104,46,18,-38,2,6,3)
  trigger(m,-64,46,22,'ink')
  for(const s of sides) rod(m,'ink',[[-40,3],[-37,3]],s*14,44)
  // Barrel: a plain 12-gauge tube with a bead and an open bore.
  m.tube('graphite',20,-565,-520,12.4,9.2,0,87)
  rod(m,'graphite',[[-520.2,12.4],[-182,12.4],[-176,14.4]],0,87,20,.55)
  rod(m,'pearl',[[-559,2.2],[-554,2.2]],0,100.2,10)
  m.loft('graphite',10,[[-562,2,2,0,98],[-551,2.4,1.2,0,98]])
  for(const s of sides) ribbon(m,'polish',s*7,96,-512,96,-186,.35,.6)
  // Magazine tube with its cap and a clamp to the barrel.
  rod(m,'graphite',[[-470,11.6],[-178,11.6]],0,61,18,.45)
  rod(m,'carbon',[[-494,12],[-492,13.2],[-472,13.2],[-470,12.4]],0,61,18,.45)
  for(let i=0;i<5;i++) rod(m,'ink',[[-489+i*3.6,13.5],[-487.6+i*3.6,13.5]],0,61,18)
  plane(m,'graphite',edge,[[-466,8,24,0,74],[-454,8,24,0,74]],.4)
  coin(m,8.4,74,-460,2.2,'graphite')
  // Ribbed pump.
  plane(a,'walnut',crown,[[-372,16,15,0,65],[-366,19.6,19.6,0,65],[-214,19.6,19.6,0,65],
    [-208,17,17,0,66]],.55)
  for(let i=0;i<11;i++) {
    const z=-356+i*13.4
    plane(a,'ink',crown,[[z,20,20,0,64.6],[z+3,20,20,0,64.6]])
  }
  for(const s of sides) ribbon(a,'polish',s*16.6,80.4,-362,80.4,-214,.35,.6)
  // Stock: the comb continues the receiver line, the toe drops to a raked
  // pad. Its wrist sits behind the pistol grip, leaving room for the web.
  const butt=[[18,15.4,28,0,72],[30,15,26,0,74],[70,15.4,27,0,72],
    [130,16.8,36,0,62],[200,18.4,47,0,50],[262,19.6,57,0,39.5],[288,20,60,0,36]]
  plane(m,'walnut',stock,butt,.62)
  m.at(0,36,290,-.06,0,0,()=>{
    plane(m,'ink',stock,[[-4,19.6,59.6],[10,20,60],[18,19,58.4]],.5)
    for(let i=0;i<3;i++) plane(m,'carbon',stock,[[i*4,20.2,60.4],[i*4+1.4,20.2,60.4]])
  })
  rod(m,'graphite',[[244,3],[250,3]],0,-13.6,10)
  for(const s of sides) {
    seam(m,'polish',butt,s*.86,.84,30,276,.5,.6)
    coin(m,s*17,80,48,2.4,'graphite')
  }
  // Ghost-ring rear sight and the tang safety slot.
  m.tube('graphite',12,-8,-2,7,4.6,0,114,true)
  block(m,'graphite',slab,-12,2,4,4,0,107)
}

// Bolt-action rifle. A round action on a rail under a 30 mm scope, a
// fluted free-floated barrel with a brake, a detachable box magazine
// and a thumbhole stock. The bolt handle and shroud are the moving action.
function lance(m,a,b) {
  grip(m,45,1.15,'carbon','graphite')
  // Action, recoil lug, rail and the bolt shroud behind it.
  rod(m,'graphite',[[-218,16],[-214,17],[0,17],[4,16]],0,81,20,.5)
  plane(m,'graphite',slab,[[-206,10,5,0,102],[6,10,5,0,102]],.4)
  for(let i=0;i<15;i++) block(m,'ink',edge,-202+i*14,-198+i*14,10.4,1.2,0,106)
  for(const s of sides) ribbon(m,'polish',s*13.6,92,-212,92,0,.35,.6)
  block(m,'ink',edge,-118,-48,1.2,8.4,16.6,88)
  // Moving bolt: body in the port, shroud at the back, handle on the right.
  rod(a,'alloy',[[-114,7.6],[-52,7.6]],10.2,88,12)
  for(let i=0;i<3;i++) block(a,'ink',edge,-108+i*16,-102+i*16,1.6,1.1,17.4,88)
  rod(a,'graphite',[[2,14],[22,13.4],[30,10],[33,6]],0,81,16,.45)
  a.at(14,82,12,.52,half,0,()=>{
    a.loft('graphite',10,[[0,5.6],[24,4.2],[32,4]].map(([z,r])=>[z,r,r,0,0]))
    a.loft('carbon',14,[[30,6],[33,10],[40,11.6],[47,10],[50,6]],.45)
  })
  // Free-floated heavy barrel with flutes and a two-port brake.
  rod(m,'graphite',[[-698,11.4],[-540,12],[-300,14.6],[-232,15.2],[-218,15.2]],0,81,20,.5)
  for(let i=0;i<6;i++) {
    const t=i*Math.PI/3+Math.PI/6
    m.at(0,81,0,0,0,t,()=>plane(m,'ink',edge,[[-560,.6,1.4,12.4],[-548,1,1.6,12.6],
      [-320,1,1.6,14.6],[-308,.6,1.4,14.7]]))
  }
  m.tube('graphite',20,-768,-700,15,6.4,0,81)
  rod(m,'graphite',[[-700.2,15],[-694,13.4],[-690,11.6]],0,81,20)
  for(const s of sides) for(const z of [-756,-736,-716]) block(m,'ink',edge,z,z+11,2,8.4,s*14.4,81)
  // Stock: forend and centre section bedded around the action.
  const forend=[[-478,15,10,0,64],[-470,22,17,0,65.6],[-446,25,21,0,66],
    [-230,26,23,0,66],[-200,26,23,0,66],[-40,26,23,0,66],[-8,25,22,0,67]]
  plane(m,'carbon',stock,forend,.6)
  for(const s of sides) {
    seam(m,'polish',forend,s*.86,.84,-440,-40,.5,.7)
    bar(m,'ink',s*26,62,-432,62,-252,1,.8)
    for(let i=0;i<4;i++) bar(m,'ink',s*26,70,-420+i*40,80,-412+i*40,1.4,.8)
    coin(m,s*26.4,74,-180,3)
    coin(m,s*26.4,74,-26,3)
  }
  rod(m,'graphite',[[-446,4],[-436,4]],0,40,10)
  // Skeleton butt: a comb bar from the action, a vertical butt and a
  // lower bar from the heel of the grip close one rigid frame around
  // the thumbhole. The cheek riser stands on two posts.
  const comb=[[-10,22,15,0,88],[30,20,14,0,90],[110,19,14,0,91],[230,20,15,0,92],[254,21,16,0,92]]
  plane(m,'carbon',stock,comb,.55)
  plane(m,'carbon',stock,[[28,16,11,0,-34],[60,17,10,0,-37],[220,18,10,0,-38],[254,19,11,0,-38]],.55)
  plane(m,'carbon',slab,[[248,15,74,0,34],[254,20,78,0,34],[270,21,78,0,34]],.5)
  for(let i=0;i<3;i++) plane(m,i%2 ? 'graphite' : 'ink',slab,[[269.8+i*5,21,78,0,34],[275.2+i*5,21,78,0,34]])
  plane(m,'ink',slab,[[285,21,78,0,34],[296,20,76,0,34],[299,17,72,0,34]],.5)
  plane(m,'carbon',stock,[[100,14,5,0,116],[112,17,8,0,117],[222,17,8,0,117],[234,14,5,0,116]],.45)
  for(const z of [136,200]) m.at(0,104,z,-half,0,0,()=>rod(m,'graphite',[[0,4.4],[9,4.4]],0,0,10))
  // Fillets where the bars meet the butt.
  ribbon(m,'carbon',0,79,220,60,252,6,16)
  ribbon(m,'carbon',0,-27,220,-8,252,6,15)
  for(const s of sides) {
    coin(m,s*20.6,92,196,2.6,'graphite')
    seam(m,'polish',comb,s*.86,.84,0,240,.5,.6)
  }
  // Detachable box magazine and the guard behind it.
  plane(m,'graphite',slab,[[-176,13,24,0,26],[-170,14,26,0,26],[-96,14,26,0,26],[-90,13,24,0,26]],.5)
  plane(m,'ink',slab,[[-178,14.6,2,0,-1.6],[-88,14.6,2,0,-1.6]])
  for(const s of sides) bar(m,'ink',s*14,4,-160,32,-160,.7,.6)
  guard(m,'graphite',-84,44,20,-38,3,6.4,3)
  trigger(m,-62,44,20,'ink')
  // Scope: bell, tube, saddle with turrets, eyepiece and two rings.
  m.at(0,134,0,0,0,0,()=>{
    for(const z of [-168,-44]) {
      plane(m,'graphite',slab,[[z-8,9,13,0,-23],[z+8,9,13,0,-23]],.4)
      rod(m,'graphite',[[z-8,17.4],[z+8,17.4]],0,0,20,.4)
      coin(m,17.6,-4,z,2.2,'graphite')
    }
    m.loft('graphite',24,[[-334,26],[-330,28],[-292,28],[-262,15],[-30,15],[-10,17],[10,20],[36,20],[40,18]],.5)
    m.loft('ink',24,[[-322,28.4],[-318,28.4]])
    m.loft('iris',24,[[-334.6,22],[-333.9,22]])
    m.loft('iris',24,[[40.4,13],[41,13]])
    m.at(0,15,-104,-half,0,0,()=>{
      m.loft('graphite',16,[[-2,11],[9.6,11],[12,9]],.4)
      for(let i=0;i<3;i++) m.loft('ink',16,[[3+i*3,11.4],[4+i*3,11.4]])
    })
    m.at(15,0,-104,0,half,0,()=>m.loft('graphite',16,[[-2,10],[14,10],[17,8]],.4))
    m.at(-15,0,-104,0,-half,0,()=>m.loft('graphite',16,[[-2,12],[10,12],[13,10]],.4))
    plane(m,'carbon',edge,[[-130,17,17],[-80,17,17]])
  })
}

const profiles={pulse,stream,scatter,lance}
export function frame(body,kind,shell=body,detail=shell) {
  profiles[kind](body,shell,detail)
}
