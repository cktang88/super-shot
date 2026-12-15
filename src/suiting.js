// Seam coordinates share the chest sculpt's local millimetre space. The
// fourth coordinate weights the hem deformation in the vertex shader.
export function suiting({kind,cut,tri,ribbon,waist,width,bulk,neck}) {
  const coat=kind==='warden', short=kind==='runner'
  const {sin,cos,PI,sqrt,max}=Math
  const white=4, black=3, silk=5, wine=6, gold=7, scarlet=8
  const shirt = short ? black : white
  const facing = coat ? black : short ? wine : silk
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
  const spread = y=>Math.min(72,5+(y-belt)*.219)
  for(const side of [-1,1]) {
    const inner=seams.map(y=>point(0,y,5))
    const outer=seams.map(y=>point(side*spread(y),y,6))
    ribbon(inner,outer,shirt,false)
    const line = seams.map(y=>point(side*spread(y),y,10))
    const apex = coat ? 173 : short ? 112 : 142
    const fold = [[3,belt],[63,346],[88,385],[112,432],[apex,coat?518:491],
      [95,coat?495:511],[apex-19,539],[94,578],[73,603]].map(([x,y])=>point(side*x,y,9))
    const ridge = seams.map(y=>point(side*(spread(y)+Math.min(9,(y-belt)*.1)),y,17))
    ribbon(line,ridge,short?scarlet:black,false)
    ribbon(ridge,fold,facing,false,true)
    strip(fold,side*2,0,coat?wine:scarlet)
    // Notch and upper collar curl past the shoulder towards the nape.
    const start = point(side*96,coat?495:511,18)
    tri(start,point(side*(apex-19),539,17),point(side*70,550,23),black)
    if(!short) {
      const leaf = [[2,575,18],[52,602,14],[66,573,22],[48,511,24],[20,557,26]]
        .map(([x,y,z])=>point(side*x,y,z))
      for(let k=1;k<4;k++)tri(leaf[0],leaf[k],leaf[k+1],white)
      strip(leaf.slice(2,4),-side*2,-2,silk)
    }
    // Slightly flared double vent, with an oxblood lining that peeks out
    // at the edges. The runner wears a short waist-length jacket.
    const depth = coat ? 429 : short ? 300 : 345
    let previous
    for (let i=0;i<=8;i++) {
      const t=i/8, band=[]
      for (let j=0;j<=23;j++) {
        const u=j/23
        const angle=.012+(PI-.012)*u+.264*t*t*(1-u)+.038*sin(7*u)*t
        const x=side*sin(angle)*(waist+3+(short?10:coat?59:44)*t)
        const y=belt-depth*t+(short?17:33)*t*t*cos(2*angle)
        const z=cos(angle)*(121*bulk+(short?6:52)*t)+sin(7*angle)*t*7
        band.push([x,y,z,t*t])
      }
      if (previous) ribbon(band,previous,i===8 && coat ? .91 : 1,false)
      previous=band
    }
    ribbon(previous,previous.map(([x,y,z,f])=>[x*.998,y-5,z*.996,f]),wine,false)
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
    // Cloth knot, tie blade, and a pin lit by a small gold accent.
    cut([[514,9,8,138*bulk],[530,17,16,134*bulk],[554,22,17,121*bulk],
      [567,18,13,112*bulk]],12,black,.11)
    const edge = seams.filter(y=>y<=519).map(y=>[y,Math.min(spread(y)-2,13+(519-y)*.046)])
    const center=edge.map(([y])=>point(0,y,17))
    for (const s of [-1,1]) ribbon(center,edge.map(([y,x])=>point(s*x,y,12)),s<0?black:silk,false)
    strip([point(-19,414,22),point(16,417,22)],0,5,gold)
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
  tri(point(119,440,12),point(outer-10,462,10),point(outer,447,12),short?black:white)
  tri(point(125,442,13),point(outer-28,466,10),point(outer-14,445,14),short?black:white)
}
