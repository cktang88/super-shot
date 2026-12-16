import * as rehearsal from "./maps/studio.js"
import { tutorial } from "./itinerary.js"
export const studio=rehearsal.map
import { maps as rooftops, createArena } from './arena.js'
import * as glasshouse from './maps/glasshouse.js'
import * as bank from './maps/bank.js'
import * as terminus from './maps/terminus.js'

import * as sleeper from './maps/sleeper.js'
import * as baths from './maps/baths.js'
import * as theatre from './maps/theatre.js'
import { nightMail, steamHouse, backstage } from './districts.js'
import { sequels, patrols } from './encounters.js'
import { propPlacements } from './props.js'
import { outdoorEntries } from './access.js'
import { airEntry } from './airlift.js'
import { stageEntrances } from './entrances.js'

const interiors = [glasshouse,bank,terminus,sleeper,baths,theatre]
const sections=[nightMail,steamHouse,backstage]
export const arenas = ['Rooftop','High Line','The Works','Headquarters','Northbank','Canal Street','Night Mail','Steam House','Backstage']
export const loadouts = ['pulse','stream','scatter','lance','pulse','stream','pulse','stream','scatter']
export const campaign = [...rooftops,...interiors.map(x => x.map)].map((map,i) => {
  const routes=i===0 ? [airEntry,...outdoorEntries[0]] : outdoorEntries[i] ?? interiors[i-3].entries
  if(map.checkpoints) {
    return sections[i-6].map((waves,stage)=>stageEntrances({...map,stage,waves,patrols:{}},routes,i))
  }
  const base={
    ...map, patrols:patrols[i],
    items: [...map.items, ...propPlacements[i].map(([x,z,kind,y=0,displayY=y])=>[x,z,kind,y,displayY])],
  }
  return [base,...sequels[i].map((waves,n)=>({...base,waves,stage:n+1}))]
    .map(stage=>stageEntrances(stage,routes,i))
})
export const maps=campaign.map(levels=>levels[0])
export const buildArena = (scene,i) => i===tutorial ? rehearsal.build(scene) : i<3 ? createArena(scene,i) : interiors[i-3].build(scene)
