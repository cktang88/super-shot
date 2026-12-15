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
    const thick=(.015+random()*.125)*(1-1.82*Math.abs(edge))
    const start=t-.12, end=Math.min(.95+random()*.11,start+len)
    const slope=edge*.24+random()*.145
    ctx.globalAlpha=.56+random()*.44
    ctx.beginPath()
    ctx.moveTo(start,edge)
    ctx.lineTo(start+len*.17,edge-thick*.65)
    ctx.lineTo(start+len*.34,edge-thick-.04)
    ctx.lineTo(end,edge+slope)
    ctx.lineTo(start+len*.24,edge+thick*.34)
    ctx.fill()
  }
  // The paper shows through the dry side of each brush mark.
  ctx.fillStyle='#efefef'
  for (let i=0;i<14;i++) {
    const t=(i*7%13)/13
    const start=t*.53+.23, y=(i%3-1)*.29+t*.18
    ctx.beginPath()
    ctx.moveTo(start,y)
    ctx.lineTo(start+.27,y-.086)
    ctx.lineTo(start+.13,y-.059-.025*t)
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
      const y=base-height, value=144-12*layer+rand()*10
      const face=gray(value), shadow=gray(value-24), lit=gray(value+40)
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
  const fade=ctx.createLinearGradient(0,base-88,0,base+3)
  fade.addColorStop(0,'#e5e5e500')
  fade.addColorStop(1,'#e5e5e5')
  ctx.fillStyle=fade
  ctx.fillRect(0,base-88,w,h)
}

export function printSky(ctx,index,rand,composition=compositions[index]) {
  const {width:w,height:h}=ctx.canvas
  const {x,y,radius,horizonDrop=0}=composition
  const s=w/TAU
  const u=dx=>w*.5-atan(dx)*s
  const v=(dx,dy)=>h*.5-atan(dy/hypot(1,dx))*s
  ctx.fillStyle='#efefef'
  ctx.fillRect(0,0,w,h)
  ctx.fillStyle=ink
  ctx.beginPath()
  for(let i=0;i<164;i++) {
    const a=TAU*i/164
    const dx=x+cos(a)*radius, dy=y+sin(a)*radius
    ctx.lineTo(u(dx),v(dx,dy))
  }
  ctx.closePath()
  ctx.fill()
  // The sky's U coordinate runs from screen right to left.
  gust(ctx,rand,u(.82),v(.82,.592),319,.30,29)
  gust(ctx,rand,u(-.452),v(-.452,.62),222,.55,28)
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
    box(0,center,0,width,height,width,'#969696')
    box(0,top-.03,0,width+.2,.19,width+.2,'#eeeeee')
    box(0,top-.32,0,width+.14,.17,width+.14,'#464646')
    for(let side=0;side<4;side++) b.at(0,0,0,side*PI/2,()=>{
      const pitch=(width-.52)/bays
      const panel=(x,y,z,w,h,color)=>b.panel(x*scale,y*scale,z*scale,w*scale,h*scale,color)
      for(let i=0;i<bays;i++) {
        const x=-half+.26+pitch*(i+.5)
        const wall=side%2
        panel(x,center-.1,half+.018,pitch*.73,height-.47,wall ? '#9a9a9a' : '#525252')
        panel(x-pitch*.36,center,half+.026,pitch*.18,height,'#e2e2e2')
        for(let y=top-1.21;y>bottom;y-=1.19) {
          panel(x,y,half+.036,pitch*.82,.22,wall ? '#e4e4e4' : '#a6a6a6')
        }
      }
      for(const k of [-1,1]) {
        const x=k*(half-.135)
        panel(x,center,half+.065,.28,height,'#eeeeee')
        panel(x-k*.174,center,half+.076,.105,height,'#565656')
      }
    })
  }
  tier(-20,0,9.2,9)
  tier(0,3.34,7.3,7)
  tier(3.34,6.95,5.84,5)
  tier(6.95,10.15,4.12,3)
  tier(10.15,12.6,2.7,2)
  box(0,14.27,0,1.13,3.34,1.13,'#c8c8c8')
  box(0,15.85,0,1.36,.21,1.36,'#eeeeee')
  box(0,16.21,0,.84,.62,.84,'#777777')
  box(0,17.26,0,.44,1.59,.44,'#dfdfdf')
  box(0,19.88,0,.32,3.74,.32,'#e9e9e9')
}
