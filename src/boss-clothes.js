// Extra trim is cut directly into the same skinned drawing as the suit.
// Its three screen inks survive the armor and guard palette changes.
export const vermilion=13, ivory=14, cobalt=15
const ink=11, satin=5

// Creased felt, turned brim, grosgrain ribbon and enamel pin. Attach all
// layers to the head so the brim tips with the wearer's gaze.
export function homburg({tri,ribbon}) {
  const ring=(rx,rz,y,turn=0,crease=0)=>Array.from({length:32},(_,i)=>{
    const a=Math.PI*i/16, x=Math.sin(a), z=Math.cos(a)
    return [rx*x,y+turn*x*x+crease*z,rz*z-7]
  })
  const brim=ring(162,179,47,24,-9)
  const crown=ring(111,127,58,6,-9)
  ribbon(ring(99,115,44,5,-9),brim,ink)
  const rim=ring(162,179,52,24,-9)
  ribbon(brim,rim,ivory)
  ribbon(rim,crown,satin)
  const top=ring(93,101,192,9,-4)
  ribbon(crown,top,ink)
  const ridge=ring(79,92,198,7,-4)
  ribbon(top,ridge,satin)
  const inset=ring(31,74,180,2,-4)
  ribbon(ridge,inset,ink)
  for(let i=0;i<inset.length;i++) tri(inset[i],inset[(i+1)%inset.length],[0,169,-7],satin)
  const band=ring(114,129,61,6,-9)
  const seam=ring(109,124,94,6,-9)
  ribbon(band,seam,cobalt)
  ribbon(seam,ring(108,123,101,6,-9),ivory)
  const pin=[[37,102,115],[56,73,112],[77,93,93],[56,111,111]]
  for(let i=0;i<4;i++) tri(pin[i],pin[(i+1)%4],[57,94,120],ivory)
}

// Turned storm collar, cut low at the front to keep the shirt exposed.
// Three stacked sleeve bands repeat the stripes along the collar lip.
export function stormCollar({ribbon}) {
  for(const s of [-1,1]) {
    const base=[[78,558,113],[142,547,51],[169,543,-31],[115,527,-108],[0,531,-130]]
    const crest=[[82,599,117],[131,677,36],[140,714,-57],[121,731,-121],[0,744,-150]]
    const side=p=>p.map(([x,y,z])=>[s*x,y,z])
    const inner=crest.map(([x,y,z])=>[x*.91,y-8,z*.91])
    const lip=crest.map((p,i)=>p.map((v,j)=>v*.91+base[i][j]*.09))
    ribbon(side(base),side(lip),satin,false)
    ribbon(side(lip),side(crest),vermilion,false)
    ribbon(side(crest),side(inner),ink,false)
    ribbon(side(inner),side(base),ink,false)
  }
}

// The long end uses the same moving control points as the narrow tie.
export function scarf({ribbon}) {
  const band=(y,w,d,t)=>Array.from({length:20},(_,i)=>{
    const a=Math.PI*i/10, z=Math.cos(a)
    return [w*Math.sin(a),y+t*Math.sin(a)-18*z,12+d*z]
  })
  const rows=[band(559,85,94,35),band(594,107,111,28),
    band(607,99,106,-10),band(644,105,108,-6),band(675,92,96,5),band(681,79,85,3)]
  for(let i=1;i<rows.length;i++) ribbon(rows[i-1],rows[i],i===2 ? 6 : vermilion)
}
