# Last Shot

A first-person city thriller in black ink, vermilion and warm paper. Stand still to slow the world to 7% speed. Each enemy forms over five seconds, with a band of heat rising from their feet to their head. Press P or Esc to pause. Move to accelerate time, dash through a glass partition, or knock an item loose and catch it before it lands.

![The opening encounter on Rooftop, captured in the game](docs/gameplay.webp)

## Play

[Play Last Shot on GitHub Pages](https://cktang88.github.io/super-shot/)

Run `npm ci` and `npm run dev` with Node.js 22.12 or later, then open [localhost on port 3000](http://localhost:3000/). A current browser with WebGPU or WebGL2 is required. Use `npm run package` to create a self-contained `dist/Last-Shot.html` with the game, fonts, previews and license notices embedded. That command also builds the static site in `dist/`.

**Play** starts on Rooftop. **Locations** lets you choose any of the 18 levels. Each location has three levels of three waves each. Clear a level to move to the next one in the same location. After level three, you can continue to the next location. A check mark records each clear for the selected difficulty and mode.

- **Scripted** uses timed groups and hand-picked entrances. Some enemies follow a route across the scene before turning to face you. Getting close can attract their attention earlier.
- **Shuffle** varies the entrances, roles and timing for the selected level. A replay uses the same random seed.
- **Endless** keeps adding waves and restores one life after every third clear.

Starting in level two, watch for **black suits** with ivory lapels and red armbands. The first hit breaks their armor and turns the suit red. Until then they keep moving and holding their item, even if you hit them with a thrown object. An entire spread counts as one impact against armor. Once the suit turns red you can disarm or stagger them normally.

| Location | What to look for |
| --- | --- |
| Rooftop | An opening near miss, a glazed nursery and a nearby blade |
| High Line | A passing train and a glazed ticket hall |
| The Works | Concrete columns, open construction bays and a returning disc |
| Headquarters | An office atrium with three routes up to the crossing |
| Northbank | Teller windows, a central staircase and a wraparound mezzanine |
| Canal Street | A subway concourse, platform stairs and an overhead footbridge |

[Rain and indoor lighting](docs/weather.webp) · [All six locations in Red Ink](docs/locations.webp) · [Floorplans and sightlines](docs/sightlines.svg) · [The Rooftop art reference](docs/art/rooftop-red-ink.png)

Each new run on Rooftop, High Line or The Works has a 25% chance of rain. Replays preserve the weather. Watch for splashes on exposed flooring and drifts of dust under the indoor lights.

### Earlier builds and motion studies

The following videos and model comparisons show the animation work before Red Ink. [Pickup locations](docs/pickups.webp) and [side routes](docs/routes.webp) also use the earlier palette.

[Compare the old and new character motion](docs/stride.mp4) side by side. The 30 fps clip isolates five movements on a plain stage so you can see foot contact, shoulder rotation and elbow movement. Both characters use the same earlier prop designs.

[Watch the fall and retry](docs/fall.mp4) · [Motion studies](docs/references.md#stumble-and-landing) · [Compare prop silhouettes](docs/profiles.jpg)

On your last hit, the camera pulls back to show the stumble and landing. **Enter**, **Space** or **Esc** skips to results. Press **R** during the fall or select **Try again** to drop into the same level. The entrance clock starts when control returns. The system reduced-motion setting skips both camera moves. The clip cuts straight to retry and hides the interface.

[Earlier footage of a slow throw, midair catch and enemy pickup on Rooftop](docs/recovery.mp4). This 30 fps capture uses the game renderer with the HUD hidden. Audio was rendered from the same gameplay events.

[Earlier footage of the countdown, mug throw, midair catch and kick on Rooftop](docs/rooftop.mp4) in a continuous 30 fps WebGPU capture at normal game speed with the HUD hidden. The sound comes from the game’s Web Audio synthesizer, rendered offline from the same input sequence.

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

On a touchscreen, drag the left stick to move and swipe to look. Use the labeled buttons for actions. On desktop, try **E** up close to disarm a figure and **E** again to make an airborne catch. The crimson trails show incoming shots. Black objects with an ivory diamond can be picked up.

Both sides’ shots travel at 7.5 units per world second. At rest they cover 0.525 units per real second. Running brings the world up to 74% speed, or 5.55 units per real second. Aim ahead of moving targets. Entrance effects run on active play time and freeze on pause. White arrows brighten as hidden enemies form. If someone blocks a marked spot, the replacement entrance gets a fresh five seconds.

Move within 1.5 units of an airborne item to see **Catch**. Press **E** or tap **Grab** before the item leaves reach. Walls and intact glass block a catch. The returning disc still catches itself if your hands are empty.

The bright flash marks the point an enemy has committed to. A short sidestep can clear an entire three-shot burst. Enemies take turns making that final commitment. Several shots can still be in the air together, so look for a solid corner before you move.

Most throws travel at up to 6.6 world units per second. Bricks travel at 5.8, and the disc travels at 7.2 on the way out and 7.4 on the way back. Give a moving target more lead than you would for a shot.

There are no reloads. Throw an empty item or swap it for something nearby. Look for mugs, cans, books, staplers, handsets and bricks on the ground, desks, benches and rooftop equipment. Left click or press **Q** to throw one. A thrown item interrupts an armed opponent, sends their item tumbling toward you and makes them stumble. Watch for **Catch** after impact. A second throw or a kick can finish an unarmed enemy. The bottle can stagger a group and the disc still returns.

Leave a disarmed enemy alone and they will look for the nearest unclaimed blade, bat or loaded firearm by walking distance. You can take the item until their hand reaches it. If you do, they will search again. Office supplies, bottles and discs remain available to you.

[Earlier footage of a mug hit, midair catch and recovery on Rooftop](docs/stagger.mp4). The HUD is hidden for a clear view of the footwork.

After a run, **Watch replay** resimulates the same inputs and random seed with pauses compressed. Replay is available for the most recent run up to 60,000 captured frames. Press Space or Esc to skip.

## Rendering and development

![The live title scene, rendered with the same character rig as gameplay](docs/title.webp)

- [Simulation](src/game.js) runs movement, projectiles, encounters and breakables on separate player and world clocks. [Collision and routing](src/space.js) cover stairs, raised floors and the space beneath them. [Item recovery](src/rearm.js) uses the same routes. [Pursuit](src/navigation.js) accounts for other characters and tight corners. Run `node tools/layout.mjs` to check the floors and redraw the sightline plans.
- Run `node tools/pursuit.mjs` to simulate a runner pursuing a stationary player at 30 Hz. The check visits each ordered pair of spawn and starting points, then tests wall contacts. It counts failed approaches and direction changes greater than 120° in one frame.
- [Encounter scripts](src/encounters.js) set group timing, entrances and opening routes. Reinforcements in levels two and three wait for both their scheduled time and enough eliminations to keep the combined number of announced and active opponents at five or fewer.
- [Entrance cues](src/arrival.js) use a rising reveal on the character, clothing and held object, with a heated floor and sparks. [Footwork](src/gait.js) tracks planted feet while the upper body turns. [Tailoring](src/suiting.js), [fabric shading](src/fabric.js) and [portraits](src/portrait.js) distinguish the three roles.
- [Title](src/title.js), [characters](src/sentinels.js), [hands](src/relics.js), [prop designs](src/collection.js) and [locations](src/levels.js) use procedural geometry. The title tracks the pointer and respects reduced motion. [Web Audio](src/audio.js) combines synthesized effects with a [three-track original score](tools/score/README.md).
- [Three.js r187](https://threejs.org/) uses WebGPU with a WebGL2 fallback. The [TSL pipeline](src/pipeline.js) combines the world and foreground in linear light. [The print pass](src/print.js) reads their shared depth contours, separates the red and black inks, and adds paper grain and halftone to the washes. **Print effects** toggles screen tone, grain and edge distortion. The character, scenery and prop artwork remains inked at every setting.
- [Planar reflections](src/reflection.js) use a second camera mirrored across the ground, so the floor can show moving figures and architecture outside the main view. The depth gap between the floor and the virtual image controls how sharply they meet. Higher quality settings raise reflection resolution. Medium and High add screen-space bounce light and ray-marched reflections for raised decks and metal surfaces. These rays only see objects in the camera view. The glare and daylight passes use the bright parts of the HDR scene and gaps in the skyline before conversion to a standard display. High adds denoised [GT-VBAO](https://github.com/norio/three-gtvbao) and FXAA.
- [The live cover](src/title.js) uses a reverse portrait camera for the two large shards. During play, broken panes sample the current image with a different offset on each rotating facet. The [framing study](docs/references.md#field-of-view-and-motion) explains the 60° vertical field of view and how the two camera passes line up.
- [Rain](src/rain.js) follows crosswinds and checks the cover above each impact. [Indoor shafts](src/shafts.js) follow the skylight, west windows and station fixtures. [Haze and surface wear](src/atmosphere.js) use the scene depth before the foreground is drawn. [Weather studies](docs/references.md#weather-wear-and-light) explain the visual references and approximations.
- [Surface scan credits](docs/textures.md) explain how concrete, marble, painted panels and steel use measured diffuse, roughness and height data. [Surface lighting](src/highlights.js) uses height gradients to perturb the shading normal, with a separate specular response on metal. Run `node tools/materials.mjs` with `@napi-rs/canvas` installed to check UVs and metal tags in all six locations. [Arena dimensions](docs/scale.md) list the references for furniture, stairs and props.
- `npm test` runs the framing, simulation and replay tests. These include an input-driven clear on all three difficulty settings for every location. `npm run build` produces the static site and replaces the contents of `dist/`.
- [Reference notes](docs/references.md) cover motion, color and level studies. [Project skills](.agents/skills) and [Codex agents](.codex/agents) cover shader development, animation review, gameplay QA and independent playtesting.

### Art review

With Playwright and Chromium installed, run `node tools/compare-art.mjs` to pair
the live Rooftop opening with the [ink reference](docs/art/rooftop-red-ink.png).
Use `--quality high` to include HDR glare and screen-space light bounce. Use
`--local` after `npm run package` to compare a local build. See
[the reviewer instructions](.codex/agents/last-shot-playtest-judge.toml) for the
motion checks. The HDR stage processes linear light internally and delivers an
SDR print in the browser.
