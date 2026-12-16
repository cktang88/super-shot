import { EntranceFilm } from './entrance-film.js'
import { compendium, discoveryCards } from './compendium.js'
import { encounter, restoreDiscoveries } from './discoveries.js'
import { restoreCampaign, recordWin, collect, rewards, newRun, nextMission } from './campaign.js'
import { duelHud, guardHelp } from './duel-hud.js'
import { bosses, bossFor } from './bosses.js'
import { drawIntro } from './intro.js'
const $ = selector => document.querySelector(selector)
const $$ = selector => [...document.querySelectorAll(selector)]
const symbols = {
  book:'<path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15M5 8l4 1m-4 3 4 1"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="1"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  play:'<path fill="currentColor" stroke="none" d="M4 1.5 22.5 12 4 22.5Z"/>',
  record:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="M5.5 12A6.5 6.5 0 0 1 12 5.5M18.5 12A6.5 6.5 0 0 1 12 18.5"/>',
  go:'<path d="m4 5 6 7-6 7m9-14 6 7-6 7" stroke-width="3"/>',
  gear:'<path d="M9.5 2h5l.7 2.6 2 .95 2.6-.7 2.4 4.3-2 2v2l2 2-2.4 4.3-2.6-.7-2 .95-.7 2.5h-5l-.7-2.5-2-.95-2.6.7-2.4-4.3 2-2v-2l-2-2 2.4-4.3 2.6.7 2-.95Z"/><circle cx="12" cy="12" r="3.4"/>',
  pad:'<path d="M7 5h10c3 0 3.8 2 4.5 5.5l.85 5C23 20 20 21 17.5 18L15 15.5H9L6.5 18C4 21 1 20 1.65 15.5l.85-5C3.2 7 4 5 7 5Z"/><path d="M5 10.5h5M7.5 8v5M15 11h.3m2.5-2h.3" stroke-width="2.2"/>',
  layers:'<path d="m1.5 7 10.5-5 10.5 5-10.5 5zm1 5 9.5 4.5 9.5-4.5m-19 5 9.5 4.5 9.5-4.5"/>',
  sound:'<path d="m3 9 4 0 5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  off:'<path d="m3 9 4 0 5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  expand:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
  exit:'<path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5"/>',
  back:'<path d="m10 5-7 7 7 7M4 12h17"/>',
}
const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+symbols[name]+'</svg>'
for (const el of $$('[data-icon]')) el.innerHTML = icon(el.dataset.icon)

import { Title } from './title.js'
import { soundtrack } from './soundtrack.js'
import { Soundscape } from './audio.js'
import { Take } from './replay.js'
import { objectProfiles } from './objects.js'
import { events, eventOdds } from './events.js'
import { gear, guardCooldown, waveSize } from './game.js'
import { itinerary, tutorial } from './itinerary.js'
import { arenas, loadouts, campaign } from './levels.js'
import { fallDuration,resetDuration } from './fall.js'
import { View } from './view.js'
import { clamp } from './space.js'

const audio = new Soundscape()
const canvas = $('#world')
const panel = $('#panel')
const body = document.body
const touch = matchMedia('(pointer:coarse)').matches
const posters = ["/arena-0.webp","/arena-1.webp","/arena-2.webp","/arena-3.webp","/arena-4.webp","/arena-5.webp","/arena-6.webp","/arena-7.webp","/arena-8.webp"]
const load = () => {
  try { return JSON.parse(localStorage.getItem('last-shot')) ?? {} }
  catch { return {} }
}
const difficulties = [
  { name:'Rookie', lives:'4 lives', hint:'About 40% fewer opponents. No blue suits.' },
  { name:'Standard', lives:'2 lives', hint:'Occasional blue suits can block a burst or a throw.' },
  { name:'Expert', lives:'1 life', hint:'More blue suits. Each can block a burst or a throw.' },
]
const settings = { quality:'auto', optics:true, master:84, music:58, sensitivity:50, shake:true, difficulty:1,
  events:true, muted:false, scores:{}, clears:{}, ...load() }
for(const key of ['scores','clears']) {
  const table=settings[key]
  if(!table || typeof table!=='object' || Array.isArray(table)) settings[key]={}
}
restoreCampaign(settings)
restoreDiscoveries(settings)
if (!Number.isInteger(settings.difficulty) || !difficulties[settings.difficulty]) settings.difficulty=1
const save = () => {
  body.classList.toggle('new-entry',Object.values(settings.discoveries).some(entry=>!entry.read))
  try { localStorage.setItem('last-shot',JSON.stringify(settings)) } catch {}
  audio.volume(settings.muted ? 0 : settings.master/100,settings.music/100)
  const mute = settings.muted || !settings.master
  $('#mute').innerHTML = icon(mute ? 'off' : 'sound')
  $('#mute').title = mute ? 'Enable audio' : 'Mute audio'
  $('#mute').setAttribute('aria-label',$('#mute').title)
}
save()
let mode = 'menu', screen = '', level = 0, stage = 0, endless = false, shuffle = false
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let tape, playback, endHold=0,cutTime=0
let game,title,last = 0, focus = -1, locked = false
let blueHintEnd = 0, messageEnd = 0, noticeEnd = 0, damage = 0, hit = 0
const keys = new Set()
const touches = new Map()
const input = { x:0,z:0,fire:false,crouch:false }
let dragX=0,dragZ=0
const resetInput = () => {
  keys.clear()
  touches.clear()
  dragX = dragZ = input.x = input.z = 0
  input.fire = input.crouch = false
  $('#stick div').style.translate = '0 0'
}
// Preserve existing level-one scores. Shuffle and Endless have their own boards.
const rankKey = (id,loop,diff) => [id,shuffle ? 2 : +loop,diff].join('.') +
  (!loop && stage ? '.'+stage : '')
const roundName = g => g.map.checkpoints && !g.endless && !g.shuffle ? 'Section' : 'Wave'
const roundLabel = g => g.boss ? bosses[g.boss.id].name : roundName(g)+' '+g.wave
const stageLabel = () => level===tutorial ? 'Tutorial' : endless ? 'Endless' : 'Level '+(stage+1)
const next = () => nextMission(level,stage,settings.run,game?.campaignClear)
const collectionCount=()=>Object.keys(settings.gold).length
const progress=()=>settings.run.beaten.length+' / 9 defeated  ·  '+collectionCount()+' gold'
const rewardName=id=>'Gold '+gear[bosses[id].cast[0]].name
function rewardCard() {
  const id=game.boss?.id
  if(!id) return ''
  const earned=rewards(settings,level,stage).includes(id)
  const label=rewardName(id)+'  /  '+bosses[id].name
  return '<div class="prize">'+(earned ? '<strong>✓ '+label+'</strong>' :
    '<button data-act="collect">Collect '+label+' ›</button>')+
    '<small>'+progress()+'</small><p>12% chance of gold gear on replays here and in earlier missions.</p></div>'
}
const locationName=()=>level===tutorial?'Rehearsal':arenas[level]
const primary = (id,text) => `<button class="action primary" data-act="${id}">${icon('play')}${text}${icon('go')}</button>`
const action = (id,text) => `<button class="action" data-act="${id}">${text}</button>`
const heading = title => `<button class="back" data-act="back">${icon('back')} Back</button><h2>${title}</h2>`
const range = (id,title,min=0) => `<label>${title}<div><input type="range" name="${id}" min="${min}" max="100" value="${settings[id]}"><output>${settings[id]}</output></div></label>`
const select = (id,title,options) => `<label>${title}<select name="${id}">${options.map(([v,label]) =>
  `<option value="${v}" ${v===settings[id]?'selected':''}>${label}</option>`).join('')}</select></label>`
const fmt = n => n.toLocaleString('en-US')

function difficultyHint() {
  const hint = difficulties[settings.difficulty].hint
  const chances=settings.events ? ' Event chance by level '+[0,1,2].map(i=>eventOdds(i,settings.difficulty)[0]+'%').join(' / ')+'.' : ''
  return mode==='pause' ? hint+chances+' Changes apply on restart or your next run.' : hint+chances
}

const book=compendium(panel,icon,settings,save,audio)
const musicRoom=soundtrack(panel,audio,posters,icon,settings,save)
function show(name) {
  if(screen==='compendium') book.close()
  if(screen==='soundtrack') musicRoom.close()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  screen = name
  focus = -1
  $('#overlay').hidden = !name
  body.dataset.mode = mode
  // Resuming a paused entrance restores the paused camera and title
  // together, even before the next animation frame can be drawn.
  const revealing=mode==='play' && game?.intro
  $('#intro').hidden=!revealing
  const filming=mode==='play' && view.film?.playing
  $('#cutin').hidden=!filming
  $('#hud').hidden=mode!=='play' || !!revealing || !!filming
  if (!name) { panel.replaceChildren(); delete body.dataset.panel; return }
  body.dataset.panel = name
  let html
  const arenaName = locationName()
  switch(name) {
    case 'compendium': return book.open()
    case 'soundtrack': return musicRoom.open()
    case 'loading':
      html = `<h2>${arenaName}</h2><div class="loader"></div><p>Loading location</p>`
      break
    case 'error':
      html = `<h2>Renderer unavailable</h2><p>This game needs WebGPU or WebGL2. Check graphics acceleration in your browser settings.</p>${action('home','Main menu')}`
      break
    case 'arenas': {
      const modes = `<div class="row" aria-label="Mode"><button data-act="waves" aria-pressed="${!endless && !shuffle}">Scripted</button>
        <button data-act="shuffle" aria-pressed="${shuffle}">Shuffle</button>
        <button data-act="endless" aria-pressed="${endless}">Endless</button></div>`
      const levels = endless ? '' : '<div class="row levels" aria-label="Level">'+campaign[0].map((_,i)=>
        `<button data-act="stage" data-stage="${i}" aria-pressed="${stage===i}">Level ${i+1}</button>`).join('')+'</div>'
      html = heading('Locations')+'<button class="practice" data-act="tutorial">↻ Tutorial</button>'+`<div class="options">${modes}${levels}</div>${endless?"":"<div class=roster>"+progress()+"</div>"}<div id="stages">${itinerary.map((i,n)=>{
        const a=arenas[i], boss=!endless && bossFor(i,stage,settings.run.order)
        const key = rankKey(i,endless,settings.difficulty)
        const best = settings.scores[key]
        const count = campaign[i][endless?0:stage].waves.reduce((n,w)=>n+waveSize(w.length,settings.difficulty),0)
        const caption = endless ? gear[loadouts[i]].name : count+(settings.events?' base enemies':' enemies')
        return `<button data-act="level" data-level="${i}"><img src="${posters[i]}" alt="">${boss?`<em class="finale">${settings.run.beaten.includes(boss)?"✓ ":""}${bosses[boss].name}</em>`:""}<span><small>0${n+1}</small>${a}${settings.clears[key]?'<b aria-label="Cleared">✓</b>':''}</span><small>${caption}${best?'  /  Best '+fmt(best):endless?'  /  Start':'  /  '+gear[loadouts[i]].name}</small></button>`
      }).join('')}</div><p>${settings.events?eventOdds(endless?0:stage,settings.difficulty)[0]+'% chance of a global event. ':''}${endless?'Survive escalating waves. Recover one life every three waves.':(shuffle?'Random entrances, roles and timing. ':'Three waves per level. ')+(stage?'Black suits have permanent armor. Only the head and exposed white shirt are vulnerable.':'Visit every location before the next level begins.')}</p>`
      break
    }
    case 'controls': {
      const binds = touch ? [['Left stick','Move'],['Swipe','Look'],['Fire','Fire or strike'],['Toss','Throw item'],['Grab','Take or disarm'],['Parry','Punch or reflect'],['Kick','Kick or break glass'],['Dash','Dodge'],['Jump','Vault cover']] :
        [['W A S D','Move'],['Mouse','Look'],['Left click','Fire or strike'],['Q / RMB','Throw item'],['V','Kick or break glass'],['E','Take or disarm'],['F','Punch or reflect'],['Shift','Dash'],['Space','Jump'],['C','Crouch'],['R','Retry'],['Esc','Pause'],['↑ ↓ ← →','Keyboard aim']]
      html = heading('How to play')+`<p>Stand still to slow time. Lead moving targets and parry red shots. No reloads. Move close to catch an item in midair.</p>
        <div id="binds">${binds.map(([k,v])=>`<div><kbd>${k}</kbd>${v}</div>`).join('')}</div>
        <p>Punch or kick a staggering opponent to knock them down. Finish them before they stand up. Only the Blade and Disc can kill when thrown. The Disc returns in a straight line to where you were when it turned.</p>
        <p>White arrows mark arrivals. Watch doors, trains, the helicopter and hot floor marks for five seconds before enemies join the fight. Black suits can stagger. Only the head and exposed white shirt take damage. Sparks mean armor blocked the hit.</p>
        <p><strong class="blue">Blue suits</strong> guard the same spot for one world second after blocking a shot. Throws use up the block immediately. Melee bypasses their guard.</p>
        ${action('gear','Loadout guide  →')}`
      break
    }
    case 'gear':
      html = heading('Loadout')+'<p>Grab a mug, soda can, handset, book, brick or stapler. Press '+(touch?'Fire or Toss':'left click or Q')+' to throw it. Mugs shatter on impact.</p><div id="catalog">'+
        ['Five shots','Fires in a cone','Hold for automatic fire','Pierces multiple targets','Deflect on the downswing','Sweeping strike','Stagger or disarm','Staggers a group','Returns to your open hand'].map((text,i)=>
          `<div><strong>${Object.values(gear)[i].name}</strong>${text}</div>`).join('')+'</div>'
      break
    case 'settings':
      html = heading('Settings')+
        select('difficulty','Difficulty',difficulties.map(({name,lives},i)=>[i,name+' · '+lives]))+
        `<label>Global events<input type="checkbox" name="events" ${settings.events?'checked':''}></label>
        <p id="difficultyHint" aria-live="polite">${difficultyHint()}</p>`+
        select('quality','Graphics',[['auto','Automatic'],['high','High'],['medium','Medium'],['low','Low']])+
        range('sensitivity', 'Look sensitivity',5)+range('master','Master volume')+range('music','Music')+
        `<label>Camera shake<input type="checkbox" name="shake" ${settings.shake?'checked':''}></label>
        <label>Print effects<input type="checkbox" name="optics" ${settings.optics?'checked':''}></label>
        <p>Print effects add grain, halftone and subtle lens distortion. Medium and High add glare, sunbeams, indirect light and metal reflections. High adds ambient occlusion.</p>`
      break
    case 'pause':
      html = `<small>${arenaName} · ${stageLabel()} &nbsp; / &nbsp; ${difficulties[game.difficulty].name}${game.map.tutorial?'':' · '+roundLabel(game)}</small><h2>Paused</h2>`+
        (game.boss ? '<p>'+guardHelp(game.boss)+' Bosses keep their gear until defeat.</p>' : '')+
        game.events.map(id=>`<p><strong>${events[id].name}</strong> · ${events[id].description}</p>`).join('')+
        primary('resume','Resume')+(level===tutorial?action('next','Skip tutorial'):'')+action('retry','Restart')+action('controls','How to play')+
        action('compendium','Compendium')+action('settings','Settings')+action('home','Main menu')
      break
    case 'won':
    case 'lost': {
      const won = name==='won'
      if(level===tutorial) {
        html='<small>Rehearsal  /  Tutorial</small><h2>Scene complete</h2><p>Move to speed up time. Stand still to plan. In the city, ammo is limited. Take a replacement when you run out.</p>'+
          primary('next','Start Rooftop')+action('retry','Practice again')+action('home','Main menu')
        break
      }
      const stop=next()
      const best = settings.scores[rankKey(level,endless,game.difficulty)]
      html = `<small>${arenaName} · ${stageLabel()} &nbsp; / &nbsp; ${roundLabel(game)}</small>
        <h2>${won?(stop?'Location clear':'Campaign clear'):'Run over'}</h2><div class="total">${fmt(game.score)} <small>PTS &nbsp; / &nbsp; Best ${fmt(best)}</small></div>
        <div id="stats"><div>${game.kills}<small>Eliminations</small></div><div>×${game.bestCombo}<small>Best chain</small></div>
        <div>${game.catches}<small>Catches</small></div><div>${game.parries}<small>Parries</small></div></div>`+
        (won?rewardCard():'')+
        (won?primary('next',stop?arenas[stop.level]+' · Level '+(stop.stage+1):'Endless')+action('retry','Play again'):primary('retry','Try again'))+
        (tape.frames?.length?action('replay','Watch replay'):'')+action('home','Main menu')
      break
    }
  }
  panel.innerHTML = html
  panel.scrollTop = 0
}

function release() {
  resetInput()
  locked = false
  if (document.pointerLockElement) document.exitPointerLock()
}
function lock() {
  if (touch || document.pointerLockElement || !canvas.requestPointerLock) return
  try { canvas.requestPointerLock()?.catch(()=>{}) } catch {}
}
function pause() {
  if (mode !== 'play') return
  mode = 'pause'
  audio.update('pause',0)
  release()
  show('pause')
}
function back() {
  if (screen==='compendium' && book.back()) return
  if (mode==='replay') return returnToResults()
  if (screen === 'gear') return show('controls')
  if (screen === 'pause') return act('resume')
  if (mode === 'menu') show('')
  else if (mode === 'pause') show('pause')
  else if (mode!=='loading') act('home')
}
function act(id,el) {
  audio.unlock()
  if (id !== 'mute') audio.play('click')
  switch(id) {
    case 'mute':
      if (settings.master === 0) { settings.master=84;settings.muted=false }
      else settings.muted = !settings.muted
      save()
      audio.play('click')
      break
    case 'expand':
      if (document.fullscreenElement) document.exitFullscreen()
      else body.requestFullscreen?.().catch(()=>{})
      break
    case 'back': back(); break
    case 'home':
      mode = 'menu'
      level = stage = 0
      endless = shuffle = false
      title?.resize()
      release()
      show('')
      break
    case 'endless': case 'waves': case 'shuffle':
      shuffle = id === 'shuffle'
      endless = id === 'endless'
      show('arenas')
      break
    case 'stage':
      stage=+el.dataset.stage
      show('arenas')
      break
    case 'level': level = +el.dataset.level; start(); break
    case 'tutorial': case 'play':
      if(id==='play' && settings.run.beaten.length===9) {
        settings.run=newRun()
        save()
      }
      level=id==='tutorial'||!settings.tutorialComplete ? tutorial : itinerary[0]
      stage=0
      endless=shuffle=false
      start()
      break
    case 'collect':
      if(mode==='won' && game.boss) {
        collect(settings,game.boss.id,level,stage)
        save()
        audio.play('trophy')
        show('won')
      }
      break
    case 'retry': start(mode==='lost',true); break
    case 'next': {
      const stop=next()
      if(level===tutorial) { settings.tutorialComplete=true;save() }
      if(stop) { level=stop.level; stage=stop.stage }
      else { endless=true; shuffle=false; stage=0 }
      start()
      break
    }
    case 'replay':
      playback=tape.playback((name,data) => {
        view.event(name,data,playback.game)
        audio.event(name,data,playback.game,playback.rate)
      },reduced.matches)
      mode='replay'
      endHold=0
      view.start(playback.game,settings,playback)
      replayCaption()
      show('')
      last=performance.now()
      break
    case 'skip': returnToResults(); break
    case 'resume':
      lock()
      mode = 'play'
      show('')
      last = performance.now()
      view.resize(settings)
      break
    default: show(id)
  }
}
document.addEventListener('click',e=>{
  const button = e.target.closest('[data-act]')
  if (button) act(button.dataset.act,button)
})
document.addEventListener('pointerover',e=>{
  if (e.target.closest('[data-act]') && !touch) audio.play('hover')
})
document.addEventListener('fullscreenchange',()=>{
  $('#expand').innerHTML=icon(document.fullscreenElement?'exit':'expand')
  $('#expand').setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen')
})
panel.addEventListener('input',e=>{
  const el = e.target
  if (!el.name) return
  settings[el.name] = el.type==='checkbox' ? el.checked : el.name==='quality' ? el.value : Number(el.value)
  if (el.name==='master') settings.muted=false
  if (el.name==='difficulty' || el.name==='events') change($('#difficultyHint'),difficultyHint())
  if (el.type==='range') el.nextElementSibling.textContent = el.value
  save()
})


function toast(text,duration=.88,deflected=false) {
  $('#toast').textContent = text
  $('#toast').classList.toggle('deflected',deflected)
  messageEnd = game.real + duration
}
function notice(text) {
  $('#notice').textContent = text
  noticeEnd = game.real + 1.1
}
const cards=discoveryCards($('#discovery'))
function discover(actor,held=false) {
  if (encounter(settings.discoveries,level,actor,held,cards.add)) save()
}
const entranceSound=(name,data)=>audio.event(name,data,game,1)
function event(name,data) {
  if(data?.cueId && view.film?.copies.has(data.cueId)) return
  view.event(name,data,game)
  audio.event(name,data,game)
  switch(name) {
    case 'spawn': discover(data); break
    case 'rearm': discover(data.drop); break
    case 'bossIntro':
      for (const actor of game.boss.actors) discover(actor)
      resetInput()
      damage=hit=noticeEnd=messageEnd=0
      break
    case 'bossFight': resetInput(); break
    case 'bossClear': notice(bosses[data.kind].name+' defeated'); break
    case 'hurt': damage = 1; break
    case 'armor':
      if(data.broken) toast(game.boss.marks ? 'Boss guard −1' : 'Last shield hit',.65)
      else if(!data.gold) toast('Blocked  ·  Black suit',.6)
      break
    case 'hit': hit = .18; toast('Staggered'); break
    case 'kill': hit=.25; if(data.style) toast(data.style); break
    case 'catch': discover(data,true); if(!data.ground) toast('Air catch'); break
    case 'punchHit':
    case 'kickHit':
      if(data.knockdown) toast('Knockdown')
      else if(data.disarmed) toast('Disarmed')
      else if(data.enemy) toast('Staggered',.45)
      break
    case 'disarm': toast('Disarmed'); break
    case 'deflect': toast('Deflected',.66,true); break
    case 'parry': toast(data.returned ? 'Reflected' : 'Deflected'); break
    case 'cancel': toast('Intercepted'); break
    case 'wave': notice(roundLabel(game)); break
    case 'clear': if(game.finale && game.wave===3) break; notice(game.map.tutorial?'Well done':roundName(game)+' clear'); break
    case 'dry': toast('Empty  ·  Throw item'); break
  }
}

// Share the device and mesh caches between the title and the playable scenes.
const view = new View(canvas)
const ready = view.init()
ready.then(()=>{
  title = new Title(view.renderer,view.software)
  if (mode === 'menu') title.resize()
}).catch(console.error)
window.addEventListener('pointermove',e=>{
  if (mode !== 'menu' || !title) return
  title.targetX = e.clientX/innerWidth*2-1
  title.targetY = e.clientY/innerHeight*2-1
})

function enterPlay() {
  discover(game.item,true)
  mode='play'
  view.resetTime=null
  updateHud(0)
  show('')
  last=performance.now()
  canvas.focus({preventScroll:true})
  if (document.hidden) pause()
}
function start(retry=false,repeat=false) {
  if (mode==='loading') return
  resetInput()
  lock()
  const reset=retry && !reduced.matches
  mode = 'loading'
  cards.reset()
  show(reset?'':'loading')
  damage=hit=blueHintEnd=messageEnd=noticeEnd=0
  audio.play('start')
  requestAnimationFrame(()=>requestAnimationFrame(async()=>{
    try {
      await ready
      const previous=tape
      tape = new Take(level,settings.difficulty,endless,shuffle,stage,settings.events)
      tape.order=settings.run.order.slice()
      tape.prizes=rewards(settings,level,stage)
      if(repeat && previous) {
        tape.seed=previous.seed
        tape.prizes=previous.prizes
      }
      game = tape.create(event)
      view.start(game,settings)
      view.film=new EntranceFilm(reduced.matches)
      if(game.prize) toast(rewardName(game.prize)+' in this location',3.5)
      if (reset) view.resetTime=0
      tape.apply(game,'viewport',view.camera.aspect)
      view.render(game,.47,0,input,settings)
      // The first render can block while the browser builds its shader
      // pipelines. Keep the loading screen up until the next paint so none
      // of that time is charged to the opening entrance countdown.
      await new Promise(requestAnimationFrame)
      $('#place').textContent = locationName()+'  /  '+stageLabel()
      $('#modifiers').innerHTML=game.events.map(id=>`<span>${events[id].name}</span>`).join('')
      $('#dash').hidden=!!game.rules.noDash
      if(touch) {
        for (const id of ['kick','punch','throw','dash','take','jump']) {
          const hide=game.map.tutorial || (id==="dash" ? game.rules.noDash :
            id==="jump" ? false : game.rules.handsOff)
          $('[data-touch='+id+']').hidden=!!hide
        }
      }
      if (reset) {
        mode='resetting'
        show('')
        last=performance.now()
      } else enterPlay()
    } catch(err) {
      console.error(err)
      mode='menu'
      release()
      show('error')
    }
  }))
}
function replayCaption(clip) {
  const card=$('#highlight')
  const cut=clip?.cut
  card.hidden=!cut
  if(!cut) return
  const {at}=clip
  const flight=cut.focus.flight
  const detail=flight ? Math.round(flight.distance)+' m' : cut.hits.at(-1).style
  card.querySelector('b').textContent=cut.label
  card.querySelector('small').textContent=detail===cut.label ? '' : detail
  const fade=Math.min(1,(at-cut.start)/.12,(cut.end-at)/.16)
  card.style.opacity=fade
  card.style.translate=(fade-1)*2+'em 0'
}

function returnToResults() {
  view.endReplay()
  replayCaption()
  playback=null
  mode=game.finished
  audio.update(mode,0)
  show(mode)
}
function finish() {
  mode=game.finished
  const key = rankKey(level,endless,game.difficulty)
  if(level===tutorial) settings.tutorialComplete=true
  else {
    if (mode==='won') {
      settings.clears[key]=true
      game.campaignClear=recordWin(settings,game)
      const id=game.boss?.id
      if(id && game.item.gold===id) collect(settings,id,level,stage)
    }
    settings.scores[key] = Math.max(settings.scores[key]||0,game.score)
  }
  save()
  release()
  audio.play(mode==='won'?'win':'lose')
  if (mode==='lost' && !reduced.matches) {
    view.beginFall(game)
    mode='falling'
    cutTime=0
    show('')
  } else show(mode)
}

function change(el,str) {
  if (el.textContent!==str) el.textContent=str
}
function bars(el,n,max) {
  if (el.dataset.count===n+'/'+max) return
  el.innerHTML = Array.from({length:max},(_,i)=>i<n?'<b></b>':'<b class="empty"></b>').join('')
  el.dataset.count=n+'/'+max
}

// Point at the next visible bend in the route, including stair landings.
// Keep the arrow inside the frame even with a target behind the camera.
function updateRoute(g) {
  const el=$('#route')
  el.hidden=!g.destination
  if(!g.destination) return
  const end=g.destination.point, point=g.routePoint()
  const bearing=Math.atan2(point.x-g.pos.x,g.pos.z-point.z)+g.yaw
  const p=point.clone()
  p.y+=.85
  p.project(view.camera)
  const visible=p.z<1 && p.z>-1 && Math.abs(p.x)<.82 && Math.abs(p.y)<.48
  const side=Math.sin(bearing)<0?-1:1
  el.style.left=(visible?50+p.x*50:Math.cos(bearing)>.7?50:50+side*38)+'%'
  el.style.top=(visible?50-p.y*50:Math.cos(bearing)>.7?66:50)+'%'
  el.style.setProperty('--angle',(visible||Math.cos(bearing)>.7?180:side*90)+'deg')
  change(el,Math.ceil(g.pos.distanceTo(end))+' m')
}

const duel=$('#duel')
const updateDuel=duelHud(duel)
function updateHud(dt,target) {
  const g = game
  cards.update(dt)
  damage=Math.max(0,damage-dt*1.8)
  hit=Math.max(0,hit-dt)
  $('#damage').style.opacity=damage
  $('#hitmark').style.opacity=clamp(hit*8)
  $('#reticle').style.setProperty('--space',Math.min(g.cool*15,6)+'px')
  $('#notice').style.opacity=clamp((noticeEnd-g.real)*4)
  const jump=g.boss?.actors[0]?.leap
  const warning=jump && jump.time<jump.windup+jump.air &&
    Math.hypot(g.pos.x-jump.to.x,g.pos.z-jump.to.z)<=2 && Math.abs(g.pos.y-jump.to.y)<.55
  const close=g.boss?.actors.find(e=>!e.dead && e.check)
  const dodge=$('#dodge')
  dodge.hidden=!(warning || close)
  if(!dodge.hidden) {
    change(dodge,warning?'Dodge':'Incoming strike')
    dodge.style.setProperty('--left',warning?1-jump.time/(jump.windup+jump.air):1-close.charge)
  }
  $('#toast').style.opacity=dodge.hidden ? clamp((messageEnd-g.real)*5) : 0
  updateRoute(g)
  duel.hidden=!g.boss || !!g.next
  if(!duel.hidden) updateDuel(g.boss,bosses[g.boss.id].name,!dodge.hidden)
  change($('#wave'),g.boss?'Miniboss  /  '+g.remaining+' left':g.map.tutorial?'Practice  /  No damage':g.destination?'Move to the marker':roundLabel(g)+(endless?'  ∞':' / 3')+'   ·   '+(g.remaining+g.pending.length)+' left')
  change($('#score'),String(g.score).padStart(6,'0'))
  change($('#combo'),g.combo>1?'×'+g.combo+' Chain':'')
  bars($('#health'), g.life,g.maxLife)
  $('#dash span').style.width=100*(1-g.dashWait/g.dashRecovery)+'%'
  $('#dash').classList.toggle('charging', g.dashWait>0)
  const {kind,ammo} = g.throwing?.item ?? g.item, relic = gear[kind]
  const throwable=objectProfiles[kind] || kind==='shard' || kind==='disc'
  $('#relic').classList.toggle('gold',!!(g.throwing?.item ?? g.item).gold)
  change($('#relic strong'),((g.throwing?.item ?? g.item).gold?'Gold ':'')+relic.name)
  change($('#relic span'),throwable?'':ammo===Infinity?'∞':String(ammo).padStart(2,'0'))
  bars($('#relic div'),ammo,throwable?0:relic.ammo || 0)
  const prompt = $('#prompt')
  if (target) {
    const el = target.obj.pos.clone()
    el.y += target.obj.stock ? (target.obj.surfaceOffset ?? 0)+.19 : target.action==='Disarm' ? .81 : target.action==='Take' ? .54 : 0
    el.project(view.camera)
    const visible = el.z<1 && el.z>-1 && Math.abs(el.x)<1 && Math.abs(el.y)<1
    const margin = touch ? 44 : 86
    // Small displays reserve a second line below the arena and score.
    const top = touch || innerWidth<=800 ? 116 : 78
    let y = clamp((.5-el.y*.5)*innerHeight,Math.min(top,.36*innerHeight),.83*innerHeight)
    // On counters the label goes on the face of the cabinet, leaving
    // both the object on top and the silhouette across the room visible.
    if (target.action==='Take' && target.obj.ground && !touch) {
      const surface=target.obj.pos.clone()
      surface.y+=(target.obj.surfaceOffset ?? 0)-.24
      if (surface.y>g.pos.y+.38) {
        surface.project(view.camera)
        const below=(.5-surface.y*.5)*innerHeight+clamp(innerHeight*.064,23,52)
        if (below<.84*innerHeight && below>top) y=below
      }
    }
    const inControls = touch && y > innerHeight*.76-180 && y < innerHeight*.77+18
    const right = (inControls ? innerWidth*.96-190 : innerWidth)-margin
    let x = (el.x*.5+.5)*innerWidth
    // Leave the airborne object and the silhouette behind it unobstructed.
    if (target.action==='Catch') {
      const gap = margin + (touch ? 22 : 34)
      x += x + gap <= right ? gap : -gap
    } else if (target.obj.ground && !touch) x += Math.sign(el.x)*54
    prompt.style.left = clamp(x,margin,right)+'px'
    prompt.style.top = y+'px'
    const name = (target.obj.gold?'Gold ':'')+gear[target.obj.kind].name
    const label = touch ? name : `<kbd>E</kbd>${target.action}  ${name}`
    const node = visible ? label : ''
    if (prompt.innerHTML!==node) prompt.innerHTML=node
  } else change(prompt,'')
  if (touch) {
    change($('[data-touch=fire]'),throwable?'Throw':kind==='fists'?'Punch':relic.range?'Strike':'Fire')
    if(g.rules.guns) $('[data-touch=throw]').hidden=!relic.speed
    const button=$('[data-touch=take]')
    change(button,target?.action || 'Grab')
    button.classList.toggle('available',!!target)
  }
  if (!g.boss && !blueHintEnd && (g.warnings.some(w=>w.deflector) || g.enemies.some(e=>e.deflector && !e.dead))) {
    blueHintEnd = g.real+5
  }
  let tip = ''
  if(g.map.tutorial) {
    if(g.kills) tip=''
    else if(g.warnings.length) tip=touch?'Drag left to move · Swipe right to look':'WASD to move  ·  Mouse to look'
    else if(g.bolts.length) tip='Move to speed up time  ·  Stop to slow it down'
    else if(kind==='fists') tip=touch?'Get close and tap Punch':'Get close and click to punch'
    else tip=touch?'Aim at the red suit  ·  Tap Fire':'Aim at the red suit  ·  Click to fire'
  }
  else if (g.real<g.events.length*3.6 && !g.destination) {
    tip=events[g.events[Math.floor(g.real/3.6)]].description
  }
  else if(g.destination) tip='Follow the arrow  /  '+g.destination.label
  else if (!ammo) tip=touch?'Toss empty weapon':'Right click   /   Throw empty weapon'
  else if (g.real<blueHintEnd) tip='Blue suits  ·  Watch the raised guard'
  else if (throwable && !touch) tip='Click or Q  ·  Throw'
  else if (g.real<9 && (g.warnings.some(w=>w.armored) || g.enemies.some(e=>e.armored))) tip='Black suit  ·  Head or white shirt'
  else if (g.wave===1 && g.real>=3.1 && g.real<7.6 && !g.kills) tip='Shots travel slowly  ·  Lead moving targets'
  else if (g.real < 5 && !g.kills && !touch && !g.rules.handsOff) tip = 'WASD Move  ·  Click Attack  ·  E Grab  ·  V Kick'
  else if (g.real < 14 && g.kills===1 && !touch && !g.rules.handsOff) tip = 'Stand still to slow time  ·  F Parry'
  else if (kind==='fists' && !target) tip=touch?'Strike to disarm':'Click Punch  ·  V Kick  ·  E Disarm'
  if(g.boss) tip=g.boss.actors[0].recovery>0 ? 'Drummer recovering' : ''
  change($('#tip'),target?.action==='Catch' ? '' : tip)
  // Tie recovery to each visible suit in world time, including during slow motion.
  const guards = $('#guards')
  let active=0
  for (const e of g.enemies) {
    if (!e.deflector || e.dead || !e.guard) continue
    const head=e.pos.clone()
    head.y+=1.72
    if (!g.space.clear(g.eye,head) || g.scenery.obstructs(g.eye,head)) continue
    head.y+=.48
    head.project(view.camera)
    if (Math.abs(head.x)>=1 || Math.abs(head.y)>=1 || Math.abs(head.z)>=1) continue
    const bar=guards.children[active++] || guards.appendChild(document.createElement('i'))
    bar.style.left=(head.x+1)*50+'%'
    bar.style.top=(1-head.y)*50+'%'
    bar.style.setProperty('--recovery',clamp(1-e.guard/(e.guardTime ?? guardCooldown)))
  }
  while (guards.children.length>active) guards.lastChild.remove()
  // Directional cues mark off-screen attacks and hidden entrances.
  const danger = $('#danger')
  // The projection's x scale is the reciprocal of tan(horizontal FOV / 2).
  const screenEdge = 1 / Math.hypot(1,1 / view.camera.projectionMatrix.elements[0])
  let count=0
  for (const e of g.enemies) {
    if (e.dead || (!e.burst && e.charge<.34)) continue
    const bearing = Math.atan2(e.pos.x-g.pos.x,g.pos.z-e.pos.z)+g.yaw
    if (Math.cos(bearing) > screenEdge) continue
    const marker = danger.children[count] || danger.appendChild(document.createElement('i'))
    marker.className=''
    marker.style.transform = 'rotate('+bearing+'rad) translateY(-19vmin)'
    marker.style.opacity = e.burst ? 1 : e.charge
    count++
  }
  // Use ivory for entrances behind the player, leaving red to indicate
  // immediate danger. Brighten as each silhouette finishes forming.
  for (const warning of g.warnings) {
    const bearing = Math.atan2(warning.pos.x-g.pos.x,g.pos.z-warning.pos.z)+g.yaw
    const center=warning.pos.clone()
    center.y+=1.15
    const projected=center.clone().project(view.camera)
    if (Math.abs(projected.x)<.98 && Math.abs(projected.y)<.94 &&
        projected.z<1 && projected.z>-1 && g.space.clear(g.eye,center)) continue
    const marker = danger.children[count] || danger.appendChild(document.createElement('i'))
    marker.className='incoming'
    marker.style.setProperty('--bearing',bearing+'rad')
    marker.style.transform='rotate(var(--bearing)) translateY(-26vmin)'
    marker.style.opacity=1-.09*warning.left
    count++
  }
  while (danger.children.length>count) danger.lastChild.remove()
}
function aim(dx,dy) {
  if(game.intro || view.film?.playing) return
  const k = (.22+settings.sensitivity/64) * (touch?.0058:.00245)
  tape.apply(game,'look',dx*k,dy*k)
}
function command(id) {
  if(mode!=='play') return
  if(view.film?.playing && id!=='pause') {
    if(id==='jump' || id==='fire') view.film.skip()
    return
  }
  if(game.intro && id!=='pause') {
    if(id==='jump' || id==='fire') tape.apply(game,'skipIntro')
    return
  }
  if(id==='fire') { input.fire=true;tape.apply(game,'attack') }
  if(id==='kick') tape.apply(game,'kick')
  if(id==='throw') tape.apply(game,'toss')
  if(id==='punch') tape.apply(game,'attack',true)
  if(id==='take') tape.apply(game,'take')
  if(id==='jump') tape.apply(game,'jump')
  if(id==='dash') tape.apply(game,'evade',{ x:input.x,z:input.z })
  if(id==='pause') pause()
}
function menuKey(e) {
  if (e.code==='Escape') { if(screen) back();return }
  if (screen==='compendium') return book.key(e)
  if (screen==='soundtrack') return musicRoom.key(e)
  const buttons = $$(screen?'#panel button':'#menu button')
  if (!buttons.length || e.target.matches('input,select')) return
  const direction = { ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1 }[e.code]
  if (direction) {
    e.preventDefault()
    if (focus<0) focus = direction>0?0:buttons.length-1
    else focus=(focus+direction+buttons.length)%buttons.length
    buttons[focus].focus()
    audio.play('hover')
  }
  if (e.code==='Enter' && !e.target.closest('button')) {
    e.preventDefault()
    const first = buttons.find(b=>b.classList.contains('primary')) || buttons.find(b=>b.dataset.act!=='back') || buttons[0]
    ;(buttons[focus]||first).click()
  }
}
window.addEventListener('keydown',e=>{
  if (mode==='falling' || mode==='lost') {
    if (e.code==='KeyR' && !e.repeat) return start(true,true)
    if (mode==='falling') {
      if (!e.repeat && ['Enter','Space','Escape'].includes(e.code)) {
        mode='lost'
        show(mode)
      }
      return
    }
  }
  if (mode==='resetting' || mode==='loading') return
  if (mode==='replay') { if(['Escape','Space','Enter'].includes(e.code)) returnToResults();return }
  if (mode!=='play') { if(!e.repeat) menuKey(e);return }
  if(e.altKey || e.ctrlKey || e.metaKey) return
  if(e.code==='Tab') {e.preventDefault();return}
  keys.add(e.code)
  if (e.repeat) return
  if(e.code==='KeyR') return start(false,true)
  if(e.code==='Escape' || e.code==='KeyP') return pause()
  command(({ KeyE:'take',KeyF:'punch',KeyV:'kick',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash',KeyQ:'throw',Enter:'fire' })[e.code])
})
window.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if (e.code==='Enter') input.fire=false
})
window.addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{ if(document.hidden) pause() })
window.addEventListener('resize',()=>{
  if (mode==='menu') title?.resize()
  else if (['play','replay','pause','resetting','falling'].includes(mode)) {
    view.resize(settings)
    if (mode!=='replay') tape.apply(game,'viewport',view.camera.aspect)
  }
})
document.addEventListener('pointerlockchange',()=>{
  const had = locked
  locked = document.pointerLockElement === canvas
  if (had && !locked) pause()
})
canvas.addEventListener('contextmenu',e=>e.preventDefault())
canvas.addEventListener('mousedown',e=>{
  if (mode!=='play') return
  if (!locked) lock()
  command(e.button===0?'fire':e.button===2?'throw':'punch')
})
window.addEventListener('mouseup',e=>{ if(!e.button) input.fire=false })
document.addEventListener('mousemove',e=>{
  if (mode==='play' && !touch && (locked || e.target===canvas) && Math.abs(e.movementX)<600)
    aim(e.movementX,e.movementY)
})
$('#cutin button').addEventListener('click',()=>{
  if(mode==='play') view.film?.skip()
})
$('#intro button').addEventListener('click',()=>{
  if(mode==='play' && game.intro) tape.apply(game,'skipIntro')
})
const controls = $('#touch')
controls.addEventListener('pointerdown',e=>{
  e.preventDefault()
  controls.setPointerCapture(e.pointerId)
  const action = e.target.dataset.touch || (e.target.closest('#stick')?'move':'look')
  touches.set(e.pointerId,{x:e.clientX,y:e.clientY,action})
  command(action)
})
controls.addEventListener('pointermove',e=>{
  const point = touches.get(e.pointerId)
  if (!point || mode!=='play') return
  const dx=e.clientX-point.x,dy=e.clientY-point.y
  if(point.action==='look' || point.action==='fire') {
    aim(dx,dy)
    point.x=e.clientX
    point.y=e.clientY
  } else if(point.action==='move') {
    const dist = Math.max(34,Math.hypot(dx,dy))
    dragX=dx/dist;dragZ=-dy/dist
    $('#stick div').style.translate = dragX*30+'px '+-dragZ*30+'px'
  }
})
for (const kind of ['pointerup','pointercancel','lostpointercapture']) controls.addEventListener(kind,e=>{
  const point=touches.get(e.pointerId)
  if (point?.action==='fire') input.fire=false
  if (point?.action==='move') { dragX=dragZ=0;$('#stick div').style.translate='0 0' }
  touches.delete(e.pointerId)
})
const axis = (a,b) => Number(keys.has(a))-Number(keys.has(b))
function frame(now) {
  const elapsed = Math.max(.0001,(now-last)/1000)
  const dt = Math.min(elapsed,.085)
  last = now
  if (mode==='menu' && title && (!screen || !title.last)) {
    try {
      title.render(now)
      body.classList.add('staged')
    } catch(error) {
      console.error(error)
      title=null
    }
  }
  audio.update(mode==='replay'?'play':mode,mode==='replay'?playback.rate:game?.scale||0,
    mode==='replay'?playback.game.raining:game?.raining,level)
  if (mode==='replay') {
    const g=playback.game
    if (!endHold) {
      const clip=playback.advance(Math.min(elapsed,.25),(game,step,input)=>view.replayActor.update(game,step,input))
      replayCaption(g.intro ? null : clip)
      view.render(g,dt,clip.world,clip.input,settings,null,clip)
      if (clip.complete) {
        replayCaption()
        endHold=dt
        if (g.finished==='lost' && !reduced.matches) view.beginFall(g)
      }
    } else {
      endHold+=dt
      const fall=g.finished==='lost' && !reduced.matches
      if (fall) view.renderFall(g,endHold,settings)
      if (endHold>(fall ? fallDuration : .65)) returnToResults()
    }
  } else if (mode==='falling') {
    cutTime+=dt
    view.renderFall(game,cutTime,settings)
    if (cutTime>=1.15 && cutTime-dt<1.15) audio.play('land')
    if (cutTime>=fallDuration) {
      mode='lost'
      show(mode)
    }
  } else if (mode==='resetting') {
    view.resetTime=Math.min(resetDuration,view.resetTime+dt)
    view.render(game,dt,0,input,settings)
    if (view.resetTime>=resetDuration) enterPlay()
  } else if (mode==='play') {
    const film=view.film ??= new EntranceFilm(reduced.matches)
    if(film.playing) {
      // No input frame, world tick, hit stop or cooldown is charged to
      // the player until the last viewpoint has returned.
      film.step(game,Math.min(elapsed,.15),entranceSound)
      view.render(game,0,0,input,settings)
      $('#hud').hidden=film.playing
    } else {
      input.x=axis('KeyD','KeyA')+dragX
      input.z=axis('KeyW','KeyS')+dragZ
      input.crouch=keys.has('KeyC')
      const turnX=axis('ArrowRight','ArrowLeft'),turnY=axis('ArrowDown','ArrowUp')
      if(turnX || turnY) tape.apply(game,'look',turnX*dt*1.9,turnY*dt*1.34)
      // Record the unclamped clock for entrance cues on slower displays.
      input.activeSeconds=elapsed
      const world=tape.record(game,dt,input)
      film.scan(game,entranceSound)
      const target=game.target()
      if (target) discover(target.obj)
      view.render(game,dt,world,input,settings,target)
      $('#hud').hidden=!!game.intro || film.playing
      if(!game.intro && !film.playing) updateHud(dt,target)
      if(game.finished) finish()
    }
    film.draw($('#cutin'),touch)
  }
  if(mode==='play' || mode==='replay') {
    const g=mode==='play'?game:playback.game
    drawIntro($('#intro'),g,locationName(),mode==='replay',touch)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

