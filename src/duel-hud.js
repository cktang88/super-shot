// A shield is a hit still owed. The counter is a separate state, even
// when the last shield has already been spent.
export function guardDisplay({counter,marks},danger=false) {
  if (counter>0) return {
    state:'blocking', action:'Blocking · Dodge', clock:(Math.ceil(counter*10)/10).toFixed(1)+'s',
  }
  if (marks>0) return {state:'open',action:danger?'Guard open':'Guard open · Hit now',clock:''}
  return {state:'broken',action:danger?'Guard broken':'Guard broken · Attack',clock:''}
}

export function guardHelp(boss) {
  const {state}=guardDisplay(boss)
  if(state==='broken') return 'The gold guard is gone for the rest of this fight. Hits can now take HP. Armor and blue blocks still work.'
  if(state==='blocking') {
    const next=boss.marks ? 'The next hit can break another shield.' : 'The gold guard will be gone for good.'
    return 'Dodge until the clock reaches zero. Moving speeds it up. '+next+' A reflected shot can break through early.'
  }
  return 'Land one hit to break a gold shield. Then dodge while the boss blocks. The countdown runs in world time.'
}

export function duelHud(el) {
  const name=el.querySelector('strong'), hp=el.querySelector('#duelHp')
  const shields=el.querySelector('#resolve'), action=el.querySelector('#duelAction')
  const clock=el.querySelector('#duelClock')
  const change=(node,value)=>{ if(node.textContent!==value) node.textContent=value }
  return (boss,title,danger)=>{
    const {actors,marks,maxMarks}=boss
    const {state,action:label,clock:time}=guardDisplay(boss,danger)
    const life=actors.reduce((n,e)=>n+Math.max(0,e.life),0)
    change(name,title)
    change(hp,'HP '+life)
    if (shields.childElementCount!==maxMarks) {
      shields.innerHTML='<b></b>'.repeat(maxMarks)
    }
    if (shields.dataset.count!==marks+'/'+maxMarks) {
      shields.dataset.count=marks+'/'+maxMarks
      shields.setAttribute('aria-label','Guard '+marks+' of '+maxMarks)
      for (let i=0;i<maxMarks;i++) shields.children[i].classList.toggle('empty',i>=marks)
    }
    if (el.dataset.state!==state) el.dataset.state=state
    change(action,label)
    change(clock,time)
  }
}
