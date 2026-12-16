import { editRate, markKill, planHighlights } from './replay-edit.js'
import { placeGold } from './campaign.js'
import { bossFor } from './bosses.js'
import { rollEvents } from './events.js'
import { Game } from './game.js'
import { tutorial } from './itinerary.js'
import { campaign, studio } from './levels.js'

// An input replay preserves the original substep boundaries and the exact order
// of mouse moves, throws and catches, even when several land on the same frame.
export class Take {
  constructor(level, difficulty, endless, shuffle, stage=0, eventsEnabled=false) {
    this.options = level===tutorial ? [studio,tutorial,0,false] : [campaign[level][endless ? 0 : stage],level,difficulty,endless]
    this.shuffle = level!==tutorial && shuffle
    this.eventsEnabled=level!==tutorial && eventsEnabled
    this.seed = Math.floor(Math.random() * 4294967296)
    this.frames = []
    this.marks = []
    this.duration = 0
    this.commands = []
  }

  create(emit,review=false) {
    let seed = this.seed
    const random = () => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    const [map,,difficulty]=this.options
    const events=this.eventsEnabled ? rollEvents(this.seed,map.stage ?? 0,difficulty) : []
    const recordEvent=(name,data)=>{
      if(name==='kill' && this.frames) this.marks.push(markKill(game,data,this.frames.length))
      emit?.(name,data)
    }
    const game=new Game(...this.options,review ? emit : recordEvent,this.shuffle,random,events)
    if(game.finale) game.finale=bossFor(game.index,map.stage,this.order)
    placeGold(game,this.prizes,this.seed)
    // Roll once per exterior visit. No draw from the encounter RNG, so
    // switching to a rainy replay never changes patrols or spawns.
    game.raining=game.index<3 && this.seed<0x40000000
    return game
  }

  apply(game,method,...args) {
    this.commands.push([method,args])
    game[method](...args)
  }

  record(game,dt,input) {
    // A frame can finish the entrance and run combat substeps. The live
    // handoff releases held keys, so keep those keys off the tape too.
    if(game.intro) input={...input,x:0,z:0,fire:false,crouch:false}
    const intro=game.intro,before=intro?.age ?? 0
    const commands=this.commands
    this.commands=[]
    const frame={dt,input:{...input},commands,at:this.duration}
    const passed=game.update(dt,input)
    if (this.frames && this.frames.length<60000) {
      const reveal=((intro ?? game.intro)?.age ?? 0)-before
      frame.world=game.time
      // Compress planning, preserve entrances and visible body actions.
      const acting=game.meleeWait || game.throwing
      frame.cost=Math.max(dt*(acting ? .8 : .16),passed,reveal)
      this.duration+=frame.cost
      this.frames.push(frame)
    } else this.frames=null
    return passed
  }

  playback(emit,reduced=false) {
    const game=this.create(emit,true)
    const cuts=reduced ? [] : planHighlights(this.frames,this.marks)
    let index=0, budget=0
    const frames=this.frames
    return {
      game,cuts,reduced,rate:1,
      advance(dt,step) {
        let world=0,recorded=0
        budget+=dt
        const limit=index+24
        while (budget>0 && index<frames.length && index<limit) {
          const frame=frames[index++]
          const cut=cuts.find(c=>c.start<=frame.at && frame.at<c.end)
          this.rate=editRate(cut,frame.at)
          for (const [method,args] of frame.commands) game[method](...args)
          world+=game.update(frame.dt,frame.input)
          recorded+=frame.dt
          step?.(game,frame.dt,frame.input)
          budget-=frame.cost/this.rate
        }
        // At high recording rates the work cap can prevent catch-up.
        // Discard the excess instead of fast-forwarding later actions.
        if(index===limit) budget=Math.min(0,budget)
        const frame=frames[Math.max(index-1,0)]
        const at=frame.at+Math.max(0,frame.cost+Math.min(0,budget)*this.rate)
        const cut=cuts.find(c=>c.start<=at && at<c.end)
        return {world,recorded,at,cut,rate:this.rate,input:frame.input,complete:index===frames.length}
      }
    }
  }
}
