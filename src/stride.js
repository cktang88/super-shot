// Averaged, mirrored cycles from six CMU trials. See docs/references.md.
// At sample zero the left ankle leads. Each row spans 1/16 of a stride.
// Millimetres and milliradians, in the actor's forward-facing frame.
// Root sway, rise, hip yaw/roll, shoulder yaw/roll, wrist Y/Z,
// elbow Z, ankle lift, ankle Z. Limb channels describe the left side.
const walk = [
  [ -13,  -18,  -97,  -81,   43,  -18,  -37, -130, -113,    1,  289],
  [  -6,  -14,  -79,  -23,   53,  -29,  -46, -116, -103,    2,  211],
  [   3,   -2,  -81,   40,   33,  -26,  -51,  -66,  -77,    3,  129],
  [   9,    9,  -51,   47,   -2,  -14,  -47,    6,  -41,    4,   54],
  [  11,   10,    3,   50,  -18,    1,  -31,   83,   -3,    6,  -18],
  [  10,    8,   49,   62,  -22,    9,   -3,  151,   30,    9,  -92],
  [   7,    6,   85,   75,  -22,   11,   26,  198,   55,   13, -167],
  [   3,    1,  106,   86,  -24,   15,   46,  219,   65,   28, -247],
  [  13,  -18,   97,   81,  -43,   18,   42,  199,   49,   40, -319],
  [   6,  -14,   79,   23,  -53,   29,   22,  163,   26,   84, -359],
  [  -3,   -2,   81,  -40,  -33,   26,   -5,  117,    3,  145, -315],
  [  -9,    9,   51,  -47,    2,   14,  -28,   65,  -21,  163, -215],
  [ -11,   10,   -3,  -50,   18,   -1,  -41,   10,  -49,  120,  -79],
  [ -10,    8,  -49,  -62,   22,   -9,  -44,  -42,  -74,   55,   90],
  [  -7,    6,  -85,  -75,   22,  -11,  -40,  -85,  -93,   24,  261],
  [  -3,    1, -106,  -86,   24,  -15,  -36, -114, -106,   28,  336],
]
const running = [
  [   3,   33,  -25,  -95,  141,  -19,   60,  -56, -195,   54,  253],
  [   2,   12,   -5,  -65,  134,  -38,   53,   -8, -166,   20,  197],
  [   2,  -22,   28,   -6,  107,  -47,   62,   76, -104,    2,   79],
  [   2,  -43,   49,   57,   82,  -51,   89,  174,  -15,    5,  -51],
  [   1,  -36,   52,   59,   10,  -50,  130,  232,   50,   25, -186],
  [  -3,   -8,   56,   57,  -77,  -35,  162,  246,   78,   70, -308],
  [  -4,   23,   27,   49, -129,  -18,  175,  234,   78,  125, -396],
  [  -3,   42,   12,   68, -146,   -5,  170,  214,   63,  194, -466],
  [  -3,   33,   25,   95, -141,   19,  141,  199,   39,  259, -501],
  [  -2,   12,    5,   65, -134,   38,  110,  169,    3,  327, -473],
  [  -2,  -22,  -28,    6, -107,   47,   76,  132,  -34,  372, -383],
  [  -2,  -43,  -49,  -57,  -82,   51,   55,   87,  -69,  371, -259],
  [  -1,  -36,  -52,  -59,  -10,   50,   53,   34, -113,  325, -148],
  [   3,   -8,  -56,  -57,   77,   35,   59,  -18, -160,  245,  -41],
  [   4,   23,  -27,  -49,  129,   18,   65,  -56, -196,  160,   83],
  [   3,   42,  -12,  -68,  146,    5,   70,  -70, -212,   97,  207],
]

// Periodic Catmull-Rom interpolation keeps velocity continuous at the seam.
// The opposite arm and leg are half a cycle away.
function curve(table,phase,col) {
  const n=Math.floor(phase), t=phase-n
  const a=table[(n-1)&15][col], b=table[n&15][col]
  const c=table[(n+1)&15][col], d=table[(n+2)&15][col]
  return .001*(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a))))
}

export class Stride {
  constructor() {
    this.limbs=[{},{}]
    this.sample(0,0,0)
  }

  sample(phase,run,weight) {
    const at=phase*8/Math.PI
    // In a run, maximum separation precedes ground contact by ~1 sample.
    const channel=(col,shift=0)=>curve(walk,at+shift,col)*(1-run)+curve(running,at+1+shift,col)*run
    this.weight=weight
    this.run=run
    this.x=channel(0)
    this.y=channel(1)
    this.yaw=channel(2)
    this.roll=channel(3)
    this.chest=channel(4)
    this.tilt=channel(5)
    for(let i=0;i<2;i++) {
      const limb=this.limbs[i], shift=i===0 ? 8 : 0
      limb.wristY=channel(6,shift)
      limb.wristZ=channel(7,shift)
      limb.elbowZ=channel(8,shift)
      limb.lift=channel(9,shift)
      limb.depth=channel(10,shift)
    }
  }
}
