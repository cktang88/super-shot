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
  grip(m,57,1.16,'carbon','steel')
  // Frame: rail under the dust cover, then the rails under the slide and
  // a short beavertail. It is narrower than the slide so the seam shows.
  plane(m,'carbon',slab,[[-214,10,5,0,58.5],[-209,12,6.5,0,59.5],[-112,12,6.5,0,59.5],
    [-104,12.4,6,0,60],[8,12.4,6,0,60],[16,12,5.2,0,59.4],[21,10.4,3.6,0,57.6],[23,8,2,0,56.4]],.5)
  for(let i=0;i<3;i++) bar(m,'ink',0,52.6,-198+i*13,52.6,-190+i*13,1.2,10.4)
  for(const s of sides) {
    bar(m,'ink',s*12.5,56.5,-206,56.5,-116,.6,.4)
    // Slide stop above the trigger and the takedown lever ahead of it.
    ribbon(m,'steel',s*13,61.5,-104,62,-80,1.6,1.1)
    ribbon(m,'steel',s*13,59,-122,60.5,-113,2.2,1)
    coin(m,s*12.8,57,-8,2.2,'steel')
  }
  guard(m,'carbon',-112,56,21,-38,3,6.6,3.8)
  trigger(m,-63,55,22,'ink')
  ribbon(m,'steel',0,50,-63.6,38,-64.2,.9,1.2)

  // Barrel: hidden under the slide until it runs back. The crown stands
  // a few millimetres proud and the bore is open.
  m.tube('steel',18,-226,-222.4,7.6,4.9,0,78)
  rod(m,'steel',[[-222.2,7.4],[-112,7.4],[-104,9]],0,78,14)

  // Slide, from the chamfered nose to the rear plate.
  plane(a,'steel',roof,[[-222,12.4,13.2,0,83.8],[-218,13.6,15.4,0,82.4],[-214,14,16,0,82],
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
  block(a,'steel',slab,-117,-72,5.4,1.2,3.4,97.9)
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
  block(b,'steel',edge,-112,-72,.9,2.4,14.3,88)
  coin(b,14.4,88,-70,1.4,'steel')
}

// Roller-delayed submachine gun. Pressed receiver, cocking tube over the
// barrel with a hooded front post, slim tapered handguard, a 30-round
// magazine that curves forward and a two-strut retractable stock.
function stream(m,a,b) {
  grip(m,60,1.21,'carbon','steel')
  // Receiver tube with its pressed flank rib and an end cap.
  plane(m,'steel',roof,[[-152,18,24,0,84],[-146,19,25,0,84],[104,19,25,0,84],
    [110,18,23.6,0,84.4]],.55)
  m.loft('carbon',16,[[109,16.4,21],[114,16,20.4],[117,13,16]].map(([z,w,h])=>[z,w,h,0,85]),.4)
  for(const s of sides) {
    bar(m,'ink',s*19,92,-140,92,98,1.2,.7)
    bar(m,'polish',s*10.2,109.05,-144,109.05,104,.3,.5)
    bar(m,'ink',s*19,70,-140,70,-102,.8,.6)
    coin(m,s*19,74,-76,2.6,'steel')
    coin(m,s*19,74,8,2.6,'steel')
  }
  // Ejection port, then the bolt carrier and bolt head that cycle inside.
  block(m,'ink',edge,-136,-82,1.2,8.2,18.8,95)
  block(a,'steel',edge,-133,-105,1.2,6.2,19.6,95)
  block(b,'steel',edge,-111.4,-104,1.4,3.6,20.4,95)
  // Front trunnion, cocking tube and the hooded front sight.
  rod(m,'steel',[[-284,12],[-152,12]],0,106,16,.4)
  m.loft('steel',12,[[-298,13,10,0,98],[-284,14,11.4,0,98],[-276,14,11.4,0,98]],.4)
  m.tube('steel',14,-296,-286,13,10.2,0,124,true)
  block(m,'steel',edge,-292,-286,4,7,0,110.5)
  block(m,'ink',edge,-292.4,-289,.9,6,0,118)
  // Cocking lever out of its slot on the left, angled up, with a knob.
  bar(m,'ink',-12.5,104,-250,104,-168,1,1.2)
  m.at(-6.7,106,-238,-.5,-half,0,()=>{
    rod(m,'steel',[[0,2.6],[17,2.2]],0,0,8)
    rod(m,'carbon',[[15,4.6],[17,5.4],[24,5.4],[25.4,4.6]],0,0,10,.35)
  })
  // Barrel stub with three locking lugs and an open crown.
  m.tube('steel',18,-318,-300,9.8,5.8,0,81)
  rod(m,'steel',[[-300.2,9.8],[-284,9.8]],0,81,18)
  for(let i=0;i<3;i++) m.at(0,81,-306,0,0,i*Math.PI*2/3+half,()=>block(m,'steel',edge,0,8,2.6,3,0,11.4))
  // Slim handguard, deeper at the receiver, with finger grooves.
  const handguard=[[-268,14.6,14.6,0,77],[-262,17,17.2,0,76],[-232,18,19,0,75],
    [-180,19,22,0,73.6],[-156,19,22.4,0,73.4],[-152,18,21.4,0,73.6]]
  plane(m,'carbon',stock,handguard,.55)
  // Finger grooves across the flat of each flank.
  for(let i=0;i<7;i++) {
    const z=-252+i*13,k=handguard.findIndex(r=>r[0]>=z),a=handguard[k-1],c=handguard[k]
    const [w,h,y]=[1,2,4].map(n=>a[n]+(c[n]-a[n])*(z-a[0])/(c[0]-a[0]))
    for(const s of sides) bar(m,'ink',s*(.98*w+.2),y-.5*h,z,y+.4*h,z,.9,.6)
  }
  // Magazine well with a flared mouth and the paddle release behind it.
  plane(m,'steel',slab,[[-152,14,10,0,52],[-148,15,11,0,51],[-98,15,11,0,51],[-94,14,10,0,52]],.45)
  plane(m,'steel',edge,[[-152,14.6,2.4,0,41.6],[-94,14.6,2.4,0,41.6]])
  ribbon(m,'carbon',0,46,-90,32,-86,2.2,7)
  // Thirty rounds in a magazine that sweeps forward towards the muzzle.
  m.at(0,44,-124,half,0,0,()=>{
    const curve=d=>[0,-1.2,-4.8,-10.8,-19.2,-29.6][d]
    plane(m,'steel',crown,[0,32,64,96,128,158].map((z,d)=>[z,12.8,17,0,curve(d)]),.5)
    for(const s of sides) {
      plane(m,'ink',edge,[0,32,64,96,128,150].map((z,d)=>[z+4,.9,2.4,s*13,curve(d)-6]))
      plane(m,'polish',edge,[0,32,64,96,128,150].map((z,d)=>[z+6,.4,.8,s*13,curve(d)+7]))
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
    coin(m,s*14.4,56,-6,3.4,'steel')
    ribbon(m,'steel',s*15.4,56,-6,61,-22,2,1.2)
    coin(m,s*14.4,55,-86,2.4,'steel')
  }
  // Drum rear sight between protective ears.
  block(m,'steel',slab,58,98,9,3,0,110.5)
  m.at(0,119,78,0,half,0,()=>{
    m.loft('steel',14,[[-10.5,10.5],[10.5,10.5]],.4)
    m.loft('ink',14,[[-11,4],[11,4]])
  })
  for(const s of sides) plane(m,'steel',edge,[[64,1.4,6,s*13.6,113],[74,1.6,10,s*13.6,117],
    [92,1.4,10,s*13.6,117],[98,1.2,6,s*13.6,113]])
  // Retractable stock: two flat struts from channels in the receiver to a
  // hooked butt plate with a rubber face.
  for(const s of sides) {
    bar(m,'steel',s*20.4,98,48,98,206,4,2.5)
    bar(m,'ink',s*20.4,98,42,98,110,.6,1.6)
    coin(m,s*20.6,98,200,3,'steel')
  }
  plane(m,'carbon',slab,[[196,22,9,0,100],[210,22,9,0,100]],.45)
  // Hooked butt plate, concave towards the shoulder.
  m.at(0,136,206,half,0,0,()=>{
    const bow=[3,0,-2.4,-3,-2.4,0,4]
    plane(m,'carbon',stock,[0,12,40,70,100,124,132].map((d,i)=>[d,21,8.6,0,bow[i]]),.5)
    plane(m,'ink',stock,[2,12,40,70,100,124,130].map((d,i)=>[d,19,2.4,0,bow[i]+8.8]))
  })
}

// Pump shotgun in a police fit. A deep steel receiver with a shell
// carrier on its left flank, a heavy barrel under a vented heat shield,
// the magazine tube below it, a ribbed walnut slide on the tube and a
// fixed walnut stock that runs straight back to a raked rubber pad. The
// pump, its action bars and the bolt are the moving action. Girth is
// pushed past the real gun so it still reads as a heavy weapon end-on.
function scatter(m,a,b) {
  grip(m,43,1.07,'walnut','steel')
  // Receiver: flat flanks, rounded top sloping down into the stock.
  plane(m,'steel',roof,[[-180,18.4,32,0,74],[-174,19.6,34,0,75],[-8,19.6,34,0,75],
    [14,19.6,32.6,0,73.6],[22,19,30,0,71.4]],.6)
  for(const s of sides) {
    bar(m,'polish',s*10.58,109.05,-172,109.05,-8,.3,.5)
    coin(m,s*19.6,50,-96,3,'steel')
    coin(m,s*19.6,50,-22,3,'steel')
  }
  // Ejection port on the right and the loading port underneath.
  block(m,'ink',edge,-152,-78,1.2,10,19.2,88)
  block(m,'ink',edge,-148,-64,13,1.2,0,41.4)
  // Six spare shells in a carrier on the left flank, brass heads down.
  plane(m,'carbon',slab,[[-164,1.6,22,-21,74],[-36,1.6,22,-21,74]],.4)
  for(let i=0;i<6;i++) {
    const z=-150+i*21.6
    m.at(-30.4,74,z,-half,0,0,()=>{
      rod(m,'brass',[[-31,9.4],[-29.6,10.2],[-25,10.2],[-23.6,9.6]],0,0,14)
      rod(m,'carbon',[[-23.8,9.2],[19,9.2],[21,8.2]],0,0,14,.35)
      rod(m,'ink',[[20.8,5.4],[21.4,5.4]],0,0,10)
    })
  }
  // Bolt face in the port and the action bars along the magazine tube.
  block(b,'steel',edge,-150,-118,1.2,8,20,88)
  for(const s of sides) bar(a,'steel',s*12.6,58,-212,58,-150,1.4,1.4)
  // Trigger plate, guard and cross-bolt safety.
  guard(m,'steel',-104,46,18,-38,2,6,3)
  trigger(m,-64,46,22,'ink')
  for(const s of sides) rod(m,'ink',[[-40,3],[-37,3]],s*14,44)
  // Barrel: a heavy 12-gauge tube with a bead and a wide, open bore.
  m.tube('steel',24,-565,-520,15.6,11.6,0,87)
  rod(m,'steel',[[-520.2,15.6],[-182,15.6],[-176,17.4]],0,87,24,.55)
  rod(m,'pearl',[[-559,2.4],[-554,2.4]],0,104.8,10)
  m.loft('steel',10,[[-562,2.2,2.2,0,102],[-551,2.6,1.4,0,102]])
  // Vented heat shield over the barrel, standing off it on two bands.
  const shield=[]
  for(let i=0;i<=8;i++) {
    const t=(.12+.76*i/8)*Math.PI
    shield.push([Math.cos(t),Math.sin(t)])
  }
  for(let i=8;i>=0;i--) shield.push([shield[i][0]*.88,shield[i][1]*.88])
  plane(m,'steel',shield,[[-452,21.4,21.4,0,87],[-446,22.4,22.4,0,87],[-200,22.4,22.4,0,87],
    [-194,21.4,21.4,0,87]],.5)
  for(const z of [-438,-214]) rod(m,'steel',[[z,19.6],[z+8,19.6]],0,87,20)
  // Two rows of slots down each shoulder, and lit edges along the crown.
  for(const s of sides) for(const [t,o] of [[.36,0],[.2,10]]) {
    const c=Math.cos(t*Math.PI),n=Math.sin(t*Math.PI)
    for(let i=0;i<9;i++) {
      const z=-428+o+i*25
      m.at(s*c*22.5,87+n*22.5,z,0,0,-s*(half-t*Math.PI),()=>block(m,'ink',edge,0,13,2.2,.8))
    }
  }
  for(const s of sides) {
    const t=.62*Math.PI
    bar(m,'polish',s*Math.cos(t)*22.6,87+Math.sin(t)*22.6,-444,87+Math.sin(t)*22.6,-202,.4,.5)
  }
  // Magazine tube with its cap and a clamp to the barrel.
  rod(m,'steel',[[-470,13.2],[-178,13.2]],0,58,20,.45)
  rod(m,'carbon',[[-494,13.6],[-492,15.2],[-472,15.2],[-470,14]],0,58,20,.45)
  for(let i=0;i<5;i++) rod(m,'ink',[[-489+i*3.6,15.5],[-487.6+i*3.6,15.5]],0,58,20)
  plane(m,'steel',edge,[[-466,10.4,25,0,72],[-454,10.4,25,0,72]],.4)
  coin(m,10.8,72,-460,2.4,'steel')
  // Ribbed pump.
  plane(a,'walnut',crown,[[-372,19,17,0,62],[-366,22.6,20,0,62],[-214,22.6,20,0,62],
    [-208,20,18,0,63]],.55)
  for(let i=0;i<11;i++) {
    const z=-356+i*13.4
    plane(a,'ink',crown,[[z,23,20.4,0,61.6],[z+3,23,20.4,0,61.6]])
  }
  for(const s of sides) ribbon(a,'polish',s*19,78,-362,78,-214,.35,.6)
  // Stock: the comb continues the receiver line, the toe drops to a raked
  // pad. Its wrist sits behind the pistol grip, leaving room for the web.
  const butt=[[18,18.4,30,0,72],[30,16.4,27,0,74],[70,16.8,28,0,72],
    [130,19.4,36,0,62],[200,21.8,47,0,50],[262,23.2,57,0,39.5],[288,23.6,60,0,36]]
  plane(m,'walnut',stock,butt,.62)
  m.at(0,36,290,-.06,0,0,()=>{
    plane(m,'ink',stock,[[-4,23.2,59.6],[10,23.6,60],[18,22.6,58.4]],.5)
    for(let i=0;i<3;i++) plane(m,'carbon',stock,[[i*4,23.8,60.4],[i*4+1.4,23.8,60.4]])
  })
  rod(m,'steel',[[244,3],[250,3]],0,-13.6,10)
  for(const s of sides) {
    seam(m,'polish',butt,s*.86,.84,30,276,.5,.6)
    coin(m,s*17.8,80,48,2.4,'steel')
  }
  // Ghost-ring rear sight and the tang safety slot.
  m.tube('steel',12,-8,-2,7.4,4.8,0,116,true)
  block(m,'steel',slab,-12,2,4,4,0,109.5)
}

// Bolt-action rifle. A round action on a rail under a 30 mm scope, a
// fluted free-floated barrel with a brake, a detachable box magazine
// and a thumbhole stock. The bolt handle and shroud are the moving action.
function lance(m,a,b) {
  grip(m,45,1.15,'carbon','steel')
  // Action, recoil lug, rail and the bolt shroud behind it.
  rod(m,'steel',[[-218,18.6],[-214,19.6],[0,19.6],[4,18.6]],0,81,24,.5)
  plane(m,'steel',slab,[[-206,11,5,0,103],[6,11,5,0,103]],.4)
  for(let i=0;i<15;i++) block(m,'ink',edge,-202+i*14,-198+i*14,11.4,1.2,0,107)
  for(const s of sides) ribbon(m,'polish',s*13.9,94.9,-212,94.9,0,.35,.6)
  block(m,'ink',edge,-118,-48,1.2,9.4,19.2,88)
  // Moving bolt: body in the port, shroud at the back, handle on the right.
  rod(a,'steel',[[-114,8.4],[-52,8.4]],12,88,12)
  for(let i=0;i<3;i++) block(a,'ink',edge,-108+i*16,-102+i*16,1.6,1.1,20,88)
  rod(a,'steel',[[2,16.4],[22,15.8],[30,12],[33,7]],0,81,18,.45)
  a.at(14,82,12,.52,half,0,()=>{
    a.loft('steel',10,[[0,5.6],[24,4.2],[32,4]].map(([z,r])=>[z,r,r,0,0]))
    a.loft('carbon',14,[[30,6],[33,10],[40,11.6],[47,10],[50,6]],.45)
  })
  // Free-floated heavy barrel with flutes and a two-port brake.
  rod(m,'steel',[[-698,13.8],[-540,14.6],[-300,17.4],[-232,18.2],[-218,18.2]],0,81,24,.5)
  for(let i=0;i<6;i++) {
    const t=i*Math.PI/3+Math.PI/6
    m.at(0,81,0,0,0,t,()=>plane(m,'ink',edge,[[-560,.6,1.6,14.9],[-548,1,1.8,15.1],
      [-320,1,1.8,17.4],[-308,.6,1.6,17.5]]))
  }
  m.tube('steel',24,-768,-700,18.6,7.6,0,81)
  rod(m,'steel',[[-700.2,18.6],[-694,16.4],[-690,14]],0,81,24)
  for(const s of sides) for(const z of [-756,-736,-716]) block(m,'ink',edge,z,z+11,2,10.2,s*17.9,81)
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
  rod(m,'steel',[[-446,4],[-436,4]],0,40,10)
  // Skeleton butt: a comb bar from the action, a vertical butt and a
  // lower bar from the heel of the grip close one rigid frame around
  // the thumbhole. The cheek riser stands on two posts.
  const comb=[[-10,24,15,0,88],[30,22.4,14,0,90],[110,21.6,14,0,91],[230,22.6,15,0,92],[254,23.6,16,0,92]]
  plane(m,'carbon',stock,comb,.55)
  plane(m,'carbon',stock,[[28,18.4,11,0,-34],[60,19.4,10,0,-37],[220,20.6,10,0,-38],[254,21.6,11,0,-38]],.55)
  plane(m,'carbon',slab,[[248,18,74,0,34],[254,23,78,0,34],[270,24,78,0,34]],.5)
  for(let i=0;i<3;i++) plane(m,i%2 ? 'steel' : 'ink',slab,[[269.8+i*5,24,78,0,34],[275.2+i*5,24,78,0,34]])
  plane(m,'ink',slab,[[285,24,78,0,34],[296,23,76,0,34],[299,20,72,0,34]],.5)
  plane(m,'carbon',stock,[[100,16.4,5,0,116],[112,19.6,8,0,117],[222,19.6,8,0,117],[234,16.4,5,0,116]],.45)
  for(const z of [136,200]) m.at(0,104,z,-half,0,0,()=>rod(m,'steel',[[0,4.8],[9,4.8]],0,0,10))
  // Fillets where the bars meet the butt.
  ribbon(m,'carbon',0,79,220,60,252,6,18.6)
  ribbon(m,'carbon',0,-27,220,-8,252,6,17.6)
  for(const s of sides) {
    coin(m,s*23.2,92,196,2.6,'steel')
    seam(m,'polish',comb,s*.86,.84,0,240,.5,.6)
  }
  // Detachable box magazine and the guard behind it.
  plane(m,'steel',slab,[[-176,15,24,0,26],[-170,16,26,0,26],[-96,16,26,0,26],[-90,15,24,0,26]],.5)
  plane(m,'ink',slab,[[-178,16.6,2,0,-1.6],[-88,16.6,2,0,-1.6]])
  for(const s of sides) bar(m,'ink',s*16,4,-160,32,-160,.7,.6)
  guard(m,'steel',-84,44,20,-38,3,6.4,3)
  trigger(m,-62,44,20,'ink')
  // Scope: bell, tube, saddle with turrets, eyepiece and two rings.
  m.at(0,134,0,0,0,0,()=>{
    for(const z of [-168,-44]) {
      plane(m,'steel',slab,[[z-8,10,11.4,0,-25.4],[z+8,10,11.4,0,-25.4]],.4)
      rod(m,'steel',[[z-8,19.8],[z+8,19.8]],0,0,24,.4)
      coin(m,20,-4,z,2.2,'steel')
    }
    // The bell keeps the service radius: it sets the dropped prop's
    // collision box, which the campaign's deterministic runs depend on.
    m.loft('steel',24,[[-334,26],[-330,28],[-292,28],[-262,17.4],[-30,17.4],[-10,19.6],[10,22.6],[36,22.6],[40,20.4]],.5)
    m.loft('ink',24,[[-322,28.4],[-318,28.4]])
    m.loft('iris',24,[[-334.6,22],[-333.9,22]])
    m.loft('iris',24,[[40.4,15],[41,15]])
    m.at(0,17.4,-104,-half,0,0,()=>{
      m.loft('steel',16,[[-2,11],[7.2,11],[9.6,9]],.4)
      for(let i=0;i<2;i++) m.loft('ink',16,[[2+i*3,11.4],[3+i*3,11.4]])
    })
    m.at(17.4,0,-104,0,half,0,()=>m.loft('steel',16,[[-2,10],[14,10],[17,8]],.4))
    m.at(-17.4,0,-104,0,-half,0,()=>m.loft('steel',16,[[-2,12],[7.6,12],[10.6,10]],.4))
    plane(m,'carbon',edge,[[-130,19.4,19.4],[-80,19.4,19.4]])
  })
}

const profiles={pulse,stream,scatter,lance}
// The flat flanks of real slides and receivers would print as solid ink,
// so their shading rolls toward each section's edges to keep a sheen.
export const sheen=1.1
export function frame(body,kind,shell=body,detail=shell) {
  const layers=[...new Set([body,shell,detail])]
  for(const layer of layers) layer.bend=sheen
  profiles[kind](body,shell,detail)
  for(const layer of layers) layer.bend=0
}
