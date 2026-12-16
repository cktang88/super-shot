import { entries, sections } from './discoveries.js'
import { bosses } from './bosses.js'
import { gear } from './game.js'
import { arenas } from './levels.js'
import { tutorial } from './itinerary.js'

const art = import.meta.glob('./art/compendium/*.webp',{query:'?inline',import:'default',eager:true})
const names = {ranger:'Ranger',runner:'Runner',warden:'Warden',armored:'Black Suit',deflector:'Blue Suit'}
const title = id => names[id] ?? bosses[id]?.name ?? gear[id].name
const serial = id => String(entries.indexOf(id)+1).padStart(2,'0')
const notes = {
  ranger:['Ranged','Keeps a lane covered from a distance. Even when you stand still, the red trails keep creeping forward.'],
  runner:['Pursuit','Closes the gap with a blade. Losing the blade only slows this suit down until another item comes within reach.'],
  warden:['Heavy','The bat gives this suit a wide swing. A Warden takes two hits and gives less ground when staggered.'],
  armored:['Permanent armor','Sparks mean the coat absorbed the hit. Only the head and the exposed white shirt are vulnerable. The coat stays intact.'],
  deflector:['Burst guard','A blue flash starts a one-second guard over the same spot. Blocking a throw spends the guard immediately. Blue Wardens have two health marks.'],
  tank:['Armored','After the gold guard breaks, three health marks remain. Only exposed hits count. The coat stays intact.'],
  counter:['Fast guard','The blue guard returns in just 0.68 seconds of world time. Watch the bar refill between blocks.'],
  twins:['Double act','They enter in step and share a gold guard. Each has one health mark underneath. The scene ends only when both are down.'],
  ghost:['Time slip','In deep slow motion, the Ghost moves at twice the usual enemy speed. Standing still buys less time than you think.'],
  vault:['Leaping attack','A red ring marks the landing spot. It stays fixed once the leap begins, even if you move away.'],
  breaker:['Ink blast','Slow globes of ink burst on contact. Glass can absorb one blast before it shatters. Structural walls hold.'],
  duet:['Alternating fire','One suit, two gold weapons. The shots alternate from side to side, crossing the same lane in quick succession.'],
  drummer:['Sustained burst','Count thirteen red trails. The last one starts a long pause of 2.8 seconds in world time.'],
  king:['Armor + guard','The blue guard and black coat still work after the gold marks are gone. When the blue guard is spent, one exposed hit ends the fight.'],
  pulse:['Single shot','One red trail per tap. Rehearsal gives you unlimited shots, but in the city an empty weapon becomes a throwable.'],
  stream:['Automatic','Hold Fire for a continuous string of red trails. Each one travels through the scene at the same speed as an enemy shot.'],
  scatter:['Spread','Each shot sends a cone of red trails through the scene. A blue guard only covers a small part of the spread.'],
  lance:['Piercing','A single trail can pass through several opponents. A clear hit leaves the trail moving through the scene.'],
  saber:['Parry','The downward arc can turn nearby shots away. The return swing leaves a gap. The Blade also deals damage when thrown.'],
  maul:['Sweep','The longest close-range reach in the collection. A thrown Bat can cause a stagger, but never a knockout.'],
  disc:['Returning','Turns on contact or at the end of its flight. It comes straight back to where you were at that moment. An empty hand catches it automatically.'],
  shard:['Glass burst','Shatters on contact. A direct hit can also stagger nearby suits if there’s a clear path through the room.'],
  mug:['Breakable','A short flight and a shower of ceramic. Unlike most objects, this one is gone after the first impact.'],
  phone:['Light throw','A loose handset with a slow tumble. Once it clatters to the floor, it can be picked up again.'],
  stapler:['Desk prop','Tumbles quickly and drops a little faster than a mug. A hit can send an opponent’s item spinning into the air.'],
  can:['Light throw','A small, fast-spinning distraction. Its shallow arc makes the can easier to follow across a room than a brick.'],
  brick:['Heavy throw','The slowest throw in the collection. It drops sharply in flight and causes a stronger stagger on impact.'],
  book:['Desk prop','The broad cover turns end over end in a shallow arc. Like a stapler, it can disarm a suit and land intact.'],
}
const hints = {
  Enemies:'Meet a suit in combat to reveal its profile.',
  Minibosses:'Break one shield per opening. Dodge until the countdown ends. Bosses cannot be disarmed.',
  Weapons:'Encounter a weapon in play or move into pickup range.',
  Throwables:'Move into pickup range to identify an object.',
}
const categories = Object.keys(sections)
const picture = id => `<img draggable="false" alt="" src="${art['./art/compendium/'+id+'.webp']}">`
const isPerson = id => !!(names[id] || bosses[id])
const pending = entry => entry && !entry.read

export function compendium(panel,icon,settings,save,audio) {
  const book=settings.discoveries
  const seen = id => !!book[id]
  const fresh = id => pending(book[id]) || pending(book['gold-'+id])
  const bar = label => `<button class="back" data-act="back">${icon('back')}${label}</button>`
  let section, current, scroll
  function card(id) {
    return `<button class="folio" data-entry="${id}" ${seen(id)?'':'disabled aria-label="Locked entry '+serial(id)+'"'}>
      <span class="print">${picture(id)}</span>
      <span class="folio-number">${serial(id)}</span>
      ${fresh(id)?'<span class="stamp">New</span>':''}
      <span class="caption">${seen(id)?title(id):icon('lock')+' ???'}</span>
    </button>`
  }
  function index(selected) {
    panel.scrollTop=0
    const count=entries.filter(seen).length
    const goldCount=sections.Weapons.filter(id=>seen('gold-'+id)).length
    const group=sections[section]
    const hint=section==='Weapons' && group.every(seen) ?
      'Gold finishes · '+goldCount+' / '+group.length+' seen in play' :
      group.every(seen) && section!=='Minibosses'?'Section complete':hints[section]
    current=null
    panel.innerHTML=`<div class="book-head">${bar('Back')}
      <div class="book-total"><b>${count} / ${entries.length}</b> Discovered</div></div>
      <h2>Compendium</h2>
      <nav class="chapters" aria-label="Compendium sections">${categories.map(key=>{
        const ids=sections[key]
        return `<button data-section="${key}" aria-pressed="${section===key}">${key}
          <span>${ids.filter(seen).length}/${ids.length}</span>${ids.some(fresh)?'<i aria-label="New"></i>':''}</button>`
      }).join('')}</nav>
      <div class="folios" data-group="${section}">${group.map(card).join('')}</div>
      <div class="book-hint">${hint}</div>`
    if (selected) {
      const grid=panel.querySelector('.folios')
      grid.scrollTop=scroll
      const button=panel.querySelector('[data-entry="'+selected+'"]')
      button.focus({preventScroll:true})
      button.scrollIntoView({block:'nearest'})
    } else {
      panel.querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
  }
  function detail(id,gold=false) {
    if (!seen(id) || (gold && !seen('gold-'+id))) return
    if (!current) scroll=panel.querySelector('.folios').scrollTop
    current=id
    panel.scrollTop=0
    const version=gold?'gold-'+id:id
    const entry=book[version]
    if (!entry.read) { entry.read=true; save() }
    const [tag,description]=notes[id]
    const level=entry.level
    const where=level===tutorial?'Rehearsal':arenas[level]
    const stat=gear[id]?.speed ? gear[id].ammo+' shots' :
      bosses[id] ? (bosses[id].life ?? 1)+(id==='twins'?' HP each':' HP') :
      names[id] ? (id==='deflector'?'1–2':id==='warden'?2:1)+' HP' :
      ['saber','disc'].includes(id)?'Lethal throw':'Nonlethal throw'
    const editions=section==='Weapons'?`<div class="editions">
      <button data-finish="base" aria-pressed="${!gold}">Standard</button>
      <button data-finish="gold" aria-pressed="${gold}" ${seen('gold-'+id)?'':'disabled'}>${seen('gold-'+id)?'':icon('lock')}Gold${pending(book['gold-'+id])?' •':''}</button></div>`:''
    panel.innerHTML=`<div class="book-head">${bar(section)}
      <div class="book-total">Compendium &nbsp; / &nbsp; ${serial(id)}</div></div>
      <div class="profile">
        <div class="print ${isPerson(id)?'portrait':'object'} ${gold?'gilt':''}">${picture(version)}</div>
        <article>
          <small>${tag} &nbsp; / &nbsp; ${stat}</small>
          <h2>${title(id)}</h2>
          ${editions}
          <p>${description}</p>
          <div class="origin">${where?'First seen &nbsp; / &nbsp; '+where:'Encountered in a previous run'}</div>
        </article>
      </div>
      <div class="book-nav">${sections[section].filter(seen).length>1?
        `<button data-step="-1">${icon('back')}Previous</button><button data-step="1">Next${icon('back')}</button>`:''}</div>`
    panel.querySelector('.back').focus({preventScroll:true})
  }
  function step(direction) {
    const ids=sections[section].filter(seen)
    if (ids.length>1) detail(ids[(ids.indexOf(current)+direction+ids.length)%ids.length])
  }
  function click(e) {
    const button=e.target.closest('button')
    if (!button || button.disabled || button.dataset.act) return
    audio.play('click')
    const data=button.dataset
    if (data.section) { section=data.section; index() }
    if (data.entry) detail(data.entry,!!(book[data.entry].read && pending(book['gold-'+data.entry])))
    if (data.step) step(+data.step)
    if (data.finish) {
      detail(current,data.finish==='gold')
      panel.querySelector('[data-finish='+data.finish+']').focus()
    }
  }
  function key(e) {
    const dir={ArrowLeft:-1,ArrowRight:1,ArrowDown:1,ArrowUp:-1}[e.code]
    if (!dir) return
    e.preventDefault()
    if (current && ['ArrowLeft','ArrowRight'].includes(e.code)) return step(dir)
    if (!current) {
      const tab=panel.querySelector('[aria-pressed=true]')
      const cards=[...panel.querySelectorAll('.folio:enabled')]
      if (e.target.dataset.section && e.code==='ArrowDown' && cards.length) return cards[0].focus()
      if (e.target.dataset.entry && ['ArrowDown','ArrowUp'].includes(e.code)) {
        const dy=dir*e.target.offsetHeight
        const row=cards.filter(card=>(card.offsetTop-e.target.offsetTop)*dir>0)
        const distance=card=>Math.abs(card.offsetTop-e.target.offsetTop-dy)*10+Math.abs(card.offsetLeft-e.target.offsetLeft)
        return (row.sort((a,b)=>distance(a)-distance(b))[0] ?? tab).focus()
      }
    }
    const buttons=[...panel.querySelectorAll('button:enabled')]
    buttons[(buttons.indexOf(e.target)+dir+buttons.length)%buttons.length].focus()
  }
  return {
    open() {
      section=categories.find(key=>sections[key].some(fresh)) ?? categories[0]
      index()
      panel.addEventListener('click',click)
    },
    close() { panel.removeEventListener('click',click) },
    back() { if (current) { index(current); return true } },
    key,
  }
}

// Drive the print reveal from active play time so the pause menu, slow
// motion and the entrance cut never consume a notification.
export function discoveryCards(el) {
  const queue=[]
  let age=0
  return {
    add(id) { queue.push(id) },
    reset() { queue.length=0; el.hidden=true },
    update(dt) {
      if (!el.hidden && (age+=dt)>=2.25) el.hidden=true
      if (el.hidden && queue.length) {
        const id=queue.shift()
        const base=id.replace(/^gold-/,'')
        const label=names[id]?'New enemy':bosses[id]?'New miniboss':id!==base?'Gold finish':
          sections.Weapons.includes(id)?'New weapon':'New throwable'
        el.className=isPerson(id)?'face':'item'
        el.dataset.id=id
        el.innerHTML=`<div>${picture(id)}</div><span>${label}<strong>${title(base)}</strong></span>`
        age=0
        el.hidden=false
      }
      if (!el.hidden) el.style.setProperty('--age',-age+'s')
    },
  }
}
