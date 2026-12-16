import { ivory, vermilion, cobalt, braid } from './boss-clothes.js'
import { tiePattern } from './drape.js'

// A cross-section of the black jacket in torso space. The open side
// follows the chest curvature, receding 0.45 mm for each mm sideways.
// The simulation and the rendered linen share this pattern exactly.
const spreadDelta=[0,19,23,25,20,14,8,4,0]
export const seamDepth=.45
export function shirtFront(kind,opening=0) {
  const coat=kind==='warden', short=kind==='runner'
  const belt=coat ? 284 : short ? 315 : 233
  const size=coat ? 1.17 : short ? .92 : 1
  const depth=coat ? 1.21 : short ? .94 : 1
  const heights=[belt,347,386,432,480,519,551,579,604]
  const half=[8,short?36:50,67,81,85,78,67,56,42]
  const front=[130*depth,137*depth,149*depth,151*depth+6,150*depth+4,140*depth,123,108,99]
  const relief=[0,5,9,13,13,12,8,7,5]
  return heights.map((y,i)=>{
    const extra=opening*spreadDelta[i]
    return [y*.001,(size*half[i]+extra)*.001,front[i]*.001,(front[i]-relief[i]-extra*seamDepth)*.001]
  })
}

// Seam coordinates share the chest sculpt's local millimetre space. The
// fourth coordinate weights the hem deformation in the vertex shader.
export function suiting({kind,cut,tri,ribbon,waist,width,bulk,neck,armored,boss,twin}) {
  const coat=kind==='warden', short=kind==='runner', player=kind==='player'
  const {sin,cos,PI,sqrt,max}=Math
  const white=4, black=3, silk=5, wine=6, gold=7, scarlet=8
  const shirt = short || boss==='duet' || boss==='drummer' ? black : white
  const facing = coat ? black : short ? wine : scarlet
  const redLining=armored && !boss
  const belt = coat ? 284 : short ? 315 : 233
  const profile = [[-40,waist+10,126*bulk],[80,waist+6,122*bulk],[260,waist+1,117*bulk],
    [324,width-14,121*bulk],[381,width-9,131*bulk+4],[433,width,139*bulk+6],
    [486,width+7,136*bulk+4],[529,width+12,120*bulk],[559,width-1,103],
    [581,width-28,88],[595,width-53,77],[610,neck+32,68],[627,neck+5,70]]
  function point(x,y,relief=0) {
    let j=1
    while (j<profile.length-1 && y>profile[j][0]) j++
    const [lo,w0,h0]=profile[j-1], [hi,w1,h1]=profile[j]
    const t=(y-lo)/(hi-lo), w=w0+t*(w1-w0), h=h0+t*(h1-h0)
    return [x,y,h*sqrt(max(.015,1-(x/w)**2))+relief]
  }
  function strip(points,dx,dy,value) {
    ribbon(points,points.map(([x,y,z])=>[x+dx,y+dy,z+1]),value,false)
  }
  // Curved shirt front and a folded placket. The narrow end disappears
  // under the jacket when the chest bends.
  const seams = [belt,347,386,432,480,519,551,579,604]
  const opening=armored ? shirtFront(kind) : null
  const spread = y=>Math.min(72,5+(y-belt)*.219)
  for(const side of [-1,1]) {
    // Slot 13 in the flow channel is reserved for the opening seam.
    // Duplicate the displacement on both sides of the piping so the
    // moving black silk and the exposed shirt never separate.
    const inner=armored ? opening.map(([y,,z])=>[0,y*1000,z*1000]) : seams.map(y=>point(0,y,5))
    const outer=armored ? opening.map(([y,w,,z],i)=>[side*w*1000,y*1000,z*1000,13+spreadDelta[i]*.001])
      : seams.map(y=>point(side*spread(y),y,6))
    if (armored) {
      // Use the fixed diagonals of the contact surface. A shortest-edge
      // ribbon could swap the fold on alternate rows of the shirt.
      const [left,right]=side<0 ? [outer,inner] : [inner,outer]
      for(let i=1;i<inner.length;i++) {
        tri(left[i-1],right[i-1],left[i],white)
        tri(left[i],right[i-1],right[i],white)
      }
    } else ribbon(inner,outer,shirt,false)
    const line = armored ? outer : seams.map(y=>point(side*spread(y),y,10))
    const apex = coat ? 173 : short ? 112 : 142
    const pattern=armored ? [[5,belt],[90,346],[115,385],[139,432],[163,491],
      [123,506],[140,539],[94,578],[73,603]] :
      [[3,belt],[63,346],[88,385],[112,432],[apex,coat?518:491],
        [95,coat?495:511],[apex-19,539],[94,578],[73,603]]
    const scale=armored ? (coat ? 1.13 : short ? .91 : 1) : 1
    const fold=pattern.map(([x,y])=>point(side*x*scale,y,9))
    const ridge = armored ? outer.map(([x,y,z,k])=>[x+side*6,y,z+4,k])
      : seams.map(y=>point(side*(spread(y)+Math.min(9,(y-belt)*.1)),y,17))
    ribbon(line,ridge,boss==='king' ? cobalt : short ? scarlet : black,false)
    const mirrored=boss==='twins' && (twin ? side<0 : side>0)
    const lapel=boss==='duet' ? (side>0 ? ivory : vermilion) : boss==='drummer' ? black : mirrored ? ivory : facing
    ribbon(ridge,fold,lapel,false,true)
    if(boss==='drummer') braid({point,ribbon,cut,side})
    strip(fold,side*(boss==='king'?10:5),0,boss==='king' ? ivory : 11)
    // Notch and upper collar curl past the shoulder towards the nape.
    if (armored) {
      // A tapered satin notch stays outside the spreading seam.
      tri(fold[5],fold[6],point(side*101,542,26),silk)
    } else {
      const start = point(side*96,coat?495:511,18)
      tri(start,point(side*(apex-19),539,17),point(side*70,550,23),black)
    }
    if(!short) {
      // Raised linen collar with a black underside that outlines the two
      // points even against a white shirt. Keep the collar below the jaw.
      const leaf = [[9,602,114],[59,633,65],[73,575,98],[51,511,149],[31,550,148]]
        .map(([x,y,z])=>[x*side,y,z*bulk])
      const under = leaf.map(([x,y,z])=>[x*1.07,y-7,z-2])
      for(let k=1;k<4;k++) {
        tri(under[0],under[k],under[k+1],11)
        tri(leaf[0],leaf[k],leaf[k+1],white)
      }
      ribbon(leaf,under,11)
      const collar=[[59,634,75],[42,620,101],[14,603,119],[34,555,148],[51,511,151]]
        .map(([x,y,z])=>[side*x,y,z*bulk])
      strip(collar,side*5,0,11)
      strip(leaf.slice(2,4),-side*2,-2,silk)
      // Fine nib marks carry the shadow of the leaf down the shirt.
      const crease=(x,y,z=10)=>point(side*x,y,z)
      tri(crease(22,551),crease(43,506),crease(27,452),11)
      tri(crease(44,508),crease(51,510),crease(38,461),11)
      tri(crease(36,471),crease(33,452),crease(35,426),silk)
      tri(crease(43,418),crease(34,393),crease(22,385),11)
      tri(crease(15,329),crease(29,379),crease(29,354),11)
      if(!armored) tri(crease(92,402,20),crease(101,426,20),crease(89,462,23),wine)
      tri(crease(142,386,16),crease(149,355,17),crease(77,308,16),11)
      tri(crease(136,362,14),crease(138,348,19),crease(87,321,16),11)
    }
    // Wind lifts the double vent away from the belt. The inner lip is
    // inked, with a narrow triangular reflection on the opposite edge.
    const depth = boss==='vault' ? 312 : coat ? 535 : short ? 409 : 463
    const flare = boss==='vault' ? 88 : player ? 35 : short ? 191 : coat ? 208 : 237
    const edge=[], seam=[], sheen=[], hemRidge=[], cloth=[]
    let previous
    for (let i=0;i<=8;i++) {
      const t=i/8, band=[]
      for (let j=0;j<=23;j++) {
        const u=j/23
        const angle=.012+(PI-.012)*u+(.52+.24*t)*t*(1-u)+.064*sin(7*u)*t
        const sweep=sin(angle)**2*t*t
        // Two pleats at different angles keep the hem from reading as
        // a cone. The vent rises on the side that catches the wind.
        const peak=sin(u*13+side*.53)
        const x=side*sin(angle)*(waist+4+flare*(.46*t+.54*t*t)+31*peak*t*t)
        const y=belt-depth*t+18*t*t*cos(2*angle)
          +flare*sweep*(.39+.095*side+.2*sin(11*u+side*.7))
        const z=cos(angle)*(126*bulk+85*t)+sin(7*angle)*t*21-44*sweep
        band.push([x,y,z,t*t])
      }
      if (previous) {
        // Ink falls under the forearm and into the flipped-back lining.
        ribbon(band.slice(0,2),previous.slice(0,2),11,false)
        // A flash of scarlet along the inside lining and the back seam
        // keeps the armored silhouette readable as it turns away.
        if (redLining) {
          ribbon(band.slice(1,3),previous.slice(1,3),vermilion,false)
          ribbon(band.slice(2,6),previous.slice(2,6),i<4 ? 6 : 1,false)
        } else ribbon(band.slice(1,6),previous.slice(1,6),i<4 ? 6 : 1,false)
        ribbon(band.slice(5,8),previous.slice(5,8),11,false)
        if (redLining) {
          ribbon(band.slice(7,23),previous.slice(7,23),1,false)
          ribbon(band.slice(22),previous.slice(22),vermilion,false)
        } else ribbon(band.slice(7),previous.slice(7),1,false)
      }
      const [x,y,z,f]=band[0]
      edge.push([x,y,z+1,f])
      seam.push([x+side*(4+5*t),y,z+2,f])
      const tip=band[3]
      sheen.push([tip[0],tip[1],tip[2]+2,f])
      hemRidge.push([tip[0]+side*(1+5*sin(PI*t)),tip[1]+2,tip[2]+1,f])
      previous=band
      cloth.push(band)
    }
    // Pen marks fan out from the pinched waist and run with the fabric.
    for(const [from,to,reach,weight] of [[1,3,8,20],[3,7,7,10],[1,9,4,32],[2,6,5,19],[8,11,6,21],[16,13,7,18],[20,19,6,16]]) {
      const upper=[], lower=[]
      for(let i=0;i<=reach;i++) {
        const t=i/reach
        const index=from+(to-from)*(2*t-t*t)
        const k=Math.floor(index)
        const [x,y,z,f]=cloth[i][k].map((n,j)=>n+(cloth[i][k+1][j]-n)*(index-k))
        const offset=weight*sin(PI*t)
        upper.push([x*1.015,y,z*1.015,f])
        lower.push([x*1.015+side*offset*.62,y-offset,z*1.015,f])
      }
      ribbon(upper,lower,11,false)
    }
    // A deep, black return under each split front panel.
    const lining=edge.map(([x,y,z,f])=>[x+side*87*f,y+48*f,z-104*f,f])
    ribbon(edge,lining,11,false)
    ribbon(edge,seam,11,false)
    // Sharp folds run all the way to the vent and compress at the waist.
    const front=(x,y)=>point(x*side,y,22)
    tri(front(15,220),front(132,288),front(77,194),11)
    tri(front(16,208),front(90,302),front(64,216),11)
    tri(front(18,209),front(96,186),front(55,194),armored?silk:white)
    tri(front(61,137),front(11,205),front(23,172),armored?silk:white)
    tri(front(25,144),front(55,174),front(108,112),11)
    ribbon(sheen,hemRidge,side<0 ? scarlet : wine,false)
    ribbon(previous,previous.map(([x,y,z,f])=>[x*.998,y-7,z*.996,f]),11,false)
    // Angled welt pockets on each side of the jacket.
    const pocket = [61,96,122,143].map((x,i)=>point(side*x,166-6*i,short?10:18))
    strip(pocket,0,-13,wine)
    strip(pocket,0,3,scarlet)
  }
  if (short) {
    cut([[572,neck+14,81,7],[610,neck+12,76,12],[643,neck+9,75,19],
      [654,neck+7,72,19]],19,black,.1)
    cut([[632,neck+11,76,18],[637,neck+11,76,18]],19,silk,.1)
  } else {
    // The knot casts a triangular shadow on the folded linen.
    cut([[575,neck+15,81,8],[600,neck+16,81,14],[633,neck+9,78,15]],
      18,white,.08)
    cut([[631,neck+9,76,14],[636,neck+9,77,15]],18,11,.08)
    // Lift both the knot and its lower fold over the raised black-suit
    // placket. Leave room for the loose end to swing back in a gust.
    const lift=armored ? 9 : 0
    cut([[514,9,8,138*bulk+lift],[549,18,18,135*bulk+lift],[586,24,17,121*bulk],
      [601,16,15,111*bulk],[607,13,14,106*bulk]],12,11,.11)
    // The broad front blade floats above the shirt below its knot.
    const silkPoint=(x,y,h)=>[...point(x,y,h+lift),20+(519-y)/300]
    const edge = [belt-14,belt+3,belt+36,347,386,414,432,480,519]
      .map((y,i)=>[y,i===0 ? 0 : armored ? 12+(519-y)*.011 : 13+(519-y)*.045])
    const center=edge.map(([y])=>silkPoint(0,y,22))
    for (const s of [-1,1]) {
      const lane=armored ? 11 : s<0 ? black : silk
      ribbon(center,edge.map(([y,x])=>silkPoint(s*x,y,18)),lane,false)
    }
    ribbon([silkPoint(-19,414,27),silkPoint(16,417,27)],
      [silkPoint(-19,419,27),silkPoint(16,422,27)],armored?silk:gold,false)
  }
  // Black waistband and a polished rectangular clasp visible in the vent.
  cut([[71,waist+10,127*bulk],[83,waist+10,127*bulk],[101,waist+10,127*bulk]],20,11,.03)
  const z=129*bulk
  const clasp=[[-24,73,z],[24,73,z],[24,102,z],[-24,102,z]]
  ribbon(clasp,clasp.map(([x,y])=>[x*.7,88+(y-88)*.6,z+1]),gold)
  if(!player) {
    // Each vertex carries the index of its moving cross-section.
    const path=tiePattern(kind)
    if(boss==='ghost' || boss==='vault') path.forEach(point=>point[3]*=1.86)
    const row=sign=>path.map(([x,y,z,w],i)=>[x,y+sign*w,z+sign*w*.5,2+i])
    const low=row(-1), high=row(1)
    ribbon(low,high,redLining || boss==='ghost' ? vermilion : boss==='counter' || boss==='vault' ? ivory : 11,false)
    // A narrow silk reflection rolls along one folded edge.
    const fold=high.map(([x,y,z,k],i)=>[x,y-path[i][3]*.23,z+1,k])
    ribbon(high,fold,5,false)
  }
  for(const x of coat?[-61,61]:[0]) {
    for(const y of [belt-15,belt-98]) {
      const z=point(x,y,19)[2]
      cut([[-9,5,4],[0,10,7],[9,5,4]].map(([a,b,c])=>[a+y,b,c,z,x]),10,black,.07)
      cut([[y-5,3,2,z+6,x],[y,6,3,z+6,x],[y+5,3,2,z+6,x]],8,coat?gold:silk,.07)
    }
  }
  // Folded silk square visible at three-quarter angles.
  const outer=width-19
  const welt=[116,(116+outer)*.5,outer].map((x,i)=>point(x,439+i*4,10))
  strip(welt,0,-9,wine)
  const square=boss==='king' ? cobalt : armored ? silk : shirt
  tri(point(119,440,12),point(outer-10,462,10),point(outer,447,12),square)
  tri(point(125,442,13),point(outer-28,466,10),point(outer-14,445,14),square)
}
