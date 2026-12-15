import { maps as rooftops, createArena } from './arena.js'
import * as glasshouse from './maps/glasshouse.js'
import * as bank from './maps/bank.js'
import * as terminus from './maps/terminus.js'

import { sequels, patrols } from './encounters.js'
import { propPlacements } from './props.js'

const interiors = [glasshouse,bank,terminus]
export const arenas = ['Rooftop','High Line','The Works','Headquarters','Northbank','Canal Street']
export const loadouts = ['pulse','stream','scatter','lance','pulse','stream']
export const maps = [...rooftops,...interiors.map(x => x.map)].map((map,i) => ({
  ...map, patrols:patrols[i],
  items: [...map.items, ...propPlacements[i].map(([x,z,kind,y=0,displayY=y])=>[x,z,kind,y,displayY])],
}))
export const campaign = maps.map((map,i)=>[map,...sequels[i].map((waves,n)=>({
  ...map, waves, stage:n+1,
}))])
export const buildArena = (scene,i) => i<3 ? createArena(scene,i) : interiors[i-3].build(scene)
