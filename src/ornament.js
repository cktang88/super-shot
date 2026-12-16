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
      signet(a,0,78,46.3,7.4,6.4)
      // A double pinline around the recessed black panel.
      for(const s of [-1,1]) {
        a.loft('ink',8,[[-108,1,1,16*s,75],[-94,1.25,1.5,16*s,75],[-49,1.3,1.5,17*s,75]])
        a.loft('brass',8,[[-101,.8,.65,17*s,75],[-48,.8,.65,18*s,75]])
      }
      break
    case 'stream':
      signet(m,0,81,72,7.5,7)
      for(const s of [-1,1]) {
        signet(m,23.6*s,78,-103,17,6,0,s*half)
        for(let i=0;i<3;i++) {
          const z=-49+i*12
          m.loft(i===1?'brass':'ink',8,[[z,1.2,4,22*s,80],[z+4,1.65,5,22*s,81]])
        }
      }
      break
    case 'lance':
      m.at(0,132,0,0,0,0,()=>{
        band(m,22,21.7)
        for(const z of [-134,-128]) band(m,z,14.65)
        // Radial fluting and alternating enamel inserts around the dark glass.
        for(let i=0;i<24;i++) {
          const angle=Math.PI*i/12
          m.at(19*Math.cos(angle),19*Math.sin(angle),30,0,0,angle,()=>{
            m.loft(i%3?'graphite':'polish',6,[[-1,2,1.85],[1,1.9,1.85],[2.4,.94,1.23]])
          })
        }
      })
      break
    case 'scatter':
      signet(b,0,96,-35,9.3,24,-half+.048)
      for(const s of [-1,1]) {
        signet(a,23*s,75,-62,19,7,0,s*half)
        m.loft('brass',10,[[60,1.1,1.5,13*s,77],[73,1.1,1.3,13*s,75],
          [105,1.25,1.5,12*s,66],[137,.7,.7,12*s,53]])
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
