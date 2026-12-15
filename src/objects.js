const half = Math.PI / 2
// Geometry is in millimetres. The palm offsets and resting heights use metres,
// with the resting orientation applied about the model's bounding-box centre.
export const objectProfiles = {
  mug: {
    name: 'Mug', build: mug, position: [-.086,.031,-.033], rotation: [1.98,.1,.55],
    twist: 1.03, open: .13, ground: [half,.32,0], height: .0568, spin: 10,
  },
  phone: {
    name: 'Phone', build: phone, position: [-.012,.036,-.013], rotation: [1.72,.33,.02],
    twist: .98, open: .14, ground: [Math.PI,1.16,0], height: .0446, spin: 8.4,
  },
  stapler: {
    name: 'Stapler', build: stapler, position: [-.012,.061,-.013], rotation: [1.63,.36,-1.32],
    twist: 1.04, open: .24, ground: [0,1.25,0], height: .03685, spin: 10.5,
  },
  can: {
    name: 'Soda Can', build: can, position: [-.011,.039,-.014], rotation: [2.06,.1,.12],
    twist: 1.08, open: .27, ground: [half,-.32,0], height: .0701, spin: 13.7,
  },
  brick: {
    name: 'Brick', build: brick, position: [-.022,.056,-.012], rotation: [1.57,.23,.37],
    twist: 1.02, open: .39, ground: [0,1.18,0], height: .0344, spin: 7.9,
  },
  book: {
    name: 'Book', build: book, position: [-.069,.063,-.033], rotation: [1.58,.12,.54],
    twist: 1.06, open: .23, ground: [0,-.48,0], height: .023, spin: 8.8,
  },
}

// Helpers follow Shape's local section axis. The face of each flat object
// points along +Y. Thin layers separate material edges without extra meshes.
function face(m, x, y, z, draw) {
  m.at(x, y, z, -half, 0, 0, draw)
}
function disc(m, paint, z, radius, thickness, n=24, height=radius) {
  m.loft(paint,n,[[z-thickness/2,radius,height],[z+thickness/2,radius,height]])
}
function block(m, paint, x, y, z, w, h, d) {
  m.at(x,y,z,0,0,0,()=>{
    m.loft(paint,4,[[-d/2,w*Math.SQRT1_2,h*Math.SQRT1_2],
      [d/2,w*Math.SQRT1_2,h*Math.SQRT1_2]])
  })
}
function mug(m) {
  m.loft('glass',32,[[-54,48],[-49,48],[-10,47],[38,44],[48,43],[52,39],[53,35]],.65)
  m.loft('graphite',24,[[51,35],[56,35]],.4)
  // Rolled enamel lip and a dark pool with a narrow meniscus.
  m.loft('mint',32,[[-56,46],[-55,48.4],[-49,48.2]])
  disc(m,'polish',-56,45.7,1.1,32)
  disc(m,'carbon',-56.4,43.6,.86,32)
  disc(m,'ink',-56.8,41,.64,32)
  m.loft('graphite',14,[[-39,4,8,43],[-36,16,10,54],[-31,22,11,63],
    [-24,15,11,75],[-15,10,11,81],[0,9,11,81],[16,9,11,75],
    [25,12,10,66],[32,14,10,54],[37,6,9,44]],.6)
  // A small inset café medallion on the front.
  face(m,0,45,-3,()=>{
    disc(m,'carbon',0,17,5)
    disc(m,'mint',2.6,12,.8)
    m.at(0,0,3.1,0,0,-.52,()=>{
      disc(m,'graphite',0,6,1,16,9)
      m.loft('mint',6,[[0,1,6],[.65,.7,6]])
    })
  })
}
function phone(m) {
  m.shell('glass',[[-130,17,9,0,19],[-121,28,17,0,12],[-94,30,20,0,7],
    [-70,24,18,0,3],[-44,21,14],[0,20,15],[44,21,14],[70,24,18,0,3],
    [94,30,20,0,7],[121,28,17,0,12],[130,17,9,0,19]],.75)
  for(const end of [-1,1]) {
    m.at(0,13,96*end,-half-end*.24,0,0,()=>{
      m.loft('graphite',24,[[-15,22],[-10,30],[1,33],[24,33],[35,30],[41,32],[45,35]],.8)
      disc(m,'mint',42,35,3)
      m.loft('glass',24,[[43,35],[47,37],[52,35],[54,32],[55,25]],.5)
      disc(m,'carbon',55,24,1)
      disc(m,'ink',56,4,1,10)
      for(let j=0;j<9;j++) {
        const a = j*Math.PI*2/9
        m.at(Math.cos(a)*15,Math.sin(a)*15,56,0,0,0,()=>disc(m,'ink',0,3.1,1,10))
      }
    })
  }
}
function stapler(m) {
  m.shell('carbon',[[-93,15,3,0,-26],[-90,21,6,0,-26],[-70,22,6,0,-26],
    [73,22,6,0,-26],[91,20,5,0,-26],[95,16,3,0,-26]],.75)
  block(m,'polish',0,-19,-63,28,3,24)
  block(m,'ink',0,-17,-63,20,1,6)
  m.shell('graphite',[[38,15,5,0,-16],[50,18,19,0,-2],[81,19,20,0,-2],[92,15,9,0,-11]])
  m.at(0,8,0,.087,0,0,()=>{
    m.shell('polish',[[-87,12,7],[-81,15,8],[44,15,7],[67,13,6]],.55)
    m.shell('carbon',[[-92,17,12,0,-1],[-78,17,13,0,-1],[-74,15,9,0,0]])
    m.shell('glass',[[-94,16,6,0,11],[-89,22,11,0,13],[-55,23,12,0,14],
      [16,21,10,0,12],[73,20,11,0,5],[91,16,9],[95,12,4]],.8)
    m.shell('mint',[[-89,21,1.3,0,5],[-81,22.5,1.8,0,5],[-12,21,1,0,5]])
  })
  for (const side of [-1,1]) m.at(19*side,-2,67,0,half*side,0,()=>{
    disc(m,'polish',0,10,3,16)
    disc(m,'ink',2,6,1,16)
  })
}
function can(m) {
  m.loft('graphite',28,[[-66,27],[-60,28],[-51,34],[-46,35],
    [48,35],[57,34],[63,29],[68,27]],.55)
  m.loft('polish',28,[[-68,26],[-67,29],[-64,29],[-63,27]])
  disc(m,'carbon',-68,25,1.2)
  disc(m,'glass',-68.6,23,1)
  m.at(0,-9,-69,0,0,0,()=>disc(m,'ink',0,9,1.2,16,7))
  m.at(0,7,-70,0,0,.12,()=>{
    disc(m,'polish',0,7,2,16,12)
    m.at(0,3,-1,0,0,0,()=>disc(m,'ink',0,4,.8,12,6))
  })
  disc(m,'glass',65,28.7,3)
  // Two fine slanted bands and the embossed soda bubbles travel with the can.
  for(const z of [-30,-20]) m.at(0,0,z,-.08,.38,0,()=>{
    disc(m,'mint',0,38.4,z===-30?6:2,32,35.5)
  })
  for(const [x,z,r] of [[-7,2,5],[5,11,7],[-7,21,3]]) {
    face(m,x,34,z,()=>disc(m,'polish',0,r,3,16))
  }
}
function brick(m) {
  // Offset layers suggest the shadows inside the three cores, visible
  // from either side in flight.
  m.shell('suede',[[-104,40,27],[-101,46,32],[-88,47,33],[-34,46,32],
    [12,47,33],[67,46,32],[96,47,33],[104,41,29]],.78)
  for (const side of [-1,1]) {
    for (const z of [-64,0,64]) m.at(0,side*32,z,-half*side,0,0,()=>{
      m.shell('hide',[[-3,28,21],[1.2,27,20],[1.8,25,18]])
      m.shell('carbon',[[1.7,24,17],[2,23.7,16.7]])
      m.shell('ink',[[2,23,15,0,-.8],[2.4,21,14,0,-1.4]])
    })
    m.at(side*46,0,-67,0,half*side,0,()=>{
      block(m,'mint',0,0,1,10,28,1.4)
      block(m,'mint',13,0,1,4,27,1.4)
    })
  }
}
function book(m) {
  block(m,'glass',0,0,0,140,34,210)
  // Alternating page signatures and an exposed cloth bookmark.
  for(let i=0;i<5;i++) block(m,i%2?'glass':'polish',1,i*6.5-13,0,140,5.8,211)
  block(m,'mint',32,-5,105,16,2,46)
  for(const side of [-1,1]) {
    block(m,'twill',0,side*19,0,151,5,219)
    block(m,'carbon',-65,side*21.5,0,3,1,219)
  }
  m.loft('hide',16,[[-109,11,20,-71],[-105,12,22,-71],[105,12,22,-71],[109,11,20,-71]],.45)
  for(const z of [-84,-76,82]) m.loft('polish',16,[[z-1,12.6,22.7,-71],[z+1,12.6,22.7,-71]])
  // Foil-stamped cover frame and a wordless central lozenge.
  for(const side of [-1,1]){
    block(m,'glass',side*56+4,21.8,0,1.5,1,190)
    block(m,'glass',4,21.8,side*95,112,1,1.5)
  }
  face(m,4,22,-17,()=>{
    m.loft('mint',4,[[-1,30,43],[.6,30,43]],0,0)
    m.loft('carbon',4,[[.5,26,37],[1,26,37]],0,0)
    m.loft('glass',4,[[1,7,24],[1.7,7,24]],0,0)
  })
}
