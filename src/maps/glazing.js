// The glass itself belongs to Breakables. These channels, jambs and clamp
// plates stay behind when the pane goes. Derive every seat from the same
// rectangle as the collision surface, including raised counter windows.
export function glazing(b, panes, frame, trim, foot=0) {
  for (const [x,z,w,d,h,,base=0] of panes) {
    const span=Math.max(w,d)
    const rail=h<=1.15
    b.at(x,base,z,d>w?Math.PI/2:0,()=>{
      const edge=span/2-.031
      b.metal.box(0,.026,0,span,.052,.09,frame,.006)
      b.metal.box(0,h-.019,0,span,.059,.098,frame,.008)
      b.metal.box(0,h+.015,0,span+.012,.018,.107,trim,.007)
      for (const s of [-1,1]) {
        const post=s*edge
        b.metal.box(post,(h-foot)/2,0,.069,h+foot,.089,frame,.008)
        b.metal.box(post,.051-foot,0,.104,.102,.123,trim,.011)
        for (const v of [.144,h-.153]) {
          b.metal.box(post-s*.044,v,0,.118,.069,.072,trim,.008)
          for(const side of [-1,1]) b.metal.box(post-s*.075,v,side*.037,.024,.024,.006,frame,.005)
        }
      }
      if (rail) {
        b.metal.box(0,.085,0,span,.116,.118,frame)
        b.metal.box(0,.147,0,span,.016,.122,trim)
      }
    })
  }
}
