// The daylight at the top of the fare-control stairs comes from the street.
// The street corner and the opposite shops sit at different depths so the
// lamppost slides across the windows as the player crosses the concourse.
import { Masonry, randomGenerator } from './kit.js'

const iron='#38424a',stone='#c8beb0',glass='#51616c',cream='#f4eddb'
const sides=[-1,1]
function storefront(b,rand,width,floors,tone,escape) {
  const height=4+floors*3.1, count=Math.round(width/2.25)
  const pitch=width/count
  b.box(0,height/2,-1,width,height,2,tone)
  b.box(0,height,0,width,.32,.46,stone)
  b.box(0,height+.18,0,width+.08,.08,.63,cream)
  // Shop front, canvas awning and the cast top rail.
  b.panel(0,1.5,.01,width-.46,3,glass)
  for(let i=0;i<=count*2;i++)b.box(i*pitch/2-width/2,1.62,.074,.1,3.24,.14,iron)
  b.box(0,3.88,.09,width,.17,.34,stone)
  b.box(0,3.98,.16,width,.08,.46,cream)
  for(let i=0;i<count*4;i++){
    const a=i*pitch/4-width/2,c=a+pitch/4
    b.face([[a,2.9,1.23],[c,2.9,1.23],[c,3.63,.03],[a,3.63,.03]],i%2?stone:glass)
  }
  b.box(0,2.79,1.22,width,.22,.046,iron)
  for(let i=0;i<floors;i++) {
    const y=4.02+i*3.1
    for(let j=0;j<count;j++){
      const x=pitch*(j+.5)-width/2
      b.panel(x,y+1.39,.018,1.33,2.22,iron)
      b.panel(x,y+1.37,.032,1.09,2.02,rand()>.5?glass:'#82919a',.45)
      b.panel(x,y+1.41,.045,1.14,.066,stone)
      const blind=rand()*.78
      b.panel(x,y+2.37-blind*.5,.058,1.06,blind,stone)
      b.box(x,y+.23,.104,1.58,.125,.26,stone)
      b.box(x,y+2.58,.098,1.57,.152,.25,stone)
      if(rand()<.22)b.box(x,y+.491,.19,.76,.386,.39,'#898885')
    }
    if(!escape)continue
    // Staggered landings and their self-supporting metal stair.
    const side=i%2?1:-1
    b.box(0,y+.1,.67,4.21,.116,1.32,iron)
    b.box(0,y+1.05,1.31,4.21,.074,.06,iron)
    for(let j=-8;j<=8;j++)b.box(j*.259,y+.58,1.31,.035,.96,.04,iron)
    for(const s of sides){
      b.bar(s*2.08,y+.11,s*1.35,y-.43,.76,.1,.12,iron)
      b.box(s*2.081,y+1.05,.67,.064,.07,1.32,iron)
    }
    if(i===floors-1)continue
    for(const h of [.11,1.04])b.bar(-side*1.43,y+h,side*1.43,y+h+3.1,1.26,.093,.08,iron)
    for(let j=1;j<14;j++)b.box(side*(j/14-.5)*2.86,y+.11+3.1*j/14,.877,.268,.07,.704,iron)
  }
}

export function streetExit(group) {
  const b=new Masonry(),rand=randomGenerator(127)
  b.at(0,3.24,25.65,Math.PI,()=>{
    b.box(0,-.18,-7.3,59,.36,14.6,stone)
    for(let i=-2;i<=2;i++)b.at(i*10.5,0,-14.25-rand()*.48,0,()=>{
      storefront(b,rand,10.47,4+Math.floor(rand()*3),[stone,'#b19a8a','#d8cfc1','#b8b9b5','#958681'][i+2],i%2===0)
    })
    // Lamp standard and a mast arm projecting out over the crosswalk.
    b.box(2.64,2.98,-3.92,.169,5.96,.167,iron)
    b.box(2.64,5.91,-4.98,.16,.146,2.38,iron)
    b.box(2.64,5.21,-6,.408,1.31,.329,iron)
    for(let i=-1;i<=1;i++)b.ring(2.64,5.21+i*.41,-5.82,.156,.156,i===1?cream:glass,10)
    for(const side of sides) {
      b.box(3.12*side,1.098,-1.96,.105,.083,4.21,iron)
      for(let j=0;j<=9;j++)b.box(3.12*side,.529,-j*.45,.054,1.058,.055,iron)
    }
  })
  b.mesh(group)
}
