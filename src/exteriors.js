// Outdoor details are anchored to existing structures or beyond the rail.
// Leave the aisles, pickup silhouettes and entry points open.
const { PI, sin, cos } = Math
const steel='#526675', ink='#384656', chalk='#ebede4', amber='#dda758', zinc='#94a8b1'
const leaf=['#426968','#557868','#739375','#739280','#9aa764','#b1b776']

// Paint the wear directly into the deck's albedo so it catches the same
// reflections and shadows as the slabs beneath it.
export function deckWear(ctx,index,rand) {
  const marks=index===0 ? [[-6,6],[-3,-2],[4,-2],[7,-9],[-6,0],[6,0]] :
    index===1 ? [[-4,8],[4,8],[-6,2],[6,2],[2,-3],[-3,-3],[0,11],[6,-8],[-6,-8]] :
      [[-5,4],[5,4],[-3,-2],[3,-2],[-9,0],[9,0],[2,7],[-2,7]]
  for(const [x,z] of marks) {
    for(let i=0;i<58;i++) {
      ctx.save()
      const a=rand()*PI*2, r=.42+rand()**1.5*2.55
      ctx.translate(x+r*cos(a),z+r*sin(a))
      ctx.rotate(a*4)
      if(index===0) {
        ctx.fillStyle=rand()>.5 ? '#616837ae' : '#a26c3cbe'
        ctx.beginPath()
        ctx.ellipse(0,0,.012+rand()*.025,.06*rand()+.017,0,0,2*PI)
        ctx.fill()
      } else {
        ctx.fillStyle=rand()>.5 ? '#42485941' : '#f4ebe980'
        ctx.fillRect(0,0,.01+rand()*.08,.03+rand()*.024)
      }
      ctx.restore()
    }
  }
  if(index===1) {
    for (const s of [-1,1]) {
      ctx.fillStyle='#e6be60'
      ctx.fillRect(s*9.34-.25,-15,.5,30)
      for(let z=-15;z<15;z+=.083) for(let j=-2;j<=2;j++){
        const x=s*9.34+j*.082
        ctx.fillStyle='#a07e47'
        ctx.fillRect(x,z,.04,.04)
        ctx.fillStyle='#ffe59c'
        ctx.fillRect(x-.008,z-.008,.036,.029)
      }
    }
    ctx.fillStyle='#69779466'
    ctx.fillRect(-6.5,7.08,13,1.8)
  }
  if(index===2) {
    for(const s of [-1,1]){
      ctx.save()
      ctx.translate(s*3.1,0)
      ctx.rotate(.14)
      for(let j=-63;j<=63;j++) {
        ctx.fillStyle='#4c465921'
        for(const side of [-1,1]) {
          ctx.fillRect(side*.84-.1,j*.194,.2,.12)
          ctx.fillRect(side*.84-.12,j*.194,.24,.035)
        }
      }
      ctx.fillStyle='#f2b745aa'
      ctx.fillRect(-.026,-12,.052,24)
      ctx.restore()
    }
  }
}

function beds(b,rand,width) {
  b.box(0,.26,0,width,.49,.7,'#97765d',.03,.95)
  b.box(0,.522,0,width,.06,.73,'#c29c77',.016)
  b.box(0,.544,0,width-.08,.042,.63,'#524b41')
  for(let j=0;j<3;j++) b.panel(0,.13+.127*j,.354,width-.035,.013,'#775d52')
  for(const s of [-1,1]) b.box(s*(width*.5-.096),.27,0,.072,.54,.72,steel)
  // Tufts grow in clumps, each blade with a bright tip and shaded root.
  for(let i=0;i<width*12;i++) {
    const x=(rand()-.5)*(width-.16), z=(rand()-.5)*.57
    const h=.24+rand()*.39
    for(let j=0;j<9;j++) {
      const a=rand()*2*PI, r=.06+rand()*.31, y=.5+h*(1.15-r*1.54)
      const dx=cos(a)*r, dz=sin(a)*r, w=.019+rand()*.046
      const l=sin(a)*w, m=-cos(a)*w
      const tip=[x+dx,y,z+dz], root=[x,.5,z]
      const mid=[x+dx*.38,y*.71+.216,z+dz*.38]
      const color=leaf[Math.floor(rand()*leaf.length)]
      b.face([root,[mid[0]+l,mid[1],mid[2]+m],tip],color,1.39,.54)
      b.face([root,[mid[0]-l,mid[1],mid[2]-m],tip],color,1.06,.56)
    }
    if(i%3===0) {
      const y=.72+h
      b.bar(x,.54,x+.08,y,z,.014,0,'#769564')
      b.box(x+.08,y,z,.084,.059,.081,i%2 ? '#eec06a' : '#ebe4c8',.024,.75)
    }
  }
}

function garden(b,rand) {
  for (const s of [-1,1]) {
    // Timber garden parapets run all the way around the planting terrace.
    for(const z of [-10.5,-6.5,-2.5,1.5,5.5,9.5]) {
      b.at(s*11.46,.32,z,-s*PI/2,()=>beds(b,rand,3.92))
    }
    for(const x of [2.04,6.09]) b.at(s*x,.32,-13.49,0,()=>beds(b,rand,4))
    for (const x of [-7.5,7.5]) b.at(x,0,.4+s*1.04,0,()=>{
      if (x*s>0) return
      // Wall baskets hang below the service numbers and above the kick plate.
      b.at(0,.42,-s*.101,s>0 ? 0 : PI,()=>beds(b,rand,1.75))
      for(const dx of [-.69,.69]) {
        b.box(dx,.345,s*.072,.064,.18,.37,steel)
        b.box(dx,.208,0,.062,.33,.096,steel)
      }
    })
    // Retrofitted shade frames and trellises on the far terrace.
    if(s>0) b.at(s*8.6,0,-14.38,0,()=>{
      for(const dx of [-2.36,2.36]) {
        b.box(dx,1.91,0,.12,3.85,.14,steel)
        b.bar(dx,2.92,dx-Math.sign(dx)*.77,3.6,.05,.088,.09,steel)
      }
      b.box(0,3.67,0,5.42,.16,.14,'#ac8461')
      for(let j=-7;j<=7;j++) b.box(j*.35,3.8,0,.17,.11,2.9,'#c3a380')
      for(let x=-2;x<=2;x++) b.box(x,1.3,0,.052,2.6,.052,steel)
      for(let j=0;j<7;j++) b.box(0,.64+j*.27,0,4.77,.042,.042,steel)
    })
    if(s>0) b.at(7.5,4.62,.4,0,()=>beds(b,rand,1.79))
  }
  // Ceramic sockets along the light cable over the main aisle.
  const z=.45
  const h=x=>4.64-.92*(1-(x/7.5)**2)
  for(let i=0;i<26;i++){
    const x=-7.5+i*15/26, end=x+15/26
    b.bar(x,h(x),end,h(end),z,.024,0,ink)
    b.box(x,h(x)-.069,z,.058,.155,.058,steel,.01)
    b.box(x,h(x)-.17,z,.097,.118,.097,'#ffda84',.034,.71)
    b.box(x-.009,h(x)-.17,z+.035,.057,.071,.048,'#fffbe3',.022)
  }
  // Coiled hose and a short loop on the wall, with a brass tap.
  b.at(7.5,0,1.424,0,()=>{
    b.box(-.17,1.11,0,1.05,.161,.136,steel)
    for(let i=0;i<6;i++) b.ring(-.201,1.041,.09+.012*i,.532-.046*i,.041,
      i%2?'#457972':'#386863',42)
    b.bar(-.68,.901,-.56,.224,.117,.055,.05,'#376763')
    b.ring(-.38,.225,.118,.212,.049,'#376763',16,PI,2*PI)
    b.bar(-.193,.228,-.11,.837,.143,.046,.05,'#42736a')
    b.box(-.11,.774,.16,.091,.154,.133,amber,.017)
    b.box(.357,1.14,.139,.1,.29,.226,amber,.026)
    b.box(.357,1.303,.161,.251,.067,.083,steel,.016)
  })
  // Three weathered seedling pots at the back of the service bench.
  for(let i=0;i<3;i++) b.at(3.71+i*.345,1.071,-2.69,.128*i,()=>{
    const y=.294-i*.032
    b.box(0,y/2,0,.215,y,.215,'#ae7655',.062,1.2)
    b.box(0,y,0,.28,.06,.28,'#cd9875',.075)
    b.box(0,y+.03,0,.222,.012,.222,'#50483d',.071)
    b.bar(0,y,.054,y+.32,0,.014,0,'#85a369')
    b.face([[.021,y+.102,0],[.132,y+.236,.09],[.067,y+.226,.028]],leaf[i])
  })
  // A gardener's folded daily and empty seed packets.
  newspaper(b,-5.51,1.075,6.99,.08,.41)
  newspaper(b,-2.79,.002,6.17,.37,.4)
  for(let i=0;i<6;i++) b.at(2.21+rand()*.86,0,5.1+rand()*1.21,rand()*PI,()=>{
    b.box(0,.012,0,.081,.009,.124,i%2?chalk:'#a09863')
    b.box(0,.018,0,.071,.005,.036,'#62856e')
  })
}

function station(b,rand) {
  for(const [x,z] of [[-2.88,8.17],[2.53,8.21],[-1.41,5.36],[4.6,-4.55],[-6.47,-6.92],[7.8,3.41]]) {
    newspaper(b,x,.002,z,rand()*PI,.412)
    newspaper(b,x+.17,.021,z-.193,rand()*PI,.391)
    for(let j=0;j<5;j++) b.at(x-.7+rand()*1.31,0,z-.7+rand()*1.48,rand()*PI,()=>{
      b.box(0,.008,0,.11,.007,.076,amber)
      b.box(0,.014,0,.091,.004,.023,ink)
    })
  }
  const green='#43716e'
  for(const s of [-1,1]) {
    const x=s*4.4
    // The canopy's side rails step down onto the second pair of columns.
    b.box(x,4.16,3.56,.196,.37,12.36,green)
    b.bar(x,4.16,2.4*s,3.56,-2.475,.219,.21,green)
    b.bar(x,4.16,2.4*s,4.16,-2.475,.146,.18,green)
    b.bar(2.4*s,4.16,2.4*s,3.56,-2.475,.139,.19,green)
    b.box(x,4.343,3.56,.33,.062,12.36,steel)
    b.box(x,3.96,3.56,.35,.064,12.36,green)
    for(let i=-7;i<=7;i++) b.box(x+.315,3.85,3.56+i*.8,.061,.08,.77,chalk)
    b.at(x,0,8,-s*PI/2,()=>{
      if(s===1) return
      // Layered schedules and taped notices below the station bands.
      const z=.867
      b.box(-.09,.939,z,.95,.984,.061,steel,.014)
      b.panel(-.09,.939,z+.035,.883,.927,'#e2dccb')
      b.panel(-.09,1.331,z+.036,.879,.14,'#376489')
      for(let j=0;j<11;j++){
        b.panel(-.163,.554+j*.063,z+.038,.63-rand()*.21,.021,steel)
        b.panel(.226,.554+j*.063,z+.038,.123,.024,green)
      }
      b.panel(.504,.955,z,.195,.284,amber)
      b.panel(.51,1.036,z+.004,.18,.03,ink)
      b.box(.675,1.53,z,.052,3.03,.066,green)
      for(let j=0;j<14;j++) b.box(.675,.09+j*.21,z+.04,.062,.035,.042,zinc,.013)
    })
    b.at(s*2.4,0,-3,0,()=>{
      b.box(0,1.1,.716,1.13,.661,.07,green)
      b.panel(0,1.1,.754,1.034,.569,chalk)
      for(let j=0;j<7;j++) b.bar(-.45+j*.133,.87,-.29+j*.133,1.31,.761,.037,0,j%2 ? green : amber)
    })
  }
  // An abandoned roller case with a luggage tag under the poster.
  b.at(3.414,0,7.78,-1.42,()=>{
    for(const i of [-1,1]) {
      b.box(.212*i,.061,0,.061,.11,.086,ink,.02)
      b.box(.079*i,.78,0,.027,.561,.027,steel)
    }
    b.box(0,.421,0,.538,.71,.313,'#658d92',.067)
    b.box(0,.427,.068,.549,.72,.034,ink,.014)
    for(let j=-2;j<=2;j++) b.box(j*.089,.416,.163,.019,.583,.019,'#40636d')
    b.box(0,1.062,0,.22,.048,.044,ink,.014)
    b.bar(-.083,1.051,-.144,.949,.061,.023,.012,ink)
    b.box(-.144,.914,.05,.08,.151,.015,amber)
    b.box(-.145,.914,.066,.061,.109,.008,chalk)
  })
  // The station canopy sits just above the beams with daylight slots.
  for(let i=-6;i<=6;i++) {
    b.box(i*.997,4.52,7.84,.98,.119,3.64,i%2 ? '#749091' : '#64918b')
    b.box(i*.997-.49,4.42,7.84,.062,.144,3.65,green)
  }
  for(const z of [6.22,9.44]){
    b.box(0,4.234,z,13.1,.27,.19,green)
    b.box(0,4.071,z,13.1,.063,.247,steel)
    b.box(0,4.382,z,13.1,.064,.247,zinc)
    for(const s of [-1,1]) {
      b.bar(4.4*s,3.29,2.83*s,4.067,z,.149,.12,green)
      b.box(3.14*s,4.009,z,1.97,.075,.129,'#ffefd7')
    }
  }
  for(let i=0;i<2;i++){
    const z=i ? -3 : 8
    const x=i ? 2.4 : 4.4
    const y=i ? 3.56 : 4.29
    b.box(0,y,z,2*x,.32,.21,green)
    if(!i) for(const s of [-1,1]) b.box(s*1.12,3.91,7.84,.064,.71,.06,steel)
  }
}

function works(b,rand) {
  // One run of shuttering has been stripped. The timber braces across
  // the aisle are still standing. There is a folded work light opposite.
  b.at(4.7,0,4.2,-PI/2,()=>{
    for(let i=0;i<4;i++) b.box(.633+i*.076,1.77,.972,.042,3.54,.049,steel)
    b.box(-.17,2.23,1.014,1.08,.875,.148,'#3f4752',.037)
    b.panel(-.17,2.23,1.095,1.028,.825,'#f3bc56')
    b.panel(-.17,2.23,1.099,.876,.704,'#eae2d0')
    for(let i=0;i<4;i++) {
      const x=-.427+i*.176
      b.box(x,2.23,1.109,.153,.641,.019,'#fff2d9')
    }
    b.bar(-.57,1.792,-.56,.334,1.013,.048,.057,ink)
    b.bar(-.56,.334,-.142,.184,1.013,.043,.057,ink)
    b.bar(-.142,.184,.68,.446,1.013,.043,.057,ink)
  })
  // Tied lengths of steel on timber spacers.
  for (const x of [-3.96,3.96]) b.at(x,0,-2.53,PI/2,()=>{
    for(let j=0;j<6;j++) b.box((j-2.5)*.053,1.144,0,.05,.05,1.12,steel,.015)
    for (const y of [-.394,.394]) {
      b.box(0,1.091,y,.47,.076,.082,'#c09972')
      b.box(0,1.164,y,.344,.089,.047,amber)
    }
  })
  for(let i=-9;i<9;i++){
    const h=x=>4.29-.88*(1-(x/9)**2)
    b.bar(i,h(i),i+1,h(i+1),-.41,.03,0,steel)
  }
  for(const s of [-1,1]) for(let j=0;j<13;j++) {
    const x=s*(3.45+rand()*.33), z=3.2+rand()*2.3
    b.at(x,0,z,rand()*PI,()=>b.box(0,.029,0,.057+rand()*.13,.029+rand()*.036,.089,
      j%2?'#868385':'#b09778',.014,.63))
  }
  const wood='#c39a72', rust='#935f43'
  for(const s of [-1,1]) {
    for(const [x,z,h] of [[4.7,4.2,4.6],[9,-.5,5.2],[5.9,-8.2,3.6]]) b.at(s*x,h,z,0,()=>{
      for(let i=-2;i<=2;i++) for (const sign of [-1,1]) {
        const y=1.07+rand()*.38
        b.box(i*.32,y/2,sign*.63,.042,y,.042,rust)
        b.box(i*.32,y,sign*.63,.085,.082,.085,amber)
      }
      for(let j=0;j<4;j++) for (const sign of [-1,1]) {
        b.box(0,.19+j*.248,.63*sign,1.39,.027,.028,steel)
        b.box(.66*sign,.19+j*.248,0,.028,.027,1.36,steel)
      }
    })
    if(s<0) b.at(s*4.7,0,4.2,-s*PI/2,()=>{
      for(let j=-3;j<=3;j++){
        b.box(j*.249,2.25,.988,.24,4.49,.067,j%2 ? wood : '#b78b67')
        for(let k=0;k<3;k++) b.panel(j*.249-.061+rand()*.122,2.1,1.023,.007,1+rand()*2,'#866350')
      }
      for (const dx of [-.79,.75]) b.box(dx,2.3,1.05,.091,4.6,.079,steel)
      for (const y of [.23,2.17,4.26]){
        b.box(0,y,1.053,1.84,.08,.077,zinc)
        for (const dx of [-.79,.75]) b.box(dx,y,1.115,.183,.127,.068,rust)
      }
      b.bar(-.75,.32,.73,2.1,1.09,.121,.065,wood)
      b.bar(.73,2.24,-.75,4.17,1.09,.121,.065,wood)
    })
    for(const z of [-8,-3,2,7]) b.at(s*13.34,.32,z,-s*PI/2,()=>{
      for(let i=-2;i<=2;i++) b.box(i,1.05,0,.98,2.12,.086,i%2 ? '#758b9e' : '#8195a4')
      for(const x of [-2.51,2.51]) b.box(x,1.12,0,.08,2.24,.14,steel)
      b.box(0,2.12,.02,5.03,.093,.12,amber)
    })
    for (let i=0;i<2;i++) b.at(s*(3.3+i*6.29),.31,-12.72,0,()=>{
      for(let j=0;j<7;j++) {
        const y=.13+j*.185
        b.box(0,y,0,5.35,.15,1.02,wood)
        for (let k=-2;k<=2;k++) b.panel(k*1.037,y,.516,1.03,.123,'#dbb992')
      }
      for(const x of [-1.84,1.84]) b.box(x,.644,0,.073,1.34,1.06,ink)
    })
  }
  b.box(0,4.66,4.24,11.65,.29,.31,wood)
  b.box(0,4.5,4.24,11.68,.046,.34,rust)
  for(let j=-7;j<=7;j++) b.box(j*.72,4.899,4.24,.138,.21,2.49,wood)
}

// Blankets of print would compete with the target. Leave only a couple
// of slanted, folded papers at each stop and let the wind lift the rest.
function newspaper(b,x,y,z,a,w) {
  b.at(x,y,z,a,()=>{
    b.box(0,.008,0,w,.012,w*.72,'#e1e0ce')
    b.box(-.17*w,.016,-.25*w,.56*w,.004,.084*w,'#50677a')
    b.box(.237*w,.016,.013*w,.29*w,.004,.35*w,'#839495')
    for(let j=0;j<5;j++) b.box(-.196*w,.016,w*(-.11+.083*j),w*(j===4?.29:.42),.004,w*.028,'#707a83')
    b.box(-.086*w,.016,0,.019*w,.006,w*.72,'#faf6f1')
  })
}

// Wind-blown leaves, receipts or site pennants all fit in one dynamic
// batch. The trailing corner lags the leading edge through each gust.
function wind(parent,index,rand,animate,b) {
  const flags=index===2
  const pieces=[]
  for(let i=0;i<(flags?19:23);i++){
    const x=flags ? (i-9)*.95 : 0
    const y=flags ? 4.29-.88*(1-(x/9)**2) : 0
    const w=flags ? .153 : index===1 ? .074 : .043
    const z=flags ? -.41 : i*.995-11.21
    const t=rand()*PI*2
    pieces.push({x,y,z,w,t})
    if(flags) b.face([[-w,0,0],[w,0,0],[0,-.39,0]],i%2 ? '#ce9152' : '#ffe49a')
    else b.face([[-w,0,0],[0,0,-w*1.43],[w,0,0],[0,0,w*1.43]],index ? chalk : leaf[i%6])
  }
  const mesh=b.mesh(parent)
  mesh.frustumCulled=false
  const attr=mesh.geometry.attributes.position
  animate.push(time=>{
    let j=0
    for(const piece of pieces){
      const {w,z,t}=piece
      const phase=time*2.78+t
      if(flags) {
        const {x,y}=piece
        attr.setXYZ(j++,x-w,y,z)
        attr.setXYZ(j++,x+w,y,z)
        attr.setXYZ(j++,x+.1+.073*sin(phase),y-.33-.056*sin(phase),z+.159*cos(phase))
      } else {
        const x=(t*18+time*(1.13+t*.07))%24-12
        const y=.09+.25*Math.max(0,sin(phase))**3
        const a=cos(phase)*w,c=sin(phase)*w
        attr.setXYZ(j++,x-a,y,z-c)
        attr.setXYZ(j++,x+c*1.32,y-.025,z-a*1.32)
        attr.setXYZ(j++,x+a,y,z+c)
        attr.setXYZ(j++,x-c*1.32,y+.067*cos(phase*2),z+a*1.32)
      }
    }
    attr.needsUpdate=true
  })
}

function shelterSign(parent,b,drawSign) {
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.canvas.width=1100
  ctx.canvas.height=128
  ctx.fillStyle='#243345'
  ctx.fillRect(0,0,1100,128)
  ctx.fillStyle='#6ba0c2'
  ctx.beginPath()
  ctx.arc(84,64,47,0,2*PI)
  ctx.fill()
  ctx.fillStyle='#fffced'
  ctx.font='bold 68px sans-serif'
  ctx.fillText('C',58,88)
  ctx.font='bold 63px monospace'
  ctx.fillStyle='#ffce87'
  ctx.fillText('Canal St Local',185,86)
  ctx.fillText('3 min',863,86)
  b.box(0,3.389,7.84,3.1,.389,.17,ink)
  drawSign(parent,ctx,0,3.389,7.929,3.05,.356)
}

export function exterior(parent,b,index,rand,animate,drawSign,Masonry) {
  const build=[garden,station,works][index]
  build(b,rand)
  wind(parent,index,rand,animate,new Masonry())

  if (index===1) {
    shelterSign(parent,b,drawSign)
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.canvas.width=450
    ctx.canvas.height=500
    ctx.fillStyle='#365770'
    ctx.fillRect(0,0,450,500)
    ctx.fillStyle='#e8aa63'
    ctx.beginPath()
    ctx.arc(276,271,137,0,2*PI)
    ctx.fill()
    ctx.fillStyle='#f8edc8'
    ctx.font='bold 74px sans-serif'
    ctx.fillText('NIGHT',23,85)
    ctx.fillText('JAZZ',23,152)
    ctx.fillStyle='#24364d'
    for(let i=0;i<13;i++) {
      const h=90+rand()*155
      ctx.fillRect(i*39,500-h,37,h)
    }
    ctx.fillStyle='#ffde96'
    ctx.font='bold 31px sans-serif'
    ctx.fillText('AUG 21   /   PIER 8',35,466)
    b.box(3.525,.93,8.182,.078,1.041,.947,ink)
    drawSign(parent,ctx,3.482,.93,8.182,.89,.988,-PI/2)
  }
}
