// Stepped black enamel, a bright lip and a faceted lozenge. Ornaments
// belong to their underlying animated layer, including during a handoff.
const half=Math.PI/2
function signet(m,x,y,z,w,h,rx=0,ry=0) {
  m.at(x,y,z,rx,ry,0,()=>{
    m.loft('ink',4,[[-1.6,w,h],[.48,w,h]],0,0)
    m.loft('brass',4,[[.44,w*.85,h*.85],[1,w*.74,h*.74]],0,0)
    m.loft('ink',4,[[.97,w*.57,h*.57],[1.22,w*.57,h*.57]],0,0)
    m.loft('polish',4,[[1.2,w*.36,h*.39],[1.92,w*.08,h*.09]],0,0)
  })
}

function band(m,z,r,h=r) {
  m.loft('ink',32,[[z-4,r-.45,h-.45],[z-3,r,h],[z+3,r,h],[z+4,r-.45,h-.45]])
  m.loft('brass',32,[[z-1.45,r,h],[z-.75,r+.55,h+.55],[z+.75,r+.55,h+.55],[z+1.45,r,h]])
}

export function ornament(kind,m,a,b) {
  switch(kind) {
    case 'pulse':
      // Raised lozenges on both flanks of the slide, between the port and
      // the rear serrations, with a double pinline along the lower edge.
      for(const s of [-1,1]) {
        signet(a,14*s,78,-46,8.4,4.6,0,s*half)
        a.loft('ink',8,[[-196,.9,1.2,14.1*s,70.6],[-22,.9,1.2,14.1*s,70.6]])
        a.loft('brass',8,[[-192,.8,.65,14.4*s,70.6],[-26,.8,.65,14.4*s,70.6]])
      }
      signet(a,0,90.4,19.4,4.6,1.8)
      break
    case 'stream':
      for(const s of [-1,1]) {
        signet(m,19*s,82,-36,12,6.4,0,s*half)
        // A brass pinline set into the pressed rib of the receiver.
        m.loft('brass',8,[[-138,.7,.8,19.3*s,92],[96,.7,.8,19.3*s,92]])
        for(let i=0;i<3;i++) {
          const z=-206.5+i*13
          m.loft(i===1?'brass':'ink',8,[[z-1,1.2,3.6,17.6*s,74],[z+1,1.2,3.6,17.6*s,74]])
        }
      }
      signet(m,0,84,117.4,6,6)
      break
    case 'lance':
      m.at(0,134,0,0,0,0,()=>{
        band(m,22,20.7)
        for(const z of [-242,-236]) band(m,z,15.65)
        // Radial fluting and alternating enamel inserts around the eyepiece.
        for(let i=0;i<24;i++) {
          const angle=Math.PI*i/12
          m.at(17.6*Math.cos(angle),17.6*Math.sin(angle),37,0,0,angle,()=>{
            m.loft(i%3?'graphite':'polish',6,[[-1,2,1.85],[1,1.9,1.85],[2.4,.94,1.23]])
          })
        }
      })
      for(const s of [-1,1]) signet(m,26*s,72,-222,10,6,0,s*half)
      break
    case 'scatter':
      signet(m,0,106,-96,7,22,-half)
      for(const s of [-1,1]) {
        signet(m,16.6*s,68,-48,14,8,0,s*half)
        m.loft('brass',10,[[40,1,1.2,15.4*s,80],[130,1,1.2,17.05*s,74],
          [200,1,1.2,18.65*s,67],[262,1,1.2,19.85*s,60]])
      }
      break
    case 'maul':
      band(m,-127,19.4)
      band(m,-142,20.1)
      band(m,-325,32.7)
      band(m,-574,43.8)
      for(let i=0;i<6;i++) {
        const angle=i*Math.PI/3
        m.at(0,0,0,0,0,angle,()=>{
          signet(m,0,20.45,-175,6,21,-half+.055)
          m.loft('ink',6,[[-299,.5,.65,0,29.8],[-237,2,1.4,0,23.4],[-193,.65,.55,0,21]])
        })
      }
      break
    case 'saber':
      m.at(0,-7,-110,0,0,0,()=>band(m,0,25.45,72.55))
      for(const s of [-1,1]) {
        signet(m,25*s,-7,-110,10,22,0,s*half)
        m.loft('ink',4,[[-517,.1,.3,s*9.5,2.3],[-235,1.8,4.8,s*12.6,.71],
          [-192,1.9,5.7,s*13.1,.46],[-123,1,1,s*13.9,0]],0,0)
        signet(m,s*15.3,0,-172,22,7,0,s*half)
      }
  }
}
