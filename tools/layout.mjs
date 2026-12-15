// Run with node tools/layout.mjs. Sample each floor separately so a
// bridge never contributes walkable area to a void on the other floor.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { maps, arenas } from '../src/levels.js'
import { Space, vec, up } from '../src/space.js'

const ink='#1b3044', low='#6e8397', glass='#1487ba'
const colors=['#87d9c0','#e0ebee','#f5d598','#ee9982']
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" width="1536" height="1872" viewBox="0 0 1536 1872" font-family="Arial,sans-serif">
<title>Last Shot • Opening sightlines</title>
<rect width="100%" height="100%" fill="#f1f2ef"/>`]
const label=(x,y,value,size=17,weight=400,color=ink)=>svg.push(
  `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}">${value}</text>`)
const box=(x,y,w,h,color)=>svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`)
const dot=(x,z,r,color)=>svg.push(`<circle cx="${x}" cy="${z}" r="${r}" stroke="white" stroke-width=".11" fill="${color}"/>`)
const position=([x,z,y=0])=>vec(x,y,z)
label(40,59,'LAST SHOT    /    OPENING SIGHTLINES',36,700)
label(40,97,'Colour shows how many of the three opening positions overlook each patch of walkable floor after breakables are gone.',21)
const legend=['0 visible','1 visible','2 visible','3 visible','Tall cover','Low cover','Glass','Enemy','Player']
legend.forEach((word,i)=>{
  const x=40+164*i
  box(x,126,21,21,[...colors,ink,low,glass,'#b52639','#2156b4'][i])
  label(x+30,143,word,18,600)
})

for (const [index,map] of maps.entries()) {
  const space=new Space(map), [w,d]=map.bounds
  const start=position(map.start ?? [0,d-3.2])
  const spawns=map.spawns.map(position)
  const first=map.waves[0].filter(slot=>slot[2]===0).map(([n])=>spawns[n])
  const name=arenas[index]
  for(const [i,p] of spawns.entries()) {
    assert.ok(Number.isFinite(space.route(start,p).distance),name+' spawn '+i+' is unreachable')
  }
  for(const [floor,y] of [...new Set([0,...spawns.map(p=>p.y)])].sort((a,b)=>a-b).entries()) {
    const title=name+(map.stairs ? (floor?'   /   Upper':'   /   Ground') : '')
    const left=24+index%3*500,top=174+548*(index<3?0:1+floor)
    box(left,top,488,536,'white')
    label(left+20,top+36,title,23,700)
    const scale=Math.min(434/(2*w),426/(2*d))
    svg.push(`<g transform="translate(${left+244} ${top+271}) scale(${scale})">`)
    box(-w,-d,2*w,2*d,'#f1f4f6')
    const cells=new Set(),counts=[0,0,0,0],paths=colors.map(()=>[])
    const eyes=first.map(p=>up(p,1.45)), origin=up(start,1.45)
    let seen=0
    // Movement tolerates small height differences on a step. For this
    // plan only include the actual decks, excluding tops of kiosk walls.
    const decks=map.boxes.filter(([,,,,h,base=0])=>Math.abs(base+h-y)<.001)
    for(let z=-d+.125;z<d;z+=.25) {
      let last=-1,begin
      for(let x=-w+.125;x<=w+.125;x+=.25) {
        const p=vec(x,y,z)
        let n=-1
        const supported=!floor || decks.some(([cx,cz,a,b])=>Math.abs(x-cx)<a/2 && Math.abs(z-cz)<b/2)
        if(supported && Math.abs(x)<=w-.33 && Math.abs(z)<=d-.33 && space.walkable(p,p,.33)) {
          const sample=up(p,1.45)
          n=eyes.filter(eye=>space.clear(eye,sample)).length
          if(space.clear(origin,sample)) seen++
          counts[n]++
          cells.add((z+d-.125)*4*256+(x+w-.125)*4)
        }
        if(last===n) continue
        if(last>=0) paths[last].push('M'+begin+' '+(z-.125)+'h'+(x-.125-begin)+'v.25H'+begin+'Z')
        last=n
        begin=x-.125
      }
    }
    // A disconnected patch flags a pocket or balcony sealed by new cover.
    const total=cells.size,queue=[cells.values().next().value]
    cells.delete(queue[0])
    for(const c of queue) for(const delta of [-1,1,-256,256]) if(cells.delete(c+delta)) queue.push(c+delta)
    assert.equal(cells.size,0,title+' has disconnected floor cells')
    paths.forEach((path,i)=>svg.push(`<path fill="${colors[i]}" shape-rendering="crispEdges" d="${path.join('')}"/>`))
    for(const [x,z,a,b,h,base=0] of map.boxes) {
      if(base===y) box(x-a/2,z-b/2,a,b,h>=1.45?ink:low)
    }
    for(const [x,z,a,b,,axis] of map.stairs??[]) {
      const dx=axis.endsWith('x')?1:0
      box(x-a/2,z-b/2,a,b,'#b9cbd6')
      for(let i=0;i<12;i++)box(x-a/2+i*a*dx/12,z-b/2+i*b*(1-dx)/12,dx?.09:a,dx?b:.09,low)
    }
    for(const [x,z,a,b,,kind,base=0] of map.props) {
      if(kind==='glass' && base===y)box(x-Math.max(.16,a)/2,z-Math.max(.16,b)/2,Math.max(.16,a),Math.max(.16,b),glass)
    }
    for(const p of first) if(p.y===y)dot(p.x,p.z,.47,'#b52639')
    if(start.y===y)dot(start.x,start.z,.52,'#2156b4')
    svg.push('</g>')
    const pct=n=>Math.round(100*n/total)+'%'
    const result=pct(seen)+' visible from start     /     '+pct(counts[3])+' visible to all three'
    label(left+20,top+516,result,16,500)
    console.log(title,result)
  }
}
label(40,1850,'Sampled at 0.25 m intervals and 1.45 m above the floor. Each plan is scaled to fit. Visibility changes as the actors move.',17)
writeFileSync(new URL('../docs/sightlines.svg',import.meta.url),svg.join('\n')+'\n</svg>\n')
