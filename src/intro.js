import { clamp, up } from './space.js'
import { bosses } from './bosses.js'

function ease(t) {
  const k=clamp(t)
  return k*k*(3-2*k)
}

// The opening shot tracks the door, then the camera cuts to the moving
// actors. Both positions stay on the clear aisle of the physical entrance.
export function introCamera(intro,camera) {
  const {age,start,direction,side,actors}=intro
  const wide=camera.aspect>1.15
  const eye=camera.position
  let target
  if(age<2.5) {
    const push=ease(age/2.5)
    eye.copy(start).addScaledVector(direction,5.38-push*1.45).addScaledVector(side,.34-.51*push)
    eye.y+=.63+push*.41
    target=up(start,1.12)
  } else {
    const push=ease((age-2.5)/2.5)
    const center=actors[0].pos.clone().lerp(actors.at(-1).pos,.5)
    const twins=actors.length===2
    const reach=Math.max((twins?2.66:2.37)-push*(twins?.67:.89),(twins?1.88:.88)/camera.aspect)
    eye.copy(center).addScaledVector(direction,reach).addScaledVector(side,.26-.42*push)
    eye.y+=.68+.47*push
    target=up(center,(wide?.97:1.09)+push*.39)
    if(wide) target.addScaledVector(side,-reach*camera.aspect*.15)
  }
  camera.lookAt(target)
  camera.updateMatrixWorld()
}

// Drive the graphics with the recorded clock, including on pause and
// replay. The main scene remains a live 3D camera throughout.
export function drawIntro(el,g,location,replay,touch) {
  const intro=g?.intro
  el.hidden=!intro
  if(!intro) return
  const {age,id}=intro
  if(el.dataset.id!==id || el.dataset.location!==location) {
    el.dataset.id=id
    el.dataset.location=location
    el.querySelector('small').textContent=location
    el.querySelector('strong').textContent=bosses[id].name
    el.querySelector('em').textContent=bosses[id].hint
  }
  el.querySelector('button').textContent=touch?'Skip ››':'Space  /  Skip ››'
  el.querySelector('button').hidden=replay
  el.style.setProperty('--print',ease((age-2.46)/.22))
  el.style.setProperty('--cut',Math.max(1-ease(age/.38),ease((age-4.72)/.28)))
}
