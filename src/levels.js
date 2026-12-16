import { maps as rooftops, createArena } from './arena.js'
import * as glasshouse from './maps/glasshouse.js'
import * as bank from './maps/bank.js'
import * as terminus from './maps/terminus.js'

import { sequels, patrols } from './encounters.js'
import { propPlacements } from './props.js'
import { outdoorEntries } from './access.js'
import { airEntry } from './airlift.js'
import { stageEntrances } from './entrances.js'

const interiors = [glasshouse,bank,terminus]
export const arenas = ['Rooftop','High Line','The Works','Headquarters','Northbank','Canal Street']
export const loadouts = ['pulse','stream','scatter','lance','pulse','stream']
export const campaign = [...rooftops,...interiors.map(x => x.map)].map((map,i) => {
  const routes=i===0 ? [airEntry,...outdoorEntries[0]] : outdoorEntries[i] ?? interiors[i-3].entries
  const base={
    ...map, patrols:patrols[i],
    items: [...map.items, ...propPlacements[i].map(([x,z,kind,y=0,displayY=y])=>[x,z,kind,y,displayY])],
  }
  return [base,...sequels[i].map((waves,n)=>({...base,waves,stage:n+1}))]
    .map(stage=>stageEntrances(stage,routes,i))
})
export const maps=campaign.map(levels=>levels[0])
export const buildArena = (scene,i) => i<3 ? createArena(scene,i) : interiors[i-3].build(scene)
