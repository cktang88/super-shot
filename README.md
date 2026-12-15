# Last Shot

A first-person city thriller played in slow motion. Stand still to slow the world to 10% speed. Every arrival starts with five seconds of rising heat, sparks and a visible countdown. Press P or Esc to pause. Move to accelerate time, dash through a glass partition, or knock an item loose and catch it before it lands.

![The opening encounter on Rooftop, captured in the game](docs/gameplay.webp)

## Play

[Play Last Shot on GitHub Pages](https://cktang88.github.io/super-shot/)

Run `npm ci` and `npm run dev` with Node.js 22.12 or later, then open [localhost on port 3000](http://localhost:3000/). A current browser with WebGPU or WebGL2 is required. Use `npm run package` to create a self-contained `dist/Last-Shot.html` with the game, fonts, previews and license notices embedded. That command also builds the static site in `dist/`.

**Play** starts on Rooftop. **Locations** lets you start anywhere and choose a mode. Scripted has three hand-staged waves per location with timed reinforcements. Shuffle changes entrances, roles and timing. Endless keeps adding waves and restores one life after every third clear. Scores are saved locally by location, mode and difficulty.

| Location | What to look for |
| --- | --- |
| Rooftop | An opening near miss, glass windbreaks and a nearby blade |
| High Line | A passing train and two glass screens across the approach |
| The Works | Concrete columns, open construction bays and a returning disc |
| Headquarters | An office atrium with three routes up to the crossing |
| Northbank | Teller windows, a central staircase and a wraparound mezzanine |
| Canal Street | A subway concourse, platform stairs and an overhead footbridge |

[View gameplay from all six locations](docs/locations.webp)

[Watch the countdown, mug throw, midair catch and kick on Rooftop](docs/rooftop.mp4) in a continuous 30 fps WebGPU capture at normal game speed with the HUD hidden. The sound comes from the game’s Web Audio synthesizer, rendered offline from the same input sequence.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and look | WASD and mouse, or arrow keys to look |
| Fire or strike | Left click or Enter |
| Disarm, take or catch | E |
| Throw | Right click or Q |
| Punch or reflect a shot | F |
| Kick or break glass | V |
| Dash, jump, crouch | Shift, Space, C |
| Retry or pause | R to retry, Esc or P to pause |

On a touchscreen, drag the left stick to move and swipe to look. Use the labeled buttons for actions. On desktop, try **E** up close to disarm a figure and **E** again to make an airborne catch. The crimson trails show incoming shots. Black objects with a mint marker can be picked up.

Every shot travels at 7.5 world units per second, including reflected shots. At 10% speed a shot covers just 0.75 units per second. Aim ahead of a moving target. The entrance timer runs at normal speed while you play. Pausing freezes it. Amber arrows count down entrances outside your view. If the spot is occupied when the timer expires, the next entrance gets a fresh five seconds.

There are no reloads. Throw an empty item or swap it for something nearby. Look for mugs, cans, books, staplers, handsets and bricks on the ground, desks, benches and rooftop equipment. Left click or press **Q** to throw one. A thrown item interrupts an armed opponent, sends their item tumbling toward you and makes them stumble. Watch for **Catch** after impact. A second throw or a kick can finish an unarmed enemy. The bottle can stagger a group and the disc still returns.

[Watch a mug hit, midair catch and recovery on Rooftop](docs/stagger.mp4). The HUD is hidden for a clear view of the footwork.

After a run, **Watch replay** resimulates the same inputs and random seed with pauses compressed. Replay is available for the most recent run up to 60,000 captured frames. Press Space or Esc to skip.

## Rendering and development

![The live title scene, rendered with the same character rig as gameplay](docs/title.webp)

- [Simulation](src/game.js) runs movement, projectiles, encounters and breakables on separate player and world clocks. [Collision and routing](src/space.js) cover stairs, raised floors and the space beneath them.
- [Entrance cues](src/arrival.js) use four batches for heat on the floor, rising air, sparks and digits. [Footwork](src/gait.js) tracks planted feet while the upper body turns. [Tailoring](src/suiting.js), [fabric shading](src/fabric.js) and [portraits](src/portrait.js) distinguish the three roles.
- [Title](src/title.js), [characters](src/sentinels.js), [hands and props](src/relics.js) and [locations](src/levels.js) use procedural geometry. The title tracks the pointer and respects reduced motion. [Audio](src/audio.js) is synthesized with Web Audio.
- [Three.js r187](https://threejs.org/) uses WebGPU with a WebGL2 fallback. The [TSL pipeline](src/pipeline.js) combines painted surfaces, screen-space bounce light and ray-marched floor reflections. High adds denoised [GT-VBAO](https://github.com/norio/three-gtvbao), sun shafts and FXAA. Screen-space lighting can only sample surfaces in the camera view. Low skips the expensive screen effects.
- Medium and High enable optional lens effects. Switch them off in Settings for a flat projection. The [framing study](docs/references.md#field-of-view-and-motion) explains the 60° vertical field of view and how the two camera passes line up.
- [Surface scan credits](docs/textures.md) explain how the TSL materials use diffuse, roughness and projected normal data. [Arena dimensions](docs/scale.md) list the references for furniture, stairs and props.
- `npm test` runs the framing, simulation and replay tests. These include an input-driven clear on all three difficulty settings for every location. `npm run build` produces the static site and replaces the contents of `dist/`.
- [Reference notes](docs/references.md) cover motion, color and level studies. [Project skills](.agents/skills) and [Codex agents](.codex/agents) cover shader development, animation review, gameplay QA and independent playtesting.
