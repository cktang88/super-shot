// Night Mail runs along an elevated approach above a street of old lofts,
// factories and railway sheds. All three planes move on the simulation clock.
import * as T from 'three/webgpu'
import { mix, output, positionView, smoothstep, vec3, vec4 } from 'three/tsl'
import { Masonry, paint, paper, randomGenerator, wash } from './kit.js'
import { printSky } from '../skyline.js'

const ink='#39404a', steel='#586373', zinc='#b5bbbe', limestone='#deded8', chalk='#fffef9'
const sides=[-1,1], half=Math.PI/2
const span=24, blocks=8, period=span*blocks
const street=-9.6

// One cell is a whole storey of a single bay, about three metres square.
// Soot stripes, mortar, reflected skylines, drawn blinds and interior light
// vary per bay. Mips filter the small pane divisions at grazing angles.
function windows() {
  const c=paper(2048,1024), rand=randomGenerator(17636)
  for(let kind=0;kind<4;kind++) for(let column=0;column<8;column++) {
    c.save()
    c.translate(column*256,kind*256)
    c.beginPath()
    c.rect(0,0,256,256)
    c.clip()
    const stone=kind===1, mill=kind===2, tower=kind===3
    c.fillStyle=wash(c,['#655d54','#999791','#c0b8a3','#a29386'],0,0,0,256)
    c.fillRect(0,0,256,256)
    for(let i=0;i<32;i++) {
      for(let j=-1;j<13;j++) {
        c.fillStyle=rand()<.57?'#312f3540':'#fef4df32'
        c.fillRect(j*22+i%2*11,i*8,20,7)
      }
    }
    const count=stone?2:1
    for(let n=0;n<count;n++) {
      const w=stone?77:mill?211:tower?236:157
      const x=128-w/2+(stone?(n-.5)*108:0)
      const y=mill?65:tower?17:49
      const h=mill?152:tower?218:167
      c.fillStyle='#292a2f6f'
      c.fillRect(x+7,y+7,w+15,h+10)
      c.fillStyle=stone?'#e2d6c6':'#736854'
      c.fillRect(x-7,y-7,w+14,h+15)
      if(!kind) {
        // Segmental arch and radiating brick voussoirs.
        c.save()
        c.beginPath()
        c.arc(128,y+138,169,-2.1,-1.04)
        c.strokeStyle='#584e48'
        c.lineWidth=19
        c.stroke()
        c.setLineDash([6,1.5])
        c.strokeStyle='#c7b6a1'
        c.stroke()
        c.restore()
        c.beginPath()
        c.moveTo(x,y+25)
        c.quadraticCurveTo(128,y-50,x+w,y+25)
        c.lineTo(x+w,y+36)
        c.lineTo(x,y+36)
        c.fillStyle='#26272c'
        c.fill()
      }
      c.fillStyle='#292c32'
      c.fillRect(x,y+(!kind?9:0),w,h-(!kind?9:0))
      const sx=x+9, sy=y+10
      const sun=rand()<.27
      c.fillStyle=wash(c,sun?['#d0c3ac','#fff6dc','#9c9080']:['#425160','#a6a6a2','#484850'],0,sy,0,h-17)
      c.fillRect(sx,sy,w-16,h-18)
      for(let k=0;k<4;k++){
        c.fillStyle=rand()>.7?'#22242998':'#292a3391'
        const a=h*(.22+rand()*.45)
        c.fillRect(sx+(w-16)*k/4,sy+h-18-a,(w-16)/4,a)
      }
      if(!kind || tower || rand()>.35) {
        c.fillStyle=rand()>.45?'#e2dbc4bf':'#202430a9'
        c.beginPath()
        c.moveTo(sx,sy+h*.29)
        c.lineTo(x+w-7,sy+h*.04)
        c.lineTo(x+w-7,sy+h*.22)
        c.lineTo(sx,sy+h*.47)
        c.fill()
      }
      if(stone || rand()>.55) {
        const length=8+rand()**1.8*(h-32)
        c.fillStyle=rand()>.45?'#ece3cc':'#504e4d'
        c.fillRect(sx,sy,w-16,length)
        c.fillStyle='#1d1e206d'
        for(let i=0;i<length;i+=6)c.fillRect(sx,sy+i,w-16,1.5)
      }
      const nx=stone?1:mill?6:4,ny=stone?2:mill?4:3
      for(let i=1;i<nx;i++) {
        const u=x+w*i/nx
        const width=i*2===nx?6:3
        c.fillStyle='#272931'
        c.fillRect(u,sy,width,h-12)
        c.fillStyle='#dfd9c7'
        c.fillRect(u+width,sy,1,h-13)
      }
      for(let i=1;i<ny;i++) {
        c.fillStyle='#23232a'
        c.fillRect(x,y+h*i/ny,w,i===1?7:3)
      }
      c.fillStyle='#26252a'
      c.fillRect(x-7,y+h,w+20,7)
      c.fillStyle='#e8dfcd'
      c.fillRect(x-8,y+h-2,w+13,5)
      if(stone && rand()>.7) {
        c.fillStyle='#45434a'
        c.fillRect(x+4,y+h-23,68,29)
        c.fillStyle='#e1dcd1'
        c.fillRect(x+6,y+h-28,60,27)
        c.fillStyle='#34363b'
        for(let i=0;i<6;i++)c.fillRect(x+10,y+h-24+i*3,33,2)
      }
    }
    for(let k=0;k<68;k++) {
      c.fillStyle='#2927331b'
      c.fillRect(rand()*256,rand()*256,1+rand()*3,5+rand()*48)
    }
    c.restore()
  }
  // Reserve a neutral spot for vertex-coloured geometry in this batch.
  c.fillStyle='#fff'
  c.fillRect(0,0,6,6)
  return paint(c)
}

class Streetscape extends Masonry {
  face(points,...args) {
    const from=this.uv.length
    super.face(points,...args)
    for(let i=from;i<this.uv.length;i+=2) {
      this.uv[i]=3/2048
      this.uv[i+1]=1-3/1024
    }
  }
  bay(x,y,w,h,style,variant,tint) {
    const i=this.uv.length
    this.panel(x,y,0,w,h,tint,.84)
    const u=(variant*256+3)/2048,v=1-(style*256+3)/1024
    const r=u+250/2048, b=v-250/1024
    this.uv.splice(i,8,u,b,r,b,r,v,u,v)
  }
}

// White-edged flanges on the shadow face, cover plates with paired rivet
// runs, open maintenance walkway, insulators anchored on the feeder poles.
function approach(b,block,side) {
  const yard=side<0, x=yard?7.44:4.26
  b.at(x*side,0,0,-side*half,()=>{
    b.box(0,-1.4,(x-.32)/2,span,.51,x+.32,steel)
    if(yard) {
      for(let i=0;i<40;i++)b.box(i*.6-11.7,-1.061,2.35,.23,.156,2.95,'#766755')
      for(const z of [1.56,3.14]){
        b.box(0,-.925,z,span,.166,.126,steel)
        b.box(0,-.838,z,span,.054,.182,zinc)
      }
    }
    b.box(0,-.93,0,span,1.19,.25,steel)
    b.box(0,-.312,0,span,.088,.41,zinc)
    b.box(0,-.421,.118,span,.047,.051,ink)
    for(let j=-12;j<12;j+=2) {
      b.box(j,-.045,0,.058,.644,.062,steel)
      b.box(j,-.288,0,.134,.047,.161,ink)
    }
    for(const y of [.278,-.052])b.box(0,y,0,span,.049,.054,steel)
    const truss=block===1 || block===2 || block===6
    if(truss) {
      b.box(0,4.32,0,span,.38,.37,steel)
      b.box(0,4.107,0,span,.062,.505,zinc)
      for(let i=0;i<4;i++) {
        const u=-12+i*6, y=i%2?4.14:-.45, y2=3.69-y
        b.bar(u,y,u+6,y2,0,.214,.187,steel)
        b.bar(u,y+.098,u+6,y2+.098,.024,.043,.029,zinc)
        // Triangular gusset at each diagonal-to-chord connection.
        b.face([[u-.7,y,.045],[u+.7,y,.045],[u,y+(i%2?-.61:.61),.045]],ink)
        for(let k=-2;k<=2;k++)b.panel(u+k*.142,y+(i%2?-.145:.145),.064,.046,.046,zinc)
      }
    }
    for(const u of [-12,0]) {
      b.box(u,2,0,.136,7,.164,steel)
      b.box(u,2,.105,.204,7,.052,ink)
      b.panel(u+.071,2,.135,.029,7,zinc)
      b.box(u,1.228,0,.214,.48,.301,steel)
      for(let k=0;k<3;k++)for(const s of sides)b.panel(u+s*.064,1.079+k*.145,.155,.033,.034,zinc)
      for(const y of [2.95,3.32]) {
        b.box(u,y,-.27,.094,.1,.38,steel)
        b.box(u,y+.09,-.43,.118,.17,.108,chalk,.012)
        for(let i=0;i<6;i++) {
          const sag=i=>.32*Math.sin(i*Math.PI/6)
          b.bar(u+2*i,y+.199-sag(i),u+2*i+2,y+.199-sag(i+1),-.428,.032,0,ink)
        }
      }
    }
  })
}

// The tank is a slatted drum on a cross-braced steel trestle.
function tank(b,x,top,z) {
  b.at(x,top,z,0,()=>{
    for(const d of sides) {
      for(const s of sides)b.box(s*1.03,.89,d,.125,1.78,.125,steel)
      b.bar(-1,0,1,1.63,d,.091,0,steel)
      b.bar(1,0,-1,1.63,d,.091,0,steel)
      b.box(0,1.64,d,3.1,.192,.19,ink)
    }
    b.box(0,1.799,0,3.42,.072,3.42,steel)
    const point=(i,y,r)=>[Math.cos(i*Math.PI/9)*r,y,Math.sin(i*Math.PI/9)*r]
    for(let i=0;i<18;i++) {
      const shade=.69+.46*Math.sin(i*Math.PI/9)
      const band=(a,h,r,c)=>b.face([point(i,a,r),point(i+1,a,r),point(i+1,a+h,r),point(i,a+h,r)],c,shade,.71)
      band(1.83,3.12,1.51,i%2?'#958374':'#af9f82')
      for(const h of [1.98,2.29,2.8,3.57,4.76])band(h,.064,1.54,ink)
      b.face([point(i,4.95,1.77),point(i+1,4.95,1.77),[0,5.87,0]],steel,shade,.65)
    }
  })
}

function stair(b,top) {
  for(let i=1;i<6;i++) {
    const y=street+i*3.35+.28
    if(y>=top-2)break
    b.box(0,y,.73,4.76,.142,1.46,ink)
    for(const s of sides)b.face([[s*2.16,y-.88,.01],[s*2.16,y,.01],[s*2.16,y,1.43]],steel)
    for(let j=0;j<=20;j++)b.panel(-2.31+j*.231,y+.545,1.47,.038,1.09,ink)
    b.box(0,y+1.09,1.47,4.66,.054,.055,ink)
    if(y+3.35>=top-2)break
    const s=i%2?1:-1
    b.bar(s*1.78,y,-s*1.78,y+3.35,1.31,.143,.706,ink)
    b.bar(s*1.78,y+.85,-s*1.78,y+4.2,1.31,.062,0,steel)
    for(let j=0;j<=14;j++)b.panel(s*(1.78-j*.254),y+.424+j*.239,1.32,.046,.858,steel)
  }
}

// Cut metal letters sit on an open, braced rooftop frame. Draw strokes
// instead of a billboard so the skyline shows through the negative shapes.
function foundry(b,top) {
  const letters=[
    [[0,0,0,1,1,1],[0,.53,.76,.53]], [[0,0,1,0,1,1,0,1,0,0]],
    [[0,1,0,0,1,0,1,1]], [[0,0,0,1,1,0,1,1]],
    [[0,0,.73,0,1,.24,1,.76,.73,1,0,1,0,0]],
    [[0,0,0,1,1,1,1,.49,0,.49],[.45,.49,1,0]], [[0,1,.5,.52,1,1],[.5,.52,.5,0]],
  ]
  b.at(0,top,-.74,0,()=>{
    for(let i=-3;i<=3;i++){
      const x=i*2
      b.box(x,1.895,0,.062,3.79,.066,steel)
      b.at(x,0,0,half,()=>b.bar(0,3.68,2.3,0,0,.07,.071,steel))
      if(i<3)b.bar(x,i%2?.71:3.74,x+2,i%2?3.74:.71,0,.032,0,steel)
      for(const path of letters[i+3])for(let j=0;j<path.length-2;j+=2) {
        const [u,v,a,c]=path.slice(j,j+4)
        b.bar(x-.702+u*1.404,1.12+v*2.23,x-.702+a*1.404,1.12+c*2.23,.235,.306,.168,ink)
      }
    }
    for(const y of [.71,1.47,3.13,3.74])b.box(0,y,0,14,.044,.169,steel)
  })
}

function rooftop(b,top,style,width,feature) {
  if(feature==='sign')return foundry(b,top)
  b.at(-width*.247,top,-3.11,0,()=>{
    if(style===1) {
      // Roof stair bulkhead with vented door and return ladder.
      b.box(0,1.39,0,3.1,2.78,3.7,'#8b847d')
      b.box(0,2.81,0,3.43,.17,4.09,limestone)
      b.panel(-.41,1.147,1.88,1.31,2.294,ink)
      b.panel(-.4,1.124,1.9,1.11,2.248,steel)
      b.panel(-.028,1.072,1.91,.26,.063,limestone)
      for(const s of sides)b.box(.89+s*.307,1.71,2.08,.046,3.42,.058,steel)
      for(let i=0;i<11;i++)b.box(.89,.257+i*.305,2.08,.619,.038,.05,ink)
    } else {
      b.box(0,.48,-.33,3.92,.961,2.31,steel)
      for(let i=0;i<5;i++)b.panel(0,.09+i*.172,.843,3.71,.112,ink)
      for(const s of sides){
        b.box(s,.97,-.33,1.76,.29,1.76,zinc,.54)
        b.box(s,1.14,-.33,1.58,.102,1.58,ink,.46)
        for(let j=0;j<6;j++)b.box(s*(2+j*.082),.36,.245,.049,.5,.496,steel)
      }
      b.box(1.39,.455,.549,.058,.945,.719,zinc)
      b.box(0,.465,.549,.066,.945,.719,zinc)
      b.box(-1.39,.455,.549,.058,.945,.719,zinc)
      b.box(0,.36,.245,6.71,.393,.395,zinc)
      for(const s of sides)b.box(s*3.28,.205,.245,.42,.406,.406,steel)
    }
  })
}

function loft(b,rand,style,width,depth,floors,feature,sun) {
  const far=style===3, h=far?3.61:3.35, top=street+floors*h
  const tint=style===0?'#cfcbc1':style===1?'#fffbf4':'#d6dbe0'
  const piers=style===0?'#8d7e6c':style===1?'#cbbcaf':'#968f85'
  // Return the bays around both exposed corners. Each wall is divided
  // into complete window and pier widths with no partial bays or decals.
  function wall(w,front) {
    const nx=Math.round(w/(far?4:3.27)), step=w/nx
    const colour=front ? (sun?tint:'#c9c6bf') : (sun?'#adabad':'#f0e8dc')
    for(let k=0;k<nx;k++) {
      const x=-w/2+k*step
      for(let i=0;i<floors;i++)b.bay(x+step/2,street+h*(i+.5),step,h,style,Math.floor(rand()*8),colour)
      if(!far && (style!==1 || !k)){
        b.box(x,top-h*floors/2,.067,.26,h*floors,.14,piers)
        b.panel(x+.24,top-h*floors/2,.006,.21,h*floors,'#615a55',.64)
      }
    }
    if(far)return
    for(const i of [1,2,floors-1]){
      if(i>=floors || i===2 && floors===3)continue
      const y=street+i*h
      b.box(0,y,.074,w+.19,.175,.205,limestone)
      b.panel(0,y-.16,.019,w,.17,ink)
    }
    b.panel(0,top-.292,.013,w,.576,'#58504c')
    b.box(0,top-.24,.08,w+.34,.123,.496,steel)
    b.box(0,top-.059,.08,w+.54,.141,.701,limestone)
    if(front) {
      b.box(-w*.421,top-h*floors/2,.31,.117,h*floors,.117,steel)
      for(let i=1;i<floors;i++)b.box(-w*.421,street+h*i+.62,.177,.19,.118,.432,zinc)
      if(style===1)stair(b,top)
    }
  }
  wall(width,true)
  for(const s of sides)b.at(s*width/2,0,-depth/2,s*half,()=>wall(depth,false))
  b.box(0,top-.059,-depth/2,width+.19,.179,depth+.21,steel)
  if(far) {
    b.box(0,top+.85,-depth/2,width*.61,1.7,depth*.67,steel)
    b.box(0,top+2,-depth/2,.126,2,.126,ink)
    return
  }
  rooftop(b,top,style,width,feature)
  if(feature==='tank')tank(b,width*.233,top,-3)
  if(feature==='plant') {
    for(let i=0;i<2;i++) {
      const x=width*.19+i*2.19
      b.box(x,top+3.34,-5,1.22,6.68,1.22,'#7d6d66',.48,.73)
      for(const y of [1,2,4,6,6.58])b.box(x,top+y,-5,1.25-y*.04,.146,1.25-y*.04,ink,.38)
    }
  }
}

// One rail-side street, painted curb, parked delivery vans and lamp columns.
function lane(b,rand) {
  b.box(0,street-.17,-14.5,span,.28,29,'#666567')
  for(const z of [-4.3,-9.5]) b.box(0,street-.011,z,span,.025,.11,limestone)
  b.box(0,street-.044,-11,span,.293,2.64,zinc)
  for(const x of [-8,1,7]) {
    if(rand()<.31)continue
    b.box(x,street+.593,-8.42,4.74,.924,1.96,steel,.23)
    b.box(x-.12,street+1.066,-8.42,2.99,.82,1.86,ink,.18,.85)
    b.box(x-.12,street+1.492,-8.42,2.75,.127,1.68,x>0?limestone:steel,.129)
  }
  b.box(5,street+3.09,-10,.145,6.18,.145,steel)
  b.box(5,street+6.16,-9.34,.13,.123,1.39,steel)
  b.box(5,street+6.07,-8.37,.42,.207,.69,ink,.091)
}

function district(b,rand,side,block) {
  const n=side>0?block:(block+3)%blocks
  b.at(0,0,0,-side*half,()=>{
    lane(b,rand)
    const [style,floors,width,offset,feature]=[
      [0,4,16.5,14,'tank'],[2,3,21,13,'plant'],[1,6,16.2,15],
      [2,3,19,16,'sign'],[0,5,21,13],[1,5,13,14,'tank'],
      [2,4,20,15,'plant'],[0,3,19,14,'tank'],
    ][n]
    b.at(0,0,-offset,0,()=>loft(b,rand,style,width,9,floors,feature,side>0))
    // The distant blocks straddle the cross streets, filling the negative
    // shapes between rooftops without a visible repeating skyline card.
    b.at(-12,0,-26,0,()=>loft(b,rand,3,15,8,5+Math.floor(rand()*7)))
  })
}

function horizon(group) {
  const c=paper(2048,1024)
  // Keep the horizon below the water towers, with the sun over the river.
  printSky(c,0,randomGenerator(5),{x:.19,y:.48,radius:.156,horizonDrop:46})
  const sky=new T.Mesh(new T.SphereGeometry(111,64,28),new T.MeshBasicMaterial({
    map:paint(c),side:T.BackSide,fog:false,depthWrite:false,
  }))
  sky.position.y=1.6
  sky.renderOrder=-10
  group.add(sky)
}

export function trackside(group,animate) {
  const rand=randomGenerator(3261)
  horizon(group)
  // The internal carriage fog compresses the entire second street into
  // white. Give exterior architecture a longer, radial falloff. All vertices
  // have faded before their block wraps, even from the last carriage.
  const material=new T.MeshBasicNodeMaterial({
    map:windows(),vertexColors:true,side:T.DoubleSide,fog:false,
  })
  const depth=smoothstep(6,56,positionView.length())
  const haze=mix(depth.mul(depth),depth,.63)
  material.outputNode=vec4(mix(output.rgb,vec3(.948,.907,.835),haze),1)
  for(let i=0;i<blocks;i++){
    const b=new Streetscape()
    for(const s of sides) {
      district(b,rand,s,i)
      approach(b,i,s)
    }
    const mesh=b.mesh(group)
    mesh.material.dispose()
    mesh.material=material
    mesh.name='Elevated approach '+i
    animate.push(t=>{
      mesh.position.z=(span*i+period/2+t*11.4)%period-period/2
    })
  }
}
