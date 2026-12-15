---
name: last-shot-gameplay-qa
description: Reproduce and test Last Shot gameplay, simulation clocks, pickups, movement, encounter difficulty and browser controls. Use for regressions or balance changes. Use the shader skill for rendering defects.
---

# Last Shot gameplay QA

From the repository root, run `node --test` and `npm run build`. Record the actual test count. Read `src/game.js` for simulation behavior, `src/space.js` for collision and `src/main.js` for browser input.

## Isolate a rule

Create a fresh `Game` for each case. Use `maps` from `src/levels.js` with the matching arena index. Capture emitted events in order. Advance `update(dt, input)` with seconds and explicit movement axes. Compare world time, elapsed time, entity state and score before and after the action.

This smoke test places the player two meters from the first Rooftop sentinel and exercises a disarm followed by an airborne catch.

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict'
import { Game } from './src/game.js'
import { maps } from './src/levels.js'

const events = []
const game = new Game(maps[0], 0, 1, false, name => events.push(name))
const idle = { x: 0, z: 0 }
const marked = game.warnings[0].pos.clone()
game.update(4.999, idle)
assert.equal(game.enemies.length, 0)
game.update(.001, idle)
const enemy = game.enemies[0]
assert.ok(marked.equals(enemy.pos))
events.length = 0
const item = enemy.kind
game.pos.copy(enemy.pos).z += 2
assert.equal(game.target()?.action, 'Disarm')
game.take()
assert.equal(enemy.kind, 'fists')
assert.equal(game.target()?.action, 'Catch')
game.take()
game.update(1 / 60, { x: 0, z: 0 })
assert.equal(game.item.kind, item)
assert.equal(game.catches, 1)
assert.deepEqual(events, ['disarm', 'catch'])
JS
```

When checking spawns, compare the original marker ID and position to the actor after five active seconds. Camp an entrance and verify a replacement gets its own full countdown with no false burst at the canceled mark. Check offscreen cues, pause and a slow display. For flight, compare distance traveled per **world** second for both sides and a reflection. Check that aiming at the original position of a crossing opponent can miss.

Extend the affected case with its opposite. Try a blocked reach behind cover, a missed catch, a reflected bolt or a dash during cooldown. Compare identical input durations at 30, 60 and 120 Hz. Check that a pause freezes state and that a restart clears stale projectiles, timers and pressed inputs.

## Play the scenario

Run `npm run dev`. Confirm the controls displayed in the game against actual input, including pointer-lock loss and resume. Exercise a full encounter through the UI. For balance work, repeat with the same arena, difficulty and route. Record attempts, wins, damage sources and whether the player had a visible opportunity to react. Keep scripted simulation results separate from hands-on play.

For a defect, report the shortest reliable reproduction, expected and observed behavior, severity and affected files. When implementing a fix, add a focused regression test and rerun the suite, build and affected play sequence.
