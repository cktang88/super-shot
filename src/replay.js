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
    this.commands = []
  }

  create(emit) {
    let seed = this.seed
    const random = () => {
      seed = (Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    const [map,,difficulty]=this.options
    const events=this.eventsEnabled ? rollEvents(this.seed,map.stage ?? 0,difficulty) : []
    const game=new Game(...this.options,emit,this.shuffle,random,events)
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
    // Stop retaining input for exceptionally long survival runs.
    if (this.frames && this.frames.length<60000) {
      this.frames.push({dt,input:{...input},commands:this.commands})
    } else this.frames=null
    this.commands=[]
    return game.update(dt,input)
  }

  playback(emit) {
    const game=this.create(emit)
    let index=0, budget=0
    const frames=this.frames
    return {
      game,
      advance(dt) {
        let world=0
        budget+=dt
        const limit=index+24
        while (budget>0 && index<frames.length && index<limit) {
          const frame=frames[index++]
          for (const [method,args] of frame.commands) game[method](...args)
          // A deliberate skip has already run. Charge only the part of
          // the entrance that actually played on its real-time clock.
          const intro=game.intro, before=intro?.age ?? 0
          const passed=game.update(frame.dt,frame.input)
          const reveal=((intro ?? game.intro)?.age ?? 0)-before
          world+=passed
          // Collapse planning time, retain readable anticipation on a catch.
          budget-=Math.max(frame.dt*.16,passed,reveal)
        }
        // At high recording rates the work cap can prevent catch-up.
        // Discard the excess instead of fast-forwarding later actions.
        if(index===limit) budget=Math.min(0,budget)
        return {world,input:frames[Math.max(index-1,0)].input,complete:index===frames.length}
      }
    }
  }
}
