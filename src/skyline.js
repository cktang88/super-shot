// Coordinates are measured on a plane one unit in front of the eye. This
// keeps the eclipse circular in the opening shot even near the top of frame.
const { atan, cos, sin, hypot, PI } = Math
const TAU = PI*2
const compositions = [
  {x:.165,y:.513,radius:.258},
  {x:.313,y:.43,radius:.218},
  {x:-.173,y:.427,radius:.228},
]
const ink = '#0a0a0a'
const gray = n => 'rgb('+[n,n,n].join(',')+')'

// Multiple underloaded nibs follow the same gesture. The ends separate into
// fine broken hairs. Paint once when the scene loads so no flecks shimmer.
function gust(ctx,random,x,y,width,angle,weight) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(angle)
  ctx.scale(width,weight)
  ctx.fillStyle = ink
  for (let i=0;i<57;i++) {
    const edge=random()-.5
    const t=random()*.6+Math.abs(edge)*.25
    const len=(.25+random()*.63)*(1-.85*Math.abs(edge))
    const thick=(.011+random()*.114)*(1-1.72*Math.abs(edge))
    const start=t-.12, end=Math.min(.95+random()*.11,start+len)
    const slope=edge*.37+random()*.28
    ctx.globalAlpha=.56+random()*.44
    ctx.beginPath()
    ctx.moveTo(start,edge)
    ctx.lineTo(start+len*.17,edge-thick*.65)
    ctx.lineTo(start+len*.34,edge-thick-.04)
    // Tear the wet pool into pointed, broken bristles.
    ctx.lineTo(start+len*.56,edge-thick*.51+slope*.4)
    ctx.lineTo(start+len*.53,edge-thick*.14+slope*.39)
    ctx.lineTo(end,edge+slope)
    ctx.lineTo(start+len*.4,edge+slope*.23)
    ctx.lineTo(start+len*.69,edge+slope*.69+thick*.19)
    ctx.lineTo(start+len*.24,edge+thick*.34)
    ctx.fill()
  }
  // Trace the ragged ends and the skips between hairs separately. This
  // deterministic scatter leaves the building and set dressing seeds intact.
  for (let i=1;i<126;i++) {
    const t=sin(i*7.3)*.5+.5
    const start=cos(i*11.62)*.47+.41
    const dry=i%4!==0
    const y=sin(i*32.1)*(dry ? .51 : .76)
    const length=.037+.24*t, thick=.014+.052*(1-t)
    ctx.fillStyle=dry?'#efefef':ink
    ctx.globalAlpha=.35+t*.65
    ctx.beginPath()
    ctx.moveTo(start,y)
    ctx.lineTo(start+length,y-.143)
    ctx.lineTo(start+length*.34,y-.049-thick)
    ctx.fill()
  }
  ctx.restore()
}

function horizon(ctx,rand,w,h) {
  const base=h*.5
  // Three rooflines, with steadily darker, wider window bays at each depth.
  for(let layer=0;layer<3;layer++) {
    const step=2.9+.55*layer
    let x=-8
    while(x<w) {
      const count=4+Math.floor(rand()*6)
      const width=step*count, ledge=step*.73
      const height=(60+rand()*100+rand()**4*53)*(1-.17*layer)
      const y=base-height, value=153-10*layer+rand()*12
      const face=gray(value), shadow=gray(value-18), lit=gray(value+27)
      ctx.fillStyle=shadow
      ctx.fillRect(x,y,width,height+5)
      ctx.fillRect(x+ledge,y-7,width*.51,8)
      if (rand()>.55) {
        ctx.fillRect(x+width*.33,y-12,width*.32,14)
        ctx.fillRect(x+width*.47,y-12-rand()*25,.98,32)
      }
      ctx.fillStyle=face
      ctx.fillRect(x+width*.24,y,width*.76,height+5)
      ctx.fillStyle=lit
      ctx.fillRect(x+width*.23,y,1,height)
      ctx.fillRect(x+1,y,width-1,.94)
      if (layer>0) {
        for(let i=0;i<count;i++) {
          const col=x+i*step
          ctx.fillStyle=i%3===0 ? lit : shadow
          ctx.fillRect(col,y,.83,height)
          for(let row=y+step;row<base;row+=step*1.42) {
            if(rand()>.69) continue
            ctx.fillStyle=rand()>.59 ? lit : shadow
            ctx.fillRect(col+1,row,step*.52,step*.73)
          }
        }
      }
      x+=width+rand()*9
    }
  }
  const fade=ctx.createLinearGradient(0,base-130,0,base+3)
  fade.addColorStop(0,'#e5e5e500')
  fade.addColorStop(1,'#e5e5e5')
  ctx.fillStyle=fade
  ctx.fillRect(0,base-130,w,h)
}

export function printSky(ctx,index,rand,composition=compositions[index]) {
  const {width:w,height:h}=ctx.canvas
  const {x,y,radius,horizonDrop=0}=composition
  const s=w/TAU
  const u=dx=>w*.5-atan(dx)*s
  const v=(dx,dy)=>h*.5-atan(dy/hypot(1,dx))*s
  ctx.fillStyle='#efefef'
  ctx.fillRect(0,0,w,h)
  // The sky's U coordinate runs from screen right to left.
  gust(ctx,rand,u(.82),v(.82,.592),320,.30,30)
  gust(ctx,rand,u(-.452),v(-.452,.61),218,.55,26)
  ctx.fillStyle=ink
  ctx.beginPath()
  for(let i=0;i<164;i++) {
    const a=TAU*i/164
    const dx=x+cos(a)*radius, dy=y+sin(a)*radius
    ctx.lineTo(u(dx),v(dx,dy))
  }
  ctx.closePath()
  ctx.fill()
  for(let j=0;j<23;j++) {
    const x=rand()*w
    if(Math.abs(x-w*.5)<700) continue
    gust(ctx,rand,x,422+rand()*332,133+rand()*282,.23+rand()*.19,9+rand()*24)
  }
  ctx.save()
  ctx.translate(0,horizonDrop)
  horizon(ctx,rand,w,h)
  ctx.restore()
}

// This is a separate batch from the nearer curtain walls. Keep the bright
// fluting on the dark side of the tower legible against the eclipse.
export function spire(b,scale=1) {
  const box=(x,y,z,w,h,d,tint)=>b.box(x*scale,y*scale,z*scale,w*scale,h*scale,d*scale,tint)
  function tier(bottom,top,width,bays) {
    const half=width/2
    const height=top-bottom
    const center=bottom+height*.5
    box(0,center,0,width,height,width,'#bdbdbd')
    box(0,top-.03,0,width+.2,.19,width+.2,'#eeeeee')
    box(0,top-.32,0,width+.14,.12,width+.14,'#686868')
    for(let side=0;side<4;side++) b.at(0,0,0,side*PI/2,()=>{
      const pitch=(width-.52)/bays
      const panel=(x,y,z,w,h,color)=>b.panel(x*scale,y*scale,z*scale,w*scale,h*scale,color)
      for(let i=0;i<bays;i++) {
        const x=-half+.26+pitch*(i+.5)
        const wall=side%2
        panel(x,center-.1,half+.018,pitch*.73,height-.47,wall ? '#ababab' : '#8e8e8e')
        panel(x-pitch*.36,center,half+.026,pitch*.16,height,'#cecece')
        for(let y=top-1.21;y>bottom;y-=1.19) {
          panel(x,y,half+.036,pitch*.82,.16,wall ? '#c8c8c8' : '#a3a3a3')
        }
      }
      for(const k of [-1,1]) {
        const x=k*(half-.135)
        panel(x,center,half+.065,.28,height,'#eeeeee')
        panel(x-k*.174,center,half+.076,.105,height,'#565656')
      }
    })
  }
  tier(-20,3.75,8.44,11)
  tier(3.75,6.45,6.98,9)
  tier(6.45,9.72,5.76,7)
  tier(9.72,11.57,3.93,5)
  tier(11.57,12.6,2.7,3)
  box(0,14.27,0,1.38,3.34,1.38,'#b5b5b5')
  box(0,13.37,0,1.98,1.54,1.98,'#989898')
  box(0,14.04,0,2.14,.18,2.14,'#dfdfdf')
  box(0,15.85,0,1.36,.21,1.36,'#eeeeee')
  box(0,16.21,0,.84,.62,.84,'#777777')
  box(0,17.26,0,.44,1.59,.44,'#dfdfdf')
  box(0,19.88,0,.24,3.74,.24,'#e9e9e9')
}
