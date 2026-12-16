// Both above-ground and underground lines use this car. Dimensions in
// metres, X along the line, railhead at Y = 0, leading cab at X = 0.
// Model the two skins separately. Every window is an aperture all the way
// through, including the small windows in the sliding doors.
const steel='#9ba9b1', bright='#d3dada', shadow='#556572', rubber='#222c34'
const tube='#fffde2', weave='#546f79', sides=[-1,1]
export const carLength=17.4
export const carDeck=.8

function windowRim(b,x,y,z,w,h) {
  // Form a chamfered gasket around each opening. A narrow pair of reflected
  // strips marks the surface of the clear glass without obscuring the aisle.
  const W=w/2,H=h/2
  b.panel(x,y-H-.018,z,w+.09,.046,rubber)
  b.panel(x,y+H+.017,z,w+.09,.045,rubber)
  for(const s of sides) {
    b.panel(x+s*(W+.018),y,z,.046,h,rubber)
    for(const t of sides) {
      const p=x+s*W,q=y+t*H
      b.face([[p,q,z],[p-s*.084,q,z],[p,q-t*.084,z]],rubber)
    }
  }
  b.panel(x,y+H-.048,z-.042,w-.13,.03,tube)
  b.bar(x-W+.084,y+H-.28,x-W+.18,y+H-.103,z-.042,.035,0,bright)
}

// The middle carriage has a working platform door on station trains.
// Use the same leaf and window dimensions as the fixed doors.
export const doorway=1.84-carLength*1.5
export function doorLeaf(b,s) {
  const u=s*.414
  b.box(u,1.159,1.42,.815,.714,.105,steel)
  b.box(u,2.708,1.42,.815,.198,.105,steel)
  for(const t of sides)b.box(u+t*.35,2.061,1.42,.115,1.096,.105,steel)
  windowRim(b,u,2.063,1.486,.58,1.09)
  b.box(s*.011,1.795,1.395,.019,2,.11,rubber)
}

function carriageSide(b,operable) {
  b.box(0,2.967,1.427,16.88,.354,.146,steel)
  b.panel(0,3.08,1.509,16.78,.059,shadow)
  b.box(0,.775,1.443,16.8,.092,.141,shadow)
  for(let i=-4;i<=4;i++) {
    const x=i*1.84
    // Slight set-back between door jambs. Separate leaves, seals and
    // thresholds create a reveal when seen from down the platform.
    if(i%2) {
      for(const s of sides) {
        b.box(x+s*.87,1.798,1.426,.1,2,.16,shadow)
        if(operable && i===1) {
          // Recessed pockets, rub strips and the contrasting threshold.
          b.box(x+s*.806,1.8,1.418,.062,2,.17,rubber)
          b.box(x+s*.8,1.8,1.507,.028,2,.022,bright)
          if(s>0)b.box(x,.808,1.26,1.49,.015,.302,'#e4bd58')
        } else b.at(x,0,0,0,()=>doorLeaf(b,s))
      }
      b.panel(x,2.825,1.514,1.81,.078,rubber)
      b.box(x,.811,1.473,1.66,.031,.124,bright)
    } else {
      b.box(x,1.221,1.429,1.84,.836,.142,steel)
      for(const s of sides) b.box(x+s*.846,2.217,1.429,.148,1.16,.142,steel)
      windowRim(b,x,2.214,1.516,1.54,1.15)
      b.panel(x,2.545,1.45,1.54,.043,shadow)
      b.panel(x,1.461,1.51,1.84,.127,weave)
      for(let row=0;row<4;row++)b.panel(x,.9+row*.112,1.511,1.84,.037,bright,.4)
      // Longitudinal benches with a dark toe space, sloped backs, and
      // stanchions curving out to the overhead rail at each end.
      b.box(x,1.149,1.105,1.62,.127,.487,shadow)
      b.box(x,1.239,1.091,1.62,.089,.464,weave,.037)
      b.box(x,1.451,1.284,1.62,.398,.104,weave,.034)
      for(const t of sides) {
        const u=x+t*.82
        b.box(u,1.698,.829,.041,1.796,.041,bright)
        b.bar(u,2.585,u,2.829,.858,.04,.056,steel)
        b.box(u,1.439,1.106,.049,.052,.527,bright)
      }
      for(const t of sides)b.panel(x+t*.27,1.46,1.228,.016,.34,shadow)
    }
  }
  b.box(0,2.833,.828,16.69,.043,.05,steel)
  b.box(0,3.021,.958,16.625,.047,.194,tube)
  for(const s of sides) {
    b.box(s*8.346,1.809,1.429,.148,2.008,.142,steel)
    b.box(s*6.093,.449,1.036,2.555,.456,.494,rubber)
    for(const offset of [-.735,.735]){
      const x=s*6.093+offset
      b.ring(x,.319,.79,.319,.319,rubber,12)
      b.ring(x,.319,.799,.219,.121,shadow,12)
    }
  }
}

function cab(b,front) {
  b.box(0,1.206,0,2.947,.882,.166,front?shadow:rubber,.075)
  b.box(0,2.917,0,2.955,.457,.166,rubber,.074)
  for(const s of sides){
    b.box(1.397*s,2.163,0,.127,1.058,.156,rubber)
    b.box(.47*s,2.163,0,.117,1.058,.156,rubber)
    b.box(s*.91,2.15,0,.785,.977,.067,'#475766')
    b.panel(.91*s,2.576,.054,.732,.061,bright)
    b.bar(.78*s,1.674,1.14*s,2.261,.07,.038,.025,rubber)
    b.ring(1.009*s,1.26,.088,.17,.17,rubber,14)
    b.ring(1.009*s,1.26,.094,.106,.106,front?tube:shadow,14)
    b.box(.4*s,1.77,.102,.044,2.025,.092,steel)
  }
  b.box(0,1.181,.079,.759,.846,.072,steel)
  b.box(0,2.681,.081,.76,.208,.068,steel)
  b.box(0,.642,0,2.791,.202,.236,rubber,.07)
  b.box(0,.531,.069,.736,.123,.273,shadow)
}

export function drawTrain(b,count=4,operable=false) {
  for(let i=0;i<count;i++) b.at(-carLength*(i+.5),0,0,0,()=>{
    b.box(0,.701,0,16.931,.198,2.968,shadow,.055)
    b.box(0,.46,0,9.475,.352,2.39,rubber)
    b.box(0,3.159,0,16.901,.167,3.02,bright,.073,.98)
    b.box(0,3.292,0,16.51,.148,2.746,steel,.095,.91)
    for(let j=-3;j<=3;j+=2) {
      if(operable && i===1 && j===1) continue
      b.box(j*1.84,1.914,0,.047,2.265,.047,steel)
      b.box(j*1.84,.826,0,.115,.066,.115,rubber)
    }
    for(const s of sides) {
      b.at(0,0,0,s<0?Math.PI:0,()=>carriageSide(b,operable && i===1 && s>0))
      if((i===0 && s>0)||(i===count-1 && s<0)){
        b.at(8.366*s,0,0,s*Math.PI/2,()=>cab(b,s>0))
      }else{
        b.box(s*8.369,1.963,0,.113,2.287,2.826,shadow,.021)
      }
    }
    if(i){
      b.box(8.7,1.888,0,.603,2.282,2.623,rubber)
      for(let j=-2;j<=2;j++) b.box(8.7+j*.105,1.895,0,.057,2.341,2.744,shadow)
    }
  })
}
