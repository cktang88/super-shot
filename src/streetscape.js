// One painted sheet for four types of frontage. An 8 by 8 sheet of bays
// for each material keeps storeys registered to the 3D sills and landings.
import { CanvasTexture, MeshBasicNodeMaterial, SRGBColorSpace } from 'three/webgpu'
import { mix, output, positionView, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl'

const loft=0, stone=1, curtain=2, factory=3
const {PI,round,floor}=Math
const iron='#50545a', shade='#707279', zinc='#989b9e', chalk='#d7d7d4'

function elevation(c,type,rand) {
  const glass=type===curtain, brick=type===loft || type===factory
  function rect(x,y,w,h,color) {
    c.fillStyle=color
    c.fillRect(x,y,w,h)
  }
  function line(x,y,u,v,color,width) {
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(u,v)
    c.stroke()
  }
  rect(0,0,1024,1024,['#b2adaa','#e5e4de','#c4c8cf','#969698'][type])
  if(!glass) {
    // Broken mortar courses, patches and underloaded vertical brush marks.
    const dy=brick ? 5.33 : 32
    for(let j=0;j*dy<1024;j++) {
      const dx=brick ? 15 : 84
      for(let x=-(j%2)*dx/2;x<1024;x+=dx) {
        const n=rand()
        rect(x,j*dy,dx-1,dy-.8,n<.2?'#39363426':n<.4?'#fffee222':'#191a1d0e')
      }
      rect(0,j*dy,1024,1,'#39353437')
    }
    for(let i=0;i<450;i++) rect(rand()*1024,rand()*1024,rand()*12,rand()*64,'#32323312')
  }
  // A single reflected city across many panes, broken by mullions and blinds.
  const glassTone=c.createLinearGradient(0,0,180,1024)
  glassTone.addColorStop(0,glass?'#e1e4e7':'#bcbcc2')
  glassTone.addColorStop(.6,glass?'#959ba3':'#767982')
  glassTone.addColorStop(1,'#747680')
  const openings=new Path2D()
  const x=[20,24,0,13][type], y=[22,23,5,24][type]
  const w=128-2*x, h=[84,78,115,80][type]
  for(let i=0;i<8;i++) for(let j=0;j<8;j++) openings.rect(i*128+x,j*128+y,w,h)
  c.save()
  c.clip(openings)
  rect(0,0,1024,1024,glassTone)
  for(let i=0;i<9;i++) {
    const u=rand()*1000-60,v=45+rand()*820,a=80+rand()*135
    rect(u,v,a,1024-v,'#373c4d51')
    rect(u+a*.2,v-19,a*.59,19,'#373c4d51')
    rect(u+a*.31,v-70,3,59,'#373c4d51')
    rect(u,v,a*.27,1024-v,'#dcdde320')
    for(let k=0;k<1024-v;k+=19) rect(u,v+k,a,3,'#f0f0ff23')
  }
  for(let i=0;i<64;i++) {
    const v=rand()*1690
    line(-10,v,1040,v-695,rand()<.45?'#fafbff36':'#2222330c',1+rand()**4*52)
  }
  c.restore()
  for(let j=0;j<8;j++) for(let i=0;i<8;i++) {
    c.save()
    c.translate(i*128+x,j*128+y)
    const shadeRoll=rand()
    rect(0,0,w,h,shadeRoll<.22 ? '#32303877' : shadeRoll>.86 ? '#fffeea62':'#47474912')
    if(rand()<.47) {
      const fall=round(rand()*h*.69)
      rect(0,0,w,fall,'#e0e1dcaa')
      for(let k=3;k<fall;k+=4)rect(0,k,w,1.3,'#3838424c')
      rect(0,fall,w,2,'#433e41a5')
    }
    if(rand()<.31) rect(w*.18,h*.17,w*.46,2.5,'#fffef1bd')
    const panes=[3,2,2,5][type]
    for(let n=1;n<panes;n++) {
      const u=w*n/panes
      rect(u-1,0,2.8,h,'#424047')
      rect(u+1.5,0,1.5,h,'#d8dbdd')
    }
    for(let n=1;n<(brick?3:2);n++) {
      const v=h*(brick ? n/3 : glass ? .77 : .49)
      rect(0,v,w,glass?4:2.8,'#44434a')
      rect(0,v+3,w,1.3,'#eaebf2')
    }
    if(glass) {
      rect(0,0,w,7,'#66657181')
      rect(0,0,3,h,'#565765')
      rect(3,0,2,h,'#ffffff')
      rect(0,h-18,w,18,'#54536177')
      rect(0,h,w,6,'#505158')
      rect(0,h+6,w,2,'#edeff0')
    } else {
      // One bright return and a hard cast shadow inside each masonry opening.
      rect(0,0,w,9,'#29293092')
      rect(0,0,7,h,'#34353995')
      rect(w-5,0,5,h,'#e7e6df')
      c.strokeStyle='#4f5055'
      c.lineWidth=2.7
      c.strokeRect(0,0,w,h)
      rect(-6,h+8,w+16,6,'#19191f65')
      rect(-9,h+2,w+17,6,'#d8d6cd')
      rect(-9,h+1,w+17,2,'#fffdf5')
      if(type===stone) {
        rect(-9,-12,w+18,12,'#777677')
        rect(-12,-15,w+24,6,'#fffef7')
        for(const s of [-6,w+2]) rect(s,0,4,h,'#a6a5a0')
      } else {
        rect(-4,-8,w+9,7,'#716e6f')
        for(let u=-3;u<w+4;u+=5) rect(u,-8,1,7,'#adacaa')
      }
      for(let k=0;k<15;k++) line(k*5.5,h+9,k*5.5+3,h+15+rand()*5,'#3433374c',1)
    }
    c.restore()
  }
}

function atlas(rand) {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const c=canvas.getContext('2d')
  for(let type=0;type<4;type++) {
    c.save()
    c.translate(type%2*1024,floor(type/2)*1024)
    c.beginPath()
    c.rect(0,0,1024,1024)
    c.clip()
    elevation(c,type,rand)
    c.restore()
  }
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  return texture
}

// Each face is split at the sheet boundaries. Only complete window modules
// are ever sampled. Occlusion falls off gradually from the cornice and street.
function frontage(skin,w,height,type,bays,rows,light,offset) {
  for(let bottom=0;bottom<rows;bottom+=8) {
    const top=Math.min(rows,bottom+8)
    for(let i=0;i<bays;i+=8) {
      const count=Math.min(8,bays-i)
      const col=offset%(9-count), row=offset%(9-top+bottom)
      const x=w*(i/bays-.5), y=bottom*height/rows
      const u=x+w*count/bays,v=top*height/rows
      skin.face([[x,y,0],[u,y,0],[u,v,0],[x,v,0]],'#ffffff',light*(.74+.26*top/rows),1-.19*(top-bottom)/rows)
      const s=((type%2)*8+col)/16,t=1-(floor(type/2)*8+row)/16
      const r=s+count/16,b=t-(top-bottom)/16
      const pad=.5/2048
      skin.uv.splice(-8,8,s+pad,b+pad,r-pad,b+pad,r-pad,t-pad,s+pad,t-pad)
    }
  }
}

function fireEscape(b,pitch,rows,x) {
  b.at(x,0,0,0,()=>{
    for(let k=1;k<rows;k++) {
      const y=-k*pitch+.32, s=k%2 ? 1 : -1
      if(k===rows-1) b.box(0,y,.64,3.8,.126,1.36,iron)
      else {
        for(const dx of [-1,1]) b.box(dx*1.602,y,.64,.594,.126,1.36,iron)
        for(const dz of [-1,1]) b.box(0,y,.644+.525*dz,2.61,.126,.31,iron)
      }
      b.box(0,y+.97,1.27,3.83,.065,.068,iron)
      b.box(0,y+.46,1.27,3.83,.036,.046,shade)
      for(let i=-9;i<=9;i++) b.panel(i*.206,y+.47,1.28,.035,.97,iron)
      for(const side of [-1,1]) {
        b.box(side*1.86,y+.97,.62,.061,.068,1.28,iron)
        b.box(side*1.86,y+.49,1.27,.059,.99,.06,iron)
        b.at(side*1.56,y,0,-PI/2,()=>b.bar(0,-.79,1.18,0,0,.082,.065,iron))
      }
      if(k===1) continue
      for(const z of [.35,1.02]) {
        b.bar(-1.23*s,y,1.23*s,y+pitch,z,.12,.063,iron)
        b.bar(-1.23*s,y+.88,1.23*s,y+pitch+.88,z,.054,.05,iron)
      }
      for(let j=0;j<15;j++) {
        const u=j/15
        b.box((u-.5)*2.46*s,y+u*pitch,.68,.208,.049,.68,iron)
        if(!(j%4)) b.box((u-.5)*2.46*s,y+u*pitch+.45,1.03,.041,.94,.041,iron)
      }
    }
  })
}

// Block plans use a common street datum. Low roofs and alleys interrupt
// the frontage so the second row reads through it when the player strafes.
// x, z, width, depth, roof height, cladding, roof feature.
const fronts=[
  [ // Garden district. Pre-war stone, metal fire stairs, rooftop water.
    [26,4,12,15,8,stone,'stairs'], [27,-12,13,11,3,loft,'tank'],
    [-26,5,12,14,5,loft,'stairs'], [-29,-11,14,12,12,stone,'step'],
    [-24,21,11,12,3,factory,'tank'], [25,23,14,13,17,curtain,'step'],
  ],
  [ // Chelsea warehouses along the viaduct. Leave the train a clear crossing.
    [24,4,12,16,5,factory,'mill'], [26,-11,11,9,1,loft,'tank'],
    [-25,4,14,15,2,loft,'tank'], [-28,-11,13,10,10,factory,'stairs'],
    [-26,24,12,16,7,stone,'step'], [26,23,14,13,2,loft,'vents'],
  ],
  [ // Newly glazed commercial blocks opposite the building site.
    [28,6,12,14,11,curtain,'step'], [27,-10,11,12,4,stone,'vents'],
    [-28,6,12,14,4,curtain,'vents'], [-31,-11,11,12,9,loft,'stairs'],
    [-25,23,13,13,18,stone,'step'], [26,23,13,14,3,factory,'tank'],
  ],
]

export function cityPlan(index,random) {
  const plan=[...fronts[index],
    [-30,-32,10,12,8,loft,'tank'], [30,-34,13,14,15,curtain,'step'],
    [-10,-39,9,11,7,stone,'step'], [3.8,-32,8,9,3,loft,'vents'],
    [16,-39,10,10,8,factory,'vents'], [-20,-54,7,10,14,stone,'step'],
    [-5,-68,8,8,22,curtain,'step'], [32,-58,10,10,22,stone,'step'],
  ]
  const roll=()=>floor(random()*4)
  for(const side of [-1,1]) {
    for(let j=0;j<7;j++) {
      const z=[-46,-32,-10,3,18,32,46][j]
      plan.push([side*(45+random()*3),z,13,10,8+random()*21,roll(),j%2?'step':'vents'])
    }
    for(let j=0;j<5;j++) {
      const z=[-38,-8,8,24,40][j]
      plan.push([side*66,z,14,14,18+random()*25,roll(),'step'])
    }
  }
  for(let j=-2;j<=2;j++) {
    plan.push([j*12,38,10,9,2+random()*16,roll(),j===1?'tank':'vents'])
    plan.push([j*15,56,13,13,12+random()*21,roll(),j%2?'step':'vents'])
  }
  return plan
}

function roof(b,w,d,feature,rand,tank) {
  if(feature==='tank') {
    tank(b,-w*.17,0,0)
    b.box(w*.31,.76,-.22*d,1.65,1.52,2.4,zinc)
    b.box(w*.31,1.55,-.22*d,1.82,.1,2.59,shade)
    return
  }
  // Stair house with a shadowed lip, service louvres and paired flues.
  const h=1.3+rand()*1.24
  b.at(feature==='mill' ? w*.155 : -w*.13,0,-d*.09,0,()=>{
    b.box(0,h/2,0,w*.39,h,d*.35,zinc)
    b.box(0,h,0,w*.39+.27,.15,d*.35+.34,iron)
    b.box(0,h+.1,0,w*.39+.31,.09,d*.35+.36,chalk)
    for(let k=0;k<4;k++) b.panel(0,h*.36+k*.147,d*.175+.015,w*.23,.086,iron)
    for(let i=0;i<2;i++) {
      const height=1.27+i*.32,x=w*.105-.49*i
      b.box(x,h+height/2,0,.33,height,.4,shade)
      b.box(x,h+height,0,.44,.16,.52,iron)
    }
  })
  if(feature==='mill') return
  if(feature==='step'||rand()<.34) {
    b.box(w*.26,2.17,0,.083,4.34,.083,shade)
    for(const y of [3.4,3.82,4.28]) b.box(w*.26,y,0,1.28,.065,.06,shade)
  } else {
    for(let j=-1;j<=1;j++) {
      b.box(w*.32,.55,j*1.55,1.59,1.1,1.36,zinc)
      b.box(w*.32,1.11,j*1.55,1.23,.15,1.13,iron)
    }
  }
}

// The old freight house has galvanized risers and sawtooth roof lights. Its shadowed loading canopy sits just below platform level.
function mill(b,pitch,span) {
  const edge=span/2
  for(const x of [-edge+.46,edge-.46]) {
    for(const dx of [0,.35]) {
      b.box(x+dx,-10,.46,.193,22,.19,zinc,.062)
      for(let k=0;k<7;k++) b.box(x+dx,-k*pitch,.46,.263,.14,.26,iron)
    }
  }
  const y=-pitch*2+.15
  b.box(0,y,1.05,span-1.96,.18,2.19,iron)
  for(let i=-3;i<=3;i++) b.at(i*2,0,0,-PI/2,()=>{
    b.bar(.08,y+1.22,2.03,y+.05,0,.078,.101,shade)
    b.box(1.06,y-.165,0,2.22,.174,.12,shade)
  })
  b.box(0,y+.067,2.13,span-1.87,.09,.15,chalk)
  // A row of sawtooth northlights over the workshop.
  for(let j=0;j<4;j++) {
    const x=-6.8+j*3.43
    b.face([[x,.09,-.51],[x+3.3,.09,-.51],[x+3.3,1.52,-.51]],shade)
    b.face([[x,.09,-.51],[x+3.3,1.52,-.51],[x+3.3,1.52,-4],[x,.09,-4]],zinc)
    b.face([[x,.09,-4],[x+3.3,.09,-4],[x+3.3,1.52,-4]],shade)
    b.box(x+3.29,.77,-2.24,.113,1.47,3.48,iron)
    b.bar(x,.08,x+3.3,1.55,-.46,.11,.1,chalk)
    b.bar(x+3.3,.08,x+3.3,1.55,-.46,.105,.1,iron)
  }
}

export function streetscape(parent,b,skin,index,rand,tank) {
  for(const [x,z,w,d,h,type,feature] of cityPlan(index,rand)) {
    const near=Math.hypot(x,z)<36
    const paint=type===curtain ? zinc : type===stone ? chalk : '#acaaa7'
    const step=feature==='step'
    const pitch=(h+28)/round((h+28)/(near ? 3.05 : 2.5))
    const setback=step ? 2*pitch : 0
    // Build each tier from its top down. Every sill, stair landing and
    // coping sits on the same pitch, even where the mass steps back.
    function tier(width,depth,height,upper) {
      const rows=round(height/pitch)
      const cap=type===curtain ? .19 : .43
      b.box(0,-.12,0,width+cap,.24,depth+cap,shade)
      b.box(0,.033,0,width+cap+.1,.106,depth+cap+.1,chalk)
      if(near && type!==curtain) b.box(0,-.43,0,width+.18,.11,depth+.18,paint)
      for(let i=0;i<4;i++) {
        const span=i%2?depth:width, r=(i%2?width:depth)/2
        const bays=Math.max(3,round(span/(type===factory?3.2:type===curtain?2.23:1.97)))
        const yaw=i*PI/2, dx=Math.sin(yaw), dz=Math.cos(yaw)
        const light=[.67,.52,.94,1.05][i]*(near ? 1 : .94)
        skin.at(x+dx*r,h-(upper?0:setback)-height,z+dz*r,yaw,()=>{
          frontage(skin,span,height,type,bays,rows,light,floor(rand()*36))
        })
        // Recess the skin behind projecting piers on the visible elevations.
        if(!near || dx*x+dz*z>13) continue
        b.at(dx*r,0,dz*r,yaw,()=>{
          const spacing=span/bays
          const rib=type===curtain ? .058 : type===loft ? .155 : .23
          for(let k=0;k<=bays;k++) {
            const u=(k-bays/2)*spacing
            b.box(u,-height/2,0,rib,height,rib*1.58,paint)
            if(type!==curtain) b.panel(u+rib*.8,-height/2,.02,rib*.52,height,shade)
          }
          if(!upper && type!==curtain) {
            for(let j=1;j<rows;j++) {
              const level=-j*pitch
              if(j%3===0 || type===stone) {
                b.box(0,level+.03,.082,span+.06,.128,.27,paint)
                b.panel(0,level-.115,.038,span,.14,shade)
              }
            }
            if(feature==='mill' && i===3) mill(b,pitch,span)
            if(feature==='stairs' && (x<0?i===1:i===3))
              fireEscape(b,pitch,rows,spacing*(bays%2 ? .5 : 0))
          }
        })
      }
    }
    b.at(x,h,z,0,()=>{
      b.at(0,-setback,0,0,()=>tier(w,d,h+28-setback,false))
      const topW=step?w*.69:w, topD=step?d*.7:d
      if(step) tier(topW,topD,setback,true)
      roof(b,topW,topD,feature,rand,tank)
    })
  }
  // The normal fog ramp bleaches distant windows before the roofline.
  // Use radial distance so turning the camera never repaints a block.
  const shell=skin.mesh(parent)
  const mat=new MeshBasicNodeMaterial({vertexColors:true,map:atlas(rand)})
  const distance=positionView.length()
  const depth=smoothstep(13,76,distance)
  const height=smoothstep(-20,8,positionWorld.y)
  const haze=depth.mul(.56).add(height.oneMinus().mul(.18))
  mat.fog=false
  mat.outputNode=vec4(mix(output.rgb,vec3(.605,.612,.62),haze),1)
  shell.material.dispose()
  shell.material=mat
}
