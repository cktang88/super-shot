import { Listening, tracks } from './listening.js'
import cast from '../docs/minibosses.webp?inline'
import studio from '../docs/new-locations.webp?inline'

const two = n=>String(n).padStart(2,'0')
const clock = seconds=>Math.floor(seconds/60)+':'+two(seconds%60)
const sides=['Locations','Minibosses']
const castOrder=['duet','tank','vault','ghost','twins','counter','drummer','breaker','king']
const flip = n=>Number(!!tracks[n].boss)
const glyph = path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="'+path+'"/></svg>'
const next=glyph('M4 4 17 12 4 20ZM17 4H20V20H17Z')
const pause=glyph('M5 3h5v18H5zm9 0h5v18h-5z')
const repeat=glyph('M17 2v3H7a5 5 0 00-5 5v2h2v-2a3 3 0 013-3h10v3l5-4ZM7 22v-3h10a5 5 0 005-5v-2h-2v2a3 3 0 01-3 3H7v-3l-5 4Z')
const button=(key,label,art)=>`<button data-deck="${key}" aria-label="${label}" title="${label}">${art}</button>`

// One loudness trace per decoded recording. Sample a bounded number of points
// in each interval so seeking never scans the entire recording on a phone.
function waveform(buffer) {
  const data=buffer.getChannelData(0)
  const path=[]
  for(let i=0;i<88;i++) {
    let energy=0
    for(let j=0;j<400;j++) {
      const at=Math.floor((i+j/400)*data.length/88)
      energy+=data[at]**2
    }
    const h=Math.max(1,Math.min(20,Math.round(Math.sqrt(energy/400)*72)))
    path.push('M'+(i*4+1.5)+' '+(20-h)+'v'+(2*h))
  }
  return path.join('')
}

// Keep the catalogue mounted while switching tracks, preserving keyboard
// focus and scroll position. Navigation from the transport follows the song.
export function soundtrack(panel,audio,posters,icon,settings,save) {
  const player=new Listening(audio)
  const find=s=>panel.querySelector(s)
  const list=()=>tracks.map((track,n)=>`
    <button data-track="${n}">
      <span>${two(n+1)}</span><b>${track.title}</b>
      <em>${track.boss ? track.bpm+' BPM' : track.location}</em>
      <time>${clock(Math.round(track.duration))}</time>
    </button>`).join('')
  let album,shown,playing,status,buffer,scrub,frame
  function side(which) {
    album=which
    for(const row of panel.querySelectorAll('[data-track]')) row.hidden=flip(+row.dataset.track)!==which
    for(const tab of panel.querySelectorAll('[data-side]')) tab.setAttribute('aria-pressed',+tab.dataset.side===which)
    find('.songs').scrollTop=0
  }
  function cover(track) {
    const art=find('.jacket img')
    const k=castOrder.indexOf(track.boss)
    if(k>=0) {
      art.src=cast
      // Focus on the character illustration, inside the printed gutters.
      const x=k%3, y=Math.floor(k/3)
      const subject=[.64,.64,.62,.66,.63,.68,.68,.69,.62][k]
      art.style.cssText=`width:668%;height:auto;left:${50-(x+subject)*222.67}%;top:${-y*126-17}%`
    } else if(track.map===9) {
      art.src=studio
      art.style.cssText='width:380%;height:auto;left:-44%;top:-4%'
    } else {
      art.src=posters[track.map]
      art.style.cssText='height:100%;width:100%;object-fit:cover'
    }
  }
  function volume() {
    const muted=settings.muted || !settings.music || !settings.master
    const btn=find('[data-deck=volume]')
    btn.innerHTML=icon(muted?'off':'sound')
    btn.title=muted?'Enable sound':'Mute'
    btn.setAttribute('aria-label',btn.title)
    find('#mix').value=muted ? 0 : settings.music
  }
  function draw() {
    const {index,track}=player
    if(shown!==index) {
      shown=index
      cover(track)
      find('.track-title').textContent=track.title
      find('.track-info').textContent=track.location+'  /  '+track.bpm+' BPM'
      find('.serial').textContent='LS  /  '+two(index+1)
      const row=find('[data-track="'+index+'"]')
      const active=find('[aria-current]')
      if(active) active.removeAttribute('aria-current')
      row.setAttribute('aria-current','true')
      if(flip(index)!==album) side(flip(index))
      row.scrollIntoView({block:'nearest'})
      scrub=false
    }
    if(playing!==player.playing) {
      playing=player.playing
      panel.classList.toggle('spinning',playing)
      const play=find('[data-deck=toggle]')
      play.innerHTML=playing ? pause : icon('play')
      play.title=playing?'Pause':'Play'
      play.setAttribute('aria-label',play.title)
    }
    const message=player.error || (player.loading ? 'Loading…' : '')
    if(message!==status) {
      status=message
      find('.status').textContent=status
    }
    if(player.buffer!==buffer) {
      buffer=player.buffer
      find('.groove path').setAttribute('d',buffer ? waveform(buffer) : '')
    }
    const seek=find('#seek')
    const time=scrub ? Number(seek.value) : player.time
    if(!scrub) {
      seek.max=player.duration
      seek.value=time
    }
    const current=clock(Math.floor(time))
    if(find('.elapsed').textContent!==current) {
      find('.elapsed').textContent=current
      seek.setAttribute('aria-valuetext',current)
    }
    find('.running').style.width=(time/player.duration*100)+'%'
    const end=clock(Math.round(player.duration))
    if(find('.length').textContent!==end) find('.length').textContent=end
  }
  function click(e) {
    const btn=e.target.closest('button')
    if(!btn) return
    const {track,side:which,deck}=btn.dataset
    if(which!==undefined) return side(+which)
    if(track!==undefined) {
      if(+track===player.index) player.toggle()
      else player.select(+track)
    } else if(deck==='repeat') {
      player.repeat=!player.repeat
      btn.setAttribute('aria-pressed',player.repeat)
    } else if(deck==='volume') {
      if(settings.muted || !settings.music || !settings.master) {
        settings.muted=false
        settings.master ||= 84
        settings.music ||= 58
      } else settings.muted=true
      save()
      volume()
    } else if(deck) player[deck]()
    draw()
  }
  function open() {
    panel.innerHTML=`
      <div class="liner"><button class="back" data-act="back">${icon('back')} Back</button>
        <h2>Soundtrack</h2>
        <div class="mix-control">${button('volume','Volume',icon('sound'))}<input id="mix" type="range" aria-label="Music volume"></div>
      </div>
      <div class="album">
        <section class="deck">
          <div class="sleeve" aria-hidden="true"><div class="vinyl"></div>
            <div class="jacket"><img alt="" draggable="false"><div class="serial"></div><div class="sleeve-logo"></div></div>
          </div>
          <div class="track-info"></div><div aria-live="polite" class="track-title"></div>
          <div class="timeline">
            <svg class="groove" viewBox="0 0 352 40" preserveAspectRatio="none"><path id="trace"/></svg>
            <div class="running"><svg class="groove" viewBox="0 0 352 40" preserveAspectRatio="none"><use href="#trace"/></svg></div>
            <input type="range" id="seek" step="0.1" aria-label="Seek">
          </div>
          <div class="timing"><time class="elapsed"></time><span role="status" class="status"></span><time class="length"></time></div>
          <div class="transport">${button('previous','Previous track',next)}${button('toggle','Play',icon('play'))}${button('next','Next track',next)}
            ${button('repeat','Repeat track',repeat)}</div>
        </section>
        <section class="catalogue"><div class="sides">${sides.map((s,i)=>`<button data-side="${i}">${s}</button>`).join('')}</div>
          <div class="songs">${list()}</div>
        </section>
      </div>`
    find('.sleeve-logo').append(document.querySelector('h1 img').cloneNode())
    find('[data-deck=repeat]').setAttribute('aria-pressed',player.repeat)
    volume()
    find('#mix').oninput=e=>{
      settings.music=+e.target.value
      settings.muted=false
      settings.master ||= 84
      save()
      volume()
    }
    const seek=find('#seek')
    seek.oninput=()=>{scrub=true;draw()}
    seek.onchange=()=>{scrub=false;player.seek(+seek.value)}
    seek.onpointercancel=seek.onblur=()=>{scrub=false}
    panel.addEventListener('click',click)
    player.play()
    function tick() {
      draw()
      frame=requestAnimationFrame(tick)
    }
    tick()
  }
  function close() {
    cancelAnimationFrame(frame)
    panel.removeEventListener('click',click)
    player.stop()
    shown=playing=album=status=buffer=undefined
    panel.classList.remove('spinning')
  }
  function key(e) {
    if(e.target.matches('input')) return
    if(e.code==='ArrowUp' || e.code==='ArrowDown') {
      e.preventDefault()
      const rows=[...panel.querySelectorAll('[data-track]:not([hidden])')]
      const i=rows.indexOf(document.activeElement)
      rows[i<0 ? 0 : (i+(e.code==='ArrowUp'?-1:1)+rows.length)%rows.length].focus()
    } else if(e.code==='ArrowLeft' || e.code==='ArrowRight') {
      e.preventDefault()
      player[e.code==='ArrowLeft'?'previous':'next']()
    } else if(e.code==='Space' || e.code==='Enter' && !e.target.closest('button')) {
      e.preventDefault()
      player.toggle()
    }
  }
  return {open,close,key}
}
