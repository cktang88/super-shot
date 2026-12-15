// Each fold is a tapered mark wrapped around a sleeve or trouser leg.
// Coordinates are azimuth and height in the joint's local section. The
// middle control steers the stroke, the last value gives its nib width.
const sleeves = [
  [-1.47,-30,-.82,-12,.42,-81,11],
  [-1.12,-38,-.49,-27,.15,-75,5],
  [-1.26,-42,-.17,-58,.64,-127,13],
  [.82,-88,1.68,-46,2.88,-103,6],
  [1.11,-147,1.53,-89,2.02,-67,9],
  [-1.42,-270,-.47,-253,.66,-282,15],
  [-1.05,-283,-.25,-264,.45,-283,6],
  [-.69,-225,-.38,-260,.97,-284,11],
  [.44,-279,1.43,-247,2.19,-256,9],
  [1.71,-273,2.15,-250,2.74,-178,10],
]
const cuffs = [
  [-1.82,-21,-.68,-74,.29,-64,17],
  [-1.29,-52,-.32,-83,.82,-62,6],
  [-.91,-108,-.19,-77,.77,-69,12],
  [-.42,-59,.37,-34,1.61,-30,12],
  [.13,-58,.84,-44,1.44,-50,6],
  [.83,-63,1.35,-89,1.82,-161,11],
  [1.31,-66,2.15,-136,2.92,-74,9],
  [1.89,-35,2.53,-48,3.35,-31,11],
  [-1.34,-176,-1.02,-218,-.11,-256,7],
  [2.43,-243,1.27,-255,.07,-243,11],
  [-.35,-247,.21,-265,1.83,-255,7],
]
const thighs = [
  [-1.02,-89,-.18,-49,.88,-87,15],
  [-.94,-89,-.11,-62,.61,-94,6],
  [-1.14,-83,-.55,-86,.33,-131,11],
  [-.9,-86,-.36,-114,-.13,-166,6],
  [.13,-150,.42,-209,.31,-349,9,12],
  [1.01,-119,1.24,-215,.94,-341,12,12],
  [-1.15,-359,-.32,-403,.57,-390,15],
  [-.81,-373,-.18,-414,.96,-398,6],
  [.06,-396,.98,-388,1.37,-328,12],
  [.39,-387,.74,-376,1.08,-340,8,12],
  [-.49,-423,.29,-466,1.17,-419,9],
  [-.92,-411,-.54,-454,.52,-463,5],
  [1.56,-389,2.44,-413,3.34,-370,17],
  [1.76,-411,2.42,-427,3.56,-386,9],
]
const calves = [
  [-1.25,-115,-.71,-42,.19,-41,10],
  [-.78,-86,-.27,-41,.39,-38,7],
  [-1.07,-107,-.27,-56,.53,-73,5],
  [-.47,-64,.19,-61,1.01,-33,6],
  [.04,-44,.62,-56,1.21,-130,11],
  [1.57,-91,2.23,-26,3.22,-26,12],
  [.39,-128,.53,-214,.08,-294,8,12],
  [.97,-98,1.24,-179,.82,-271,11,12],
  [-1.43,-339,-.26,-336,.49,-364,12],
  [-.57,-333,.09,-328,.56,-273,8,12],
  [.38,-359,.94,-316,2.08,-281,9],
  [.68,-353,1.32,-342,2.19,-353,7],
]
const sets = { sleeve:sleeves, cuff:cuffs, thigh:thighs, calf:calves }
const {sin,cos,PI} = Math

export function creases(rows,panel,side,ribbon) {
  function onCloth(a,y) {
    let j=1
    while(j<rows.length-1 && y>rows[j][0]) j++
    const lo=rows[j-1], hi=rows[j]
    const f=(y-lo[0])/(hi[0]-lo[0])
    const at=i=>(lo[i]??0)*(1-f)+(hi[i]??0)*f
    // The air gap is small enough for the far side of each stroke to
    // tuck into the silhouette at grazing angles.
    return [at(4)+side*sin(a)*(at(1)+2.1),y,at(3)+cos(a)*(at(2)+2.1)]
  }
  for(const [a,b,c,d,e,f,w,ink=11] of sets[panel]) {
    const lower=[], upper=[]
    const count=6
    for(let i=0;i<=count;i++) {
      const t=i/count, u=1-t
      const angle=a*u*u+2*c*t*u+e*t*t
      const height=b*u*u+2*d*t*u+f*t*t
      const width=sin(PI*t)*w*.81
      const rise=(d-b)*u+(f-d)*t
      const run=((c-a)*u+(e-c)*t)*65
      const scale=width/Math.hypot(rise,run)
      lower.push(onCloth(angle-rise*scale/65,height+run*scale))
      upper.push(onCloth(angle+rise*scale/65,height-run*scale))
    }
    ribbon(lower,upper,ink,false)
  }
}
