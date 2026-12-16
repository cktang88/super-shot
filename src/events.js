// Each run draws independently of the weather and patrol streams. The first
// probability is P(any event), the second P(two | any event), in percent.
const odds=[
  [[12,0],[22,0],[34,5]],
  [[27,0],[44,8],[60,18]],
  [[48,8],[65,19],[82,32]],
]
export const eventOdds=(stage,difficulty)=>odds[difficulty][stage]

// Risk 0 is a boost. Risk 3 changes the whole encounter. Exclusive groups
// prevent contradictory equipment, suit, arrival and movement rules.
const rule=(name,description,risk,group)=>({name,description,risk,group})
export const events={
  reserve:rule('Second chance','Start with one extra life',0,'life'),
  rush:rule('Quickstep','Dash recharges twice as fast',0,'dash'),
  drifter:rule('Slow burn','All shots travel 35% slower',0,'clock'),
  still:rule('Freeze frame','Time slows to 1% at rest',0,'clock'),
  bottomless:rule('Bottomless','Your guns never run dry',0,'kit'),
  echo:rule('Encore','Recover one life after each wave',0,'life'),
  brawl:rule('Street fight','Enemies arrive with bats and blades',1,'kit'),
  jump:rule('Hang time','Jump 40% higher',1,'movement'),
  pitch:rule('Flat arc','Thrown items drop 80% less',1,'kit'),
  pistols:rule('Pistols only','Everyone gets pistols only',1,'kit'),
  guns:rule('Travel light','Only guns can be thrown',1,'kit'),
  pairs:rule('Double act','Enemies always arrive in pairs',2,'arrival'),
  hurry:rule('Hot pursuit','Enemies move 25% faster',2,'movement'),
  handsOff:rule('Hands off','No melee. Keep your unlimited pistol',2,'kit'),
  noDash:rule('On foot','Dash disabled',2,'dash'),
  scatter:rule('Shotguns only','Everyone gets shotguns only',2,'kit'),
  unrest:rule('Restless','Time runs at 24% at rest',2,'clock'),
  blackout:rule('Black tie','Every enemy wears armor',3,'suit'),
  blue:rule('Blue hour','Every enemy can deflect',3,'suit'),
  sudden:rule('Cold open','Enemies appear without warning',3,'arrival'),
  blades:rule('Gun ban','No guns for you. Start with a blade',3,'kit'),
}
const weights=[
  [10,3,0,0], [9,5,1,0], [7,6,2,0],
  [6,7,4,0], [5,7,6,2], [4,6,7,4],
  [4,6,7,3], [3,5,8,6], [2,4,8,9],
]
export function compatible(a,b) {
  const x=events[a],y=events[b]
  if(x.group===y.group || x.risk+y.risk>4) return false
  // Extra health after a wave has no effect on Expert. Filter that in
  // the draw below. Deflectors also need a way to be overwhelmed.
  return !( [a,b].includes('blue') && [a,b].includes('pistols') )
}
const entries=Object.entries(events)
export function rollEvents(seed,stage,difficulty) {
  let state=(seed^0x46ca5b19)>>>0
  const draw=()=>{
    state=(state+0x9e3779b9)>>>0
    let x=Math.imul(state^(state>>>16),0x21f0aaad)
    x=Math.imul(x^(x>>>15),0x735a2d97)
    return ((x^(x>>>15))>>>0)/4294967296
  }
  const [any,two]=eventOdds(stage,difficulty)
  if(draw()*100>=any) return []
  const count=draw()*100<two ? 2 : 1
  const chosen=[]
  const weight=weights[difficulty*3+stage]
  while(chosen.length<count) {
    const pool=entries.filter(([id,e])=>weight[e.risk] && !(id==='echo' && difficulty===2)
      && (!chosen.length || compatible(chosen[0],id)))
    let ticket=draw()*pool.reduce((sum,[,e])=>sum+weight[e.risk],0)
    chosen.push(pool.find(([,e])=>(ticket-=weight[e.risk])<0)[0])
  }
  return chosen
}
