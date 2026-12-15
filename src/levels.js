import { maps as rooftops, createArena } from './arena.js'
import * as glasshouse from './maps/glasshouse.js'
import * as opera from './maps/opera.js'
import * as terminus from './maps/terminus.js'

const interiors = [glasshouse,opera,terminus]
export const arenas = ['Clocktower','Skyrail','The Foundry','Glasshouse','Opera House','Terminus']
export const loadouts = ['pulse','stream','scatter','lance','pulse','stream']
export const maps = [...rooftops,...interiors.map(x => x.map)]
export const buildArena = (scene,i) => i<3 ? createArena(scene,i) : interiors[i-3].build(scene)
