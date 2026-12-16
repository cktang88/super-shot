# Last Shot

**[Play in your browser](https://cktang88.github.io/super-shot/)** · [Controls](#controls) · [Compendium](#compendium) · [Locations and modes](#locations-and-modes) · [Minibosses](#minibosses) · [Global events](#global-events) · [Graphics and sound](#graphics-and-sound) · [Soundtrack](#soundtrack) · [Run locally](#run-locally)

A first-person city thriller drawn in black ink, vermilion and cobalt. Stand still and the world normally slows to **7% speed**. A shot is still coming your way. Step aside, toss a mug and catch what your opponent drops before it hits the floor.

[![Rooftop, Level 1 on High graphics. Two red suits approach across a reflective roof beside shattered glass.](docs/gameplay.webp)](https://cktang88.github.io/super-shot/)

Choose **Play** for [Rehearsal](docs/studio.md), a short tutorial with one stationary red suit, unlimited ammo and no damage or global events. Fire once, then move and stop to see how time affects the shot. Pause and choose **Skip tutorial** to go straight to Rooftop.

After you finish or skip Rehearsal, **Play** starts on Rooftop. Open **Locations** to replay the tutorial or jump into any of the **27 campaign levels**. You need a browser with WebGPU or WebGL2 and graphics acceleration enabled.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD | Left stick |
| Look | Mouse or arrow keys | Swipe |
| Fire or strike | Left click or Enter | Fire |
| Take, disarm or catch | E | Grab |
| Throw | Right click or Q | Toss |
| Punch or reflect a shot | F | Parry |
| Kick or break glass | V | Kick |
| Dash | Shift | Dash |
| Jump | Space | Jump |
| Crouch | C | — |
| Pause | Esc or P | Pause |
| Retry | R | Pause → Restart |
| Skip the current entrance sequence or miniboss intro | Space, Enter or left click | Skip |

### Your first campaign wave

These are the base rules. Check the pause menu for any [global events](#global-events) in your run.

1. **Watch the entrances.** The camera zooms in when a suit comes through a door, arrives by lift or train, or descends from the helicopter. Combat and countdowns pause while you see each simultaneous arrival in turn. The camera then returns to your original aim. Skip the sequence with **Space**, **Enter**, left click or **Skip**. Reduced motion uses static cuts. Heat and sparks still mark other arrivals. Each entrance gives five seconds of active play before combat, even in slow motion. White arrows point to entrances out of sight. Arriving suits are solid from the first second, and so is everyone else on the floor. Blocking a spot moves the entrance and restarts the warning.
2. **Read the trails.** Moving brings the world up to 74% speed. Turning and attacking also speed it up. Your shots travel at the same speed as incoming shots. A bright flash marks the spot an opponent has targeted.
3. **Look for ivory diamonds.** They mark items you can take. There are no reloads. Swap an empty item for a fresh one or throw it. Mugs, cans, books, staplers, handsets and bricks work too.
4. **Catch the drop.** Punches, kicks and blunt throws stagger and disarm regular suits. A punch or kick during the stagger knocks them down. Aim at their body and land another melee hit before they stand up. Only the Blade and Disc are lethal when thrown. When **Catch** appears, press **E** or tap **Grab**. You need a clear path and must be within 1.5 game units. A disarmed opponent will eventually seek another item.

<details>
<summary>Timing, special items and armor</summary>

**Punch** connects after 0.13 seconds and **Kick** after 0.19. The next unarmed strike is available 0.55 seconds after starting a punch or 0.80 seconds after starting a kick. Both run on your clock. Switching between them or grabbing another item cannot skip recovery. The target must be within 30° of center when the strike lands. A punch reaches 1.75 game units and a kick reaches 1.95. Cover blocks both.

**Knockdown** gives you time to catch the dropped item or turn to another opponent. Land a punch or kick while a suit is stumbling. The suit falls in the direction of the hit, then pushes back up immediately. The first impact eases into a stumble. A second punch brings the suit down in about half a second. A second kick takes about two thirds of a second. Only that suit changes pace, so a follow-up can still connect while the world moves slowly. A close melee hit after landing and before they finish standing earns a **Finisher**. Start by aiming down and follow the torso as it rises. Blunt throws stay nonlethal.

**Blade parries** work throughout the downswing, from 0.033 to 0.275 seconds. One cut can deflect several approaching shots within 1.13 game units. The upward return leaves you exposed. Face both the shooter and the incoming path within 7° for a return along the original path. Wider blocks send the shot harmlessly aside. Each swing takes 0.72 seconds, including the follow-through and recovery.

Shots travel 7.5 units per world second. That works out to 0.525 units per real second at rest and 5.55 at full movement speed. Most throws travel at up to 6.6 units per world second. Bricks travel at 5.8, and the disc travels at 7.2 outbound and 7.4 on return.

The **Shotgun** sends a round cone of trails around a center shot. You see nine trails when you fire and five coming toward you. The pattern rotates with each volley.

Loose items tumble, clatter and settle in world time. They can slide off a ledge, bounce down stairs or fall again when the object underneath breaks. Listen for the first impact and the quieter taps that follow.

Heavy throws arc down sooner. A brick drops faster than a can. A bottle can stagger a group. Walls and intact glass block midair catches.

The **Blade** travels farther than the **Disc**. The Disc turns at the first enemy or wall, or after 0.95 world seconds. It flies straight toward your position at that moment and can hit another opponent on the way back. Step aside and it will fly past. Step back into its path with empty hands to catch it automatically. With full hands, it drops at your feet.

[Black and blue suits](#difficulty-and-suit-types) have different defenses. White sparks mark a blocked hit on permanent armor. A blue spark marks a deflection.

</details>

## Compendium

Open **Compendium** from the main menu or while paused. The 28 silhouettes cover five enemy types, nine minibosses, six weapons and eight throwables. A suit appears in color when it joins combat, and a miniboss appears during its entrance. Gear counts when you or an opponent carry it, or when you get a **Take** or **Catch** prompt.

An animated card announces the first encounter with each opponent and the first time you carry each item. It pauses with the game and respects reduced motion. Open a revealed card to see its full portrait, traits and first location. **New** marks unread entries. Use the arrows to browse and **Esc** to go back. The six gold finishes appear on weapon cards when encountered. Seeing one unlocks its picture. [Collecting a prize](#gold-collection) separately makes it eligible to appear on replays.

Discoveries stay in this browser across retries and campaign resets. Older saves retain evidence of defeated minibosses and collected prizes. Other entries unlock as you play.

## Locations and modes

Play **Level 1 across all nine locations** in the order below, then return to Rooftop for Level 2. The third circuit ends at Backstage, where you can continue into Endless.

[See the city through the windows](docs/references.md#city-views-from-the-playable-spaces) for in-game views and the architectural references behind all ten locations.

[![Four gameplay views. Rehearsal and Night Mail on top, Steam House and Backstage below.](docs/new-locations.webp)](docs/new-locations.webp)

Each level has three regular waves. The table counts regular opponents on Standard and Expert before events. [Minibosses](#minibosses) are extra. Rookie keeps about 60% of each wave in every mode, giving you six opponents on Rooftop Level 1.

| Location | Level 1 | Level 2 | Level 3 | Physical entrances |
| --- | ---: | ---: | ---: | --- |
| Rooftop | 11 | 15 | 18 | Helicopter descent and stairwell doors |
| [Night Mail](docs/sleeper.md) | 7 | 10 | 13 | Sleeper cabin and mail car door |
| Headquarters | 18 | 21 | 24 | Executive lift and west studio |
| High Line | 14 | 18 | 21 | Street lift and concourse gates |
| [Steam House](docs/baths.md) | 10 | 13 | 14 | Laundry and boiler room doors |
| The Works | 18 | 21 | 24 | Construction hoist and loading shutter |
| Northbank | 19 | 22 | 25 | Gallery lift and private banking office |
| Canal Street | 18 | 21 | 25 | West local train and upper express train |
| [Backstage](docs/theatre.md) | 10 | 12 | 14 | Scene dock and goods lift |

[Opening views of the original six locations](docs/locations.webp) · [Floor plans and sightlines](docs/sightlines.svg)

- **Scripted** follows a set sequence of arrivals. On Night Mail, Steam House and Backstage, clear each section and follow the arrow to the next marker. The routes take you through connected train cars, around the bathhouse wash stations and up into the theater rigging.
- **Shuffle** varies entrances, roles and timing while keeping the level’s base wave sizes. Waves advance without markers.
- **Endless** starts with Level 1, adds escalating waves without markers and restores one life every three waves, up to your starting total.

### Minibosses

[![All nine miniboss entrances captured in the game.](docs/minibosses.webp)](docs/minibosses.webp)

**Beat all nine to finish the campaign.** Every third mission ends with a miniboss, at Headquarters, The Works and Backstage on each level. A new campaign shuffles the nine names without repeats. **Locations** shows the draw, checkmarks and your saved progress. Scripted and Shuffle share the draw across difficulties. Rehearsal and Endless have no minibosses.

Pick any mission directly. If you finish Backstage Level 3 early, the next destination points you toward a missed fight. After nine victories, **Play** starts a new draw. Your collection and best scores carry over.

Clear the final regular wave for a five-second entrance with a [distinct theme](src/boss-score.js) and a hint. Press **Space** or **Enter**, left click or tap **Skip** to jump into the fight. You keep your health and equipment, regain your dash and get a brief grace period.

**Read the boss display.** HP shows the remaining health. Gold shields protect that health. Rookie starts with two shields, Standard with three and Expert with four. The Twins share one guard.

| Cue | What it means |
| --- | --- |
| Guard open · Hit now | One hit can remove a gold shield. The opening lasts until a hit connects. |
| Blocking · Dodge | The boss blocks ordinary hits for 3.75 world seconds, even after the last shield is spent. Moving speeds up the countdown. A reflected shot can get through after the first world second. |
| Guard broken · Attack | The gold guard stays down. Hits can take HP and the boss can stagger or fall. Permanent armor and blue blocks still work. |

**Incoming strike** warns of a close counter. Bosses hold onto their gear until defeat, even when knocked down.

| Miniboss | What to watch for |
| --- | --- |
| The Vault | A leap locks onto your position. Leave the red circle before the landing. |
| The Breaker | Slow ink blasts burst on contact. Marked glass partitions can shield you once before shattering. Structural walls hold. |
| The Duet | Two gold weapons fire alternating shots down the same lane. |
| The Drummer | A 13-shot burst gives way to 2.8 world seconds of recovery. |
| The Tank | Permanent black armor and three health marks. Each exposed hit removes one mark. |
| The Counter | The guard recharges in 0.68 world seconds. Watch the blue bar. |
| The Twins | Two opponents enter together. Each has one health mark. Both must fall. |
| The Ghost | Moves at twice the usual enemy speed in deep slow motion. |
| The King | Combines black armor with a blue guard. One exposed hit gets through when the guard is spent. |

#### Gold collection

Select **Collect** on the victory screen to save the boss’s gold edition. Holding their gold item when you win also collects it. Each boss has a separate entry, including bosses that share a base item. The six gold models have raised trim, dark enamel inlays and engraved surfaces. Baked ambient occlusion darkens recesses, while highlights move as you turn. Each edition keeps the normal item stats.

A fresh replay of that mission or an earlier cleared mission has a **12% chance** to put one eligible gold item at an existing pickup spot. A toast announces it at the start. Gear restrictions still apply, and **Retry** keeps the same roll. Progress is saved in this browser.

### Global events

**Settings → Global events** is on by default. A run can have up to two compatible events. Pause to read their effects. Minibosses keep their own defenses, group sizes and entrances during events. The Breaker, Duet and Drummer also keep their signature gear. Retrying keeps the same seed and events if your settings stay the same. Choosing the location again rolls a new seed.

Each cell shows **chance of any event / chance of a second event given the first**. Endless uses Level 1 odds. On Expert Level 3, 82% of runs have an event and 32% of those have two, or about 26% of all runs.

| Difficulty | Level 1 | Level 2 | Level 3 |
| --- | ---: | ---: | ---: |
| Rookie | 12% / 0% | 22% / 0% | 34% / 5% |
| Standard | 27% / 0% | 44% / 8% | 60% / 18% |
| Expert | 48% / 8% | 65% / 19% | 82% / 32% |

<details>
<summary>All 21 events</summary>

| Event | Effect |
| --- | --- |
| Second chance | Start with one extra life. |
| Encore | Recover one life after each wave, up to your starting total. |
| Quickstep | Dash recharges twice as fast. |
| On foot | Dash is disabled. |
| Hang time | Jump 40% higher. |
| Hot pursuit | Enemies move 25% faster. |
| Slow burn | All shots travel 35% slower. |
| Freeze frame | Time slows to 1% at rest. |
| Restless | Time runs at 24% at rest. |
| Flat arc | Thrown items drop 80% less. |
| Travel light | Only guns can be thrown. |
| Bottomless | Your guns have unlimited ammo. |
| Hands off | Keep a pistol with unlimited ammo. Melee, grabs and disarms are disabled. |
| Street fight | Enemies carry bats and blades. |
| Pistols only | Everyone gets pistols. |
| Shotguns only | Everyone gets shotguns. |
| Gun ban | Start with a blade. You cannot use guns. |
| Double act | Enemies arrive in pairs. Waves with an odd number of opponents gain one more. |
| Cold open | Enemies appear without warning. |
| Black tie | Every regular enemy wears armor. |
| Blue hour | Every regular enemy can deflect. |

[Event weights and pairing rules](src/events.js)

</details>

### Difficulty and suit types

Choose **Settings → Difficulty** from the main or pause menu. A change during play takes effect on restart or the next run. The Locations screen tracks clears and best scores separately by mode and difficulty.

| Difficulty | Lives | Blue suits in regular waves |
| --- | ---: | --- |
| Rookie | 4 | None, with smaller waves |
| Standard | 2 | One per wave after the opening wave of Level 1 |
| Expert | 1 | Present from the first wave, with more in larger groups |

![Three suit types in a staged rooftop gameplay view. A black suit with a white shirt stands between a red suit and a cobalt defender.](docs/defender.webp)

In regular waves, **black suits** appear from Level 2 or during Black Tie. Their graphite jackets catch silver highlights, with a scarlet lining and white shirt. Their armor is permanent. Only the head and the exposed white shirt take damage. The shirt moves as the jacket opens and disappears from view when the wearer turns away. A blocked hit throws white sparks and makes a metallic ping. Every pellet in a spread resolves separately. Blunt throws, punches and kicks can still stagger or knock down a black suit. Finishers also need an exposed area.

**Blue suits** raise their ivory cuff just before impact. After blocking a shot they guard that spot for **one world second**. A burst can bounce off the same spot, but a hit elsewhere can get through. Each blue spark marks a block. Extra impacts never extend the window. The blue bar refills **1.65 world seconds** after the first block, leaving a short opening even after a full burst.

A thrown item spends the guard in one contact. Melee bypasses it, and a staggered suit cannot block. The Counter and The King keep their single-contact defenses. Only The King combines a guard with armor.

### Retry and replay

On your last hit, the camera pulls overhead. Press **R** during the fall to retry, or **Enter**, **Space** or **Esc** to skip to results. Your system’s reduced-motion setting skips the fall and return camera moves.

Choose **Watch replay** on the results screen for a third-person cut of your last run. The camera follows the player through the level and compresses quiet stretches. Each run can feature up to three highlights. Chains get a moving camera and a slow-motion finish. For a featured shot that travels at least six game units, the camera follows the projectile and zooms in through impact. Ordinary single eliminations play at the usual replay speed.

**Skip**, **Space**, **Enter** or **Esc** returns to results. With reduced motion enabled, the camera stays with the player and skips the highlight cuts and slow motion. Replays preserve inputs, entrances, events and weather for runs up to 60,000 recorded frames.

## Graphics and sound

[![Rain on Rooftop, High Line and The Works alongside the indoor lighting at Headquarters, Northbank and Canal Street](docs/weather.webp)](docs/weather.webp)

Each outdoor run has a **25% chance of rain**. Drops stop at cover and ripple on exposed floors. Wind catches jacket hems and ties. Indoors, dust drifts through light from office skylights, bank windows and station fixtures.

| Settings → Graphics | What changes |
| --- | --- |
| Automatic | Selects Low for software rendering, Medium for coarse pointers and High otherwise |
| Low | Keeps the ink treatment, weather and lower-resolution floor reflections |
| Medium | Adds indirect light, glare, sunbeams and screen-space reflections on metal and upper floors |
| High | Improves reflection detail and adds denoised ambient occlusion and FXAA |

**Print effects** controls grain, halftone, lens distortion and light effects. **Camera shake** has its own switch. The renderer processes light in HDR and outputs a standard dynamic range image.

### Soundtrack

Choose **Soundtrack** on the main menu to listen without starting a run. All **19 tracks** are available immediately. Browse **Locations** for the ten map themes or **Minibosses** for nine arrangements that open with each character’s entrance. Miniboss tracks render on demand and can take a moment to start.

Click a track to play it, drag across the waveform to seek, or select **Repeat track** to loop it. Otherwise the player advances through both lists and wraps back to the first song. Use **Space** to pause or resume, **←** and **→** to change tracks, and **Esc** to return to the menu. The volume slider also sets music volume for gameplay.

Each location has its own [original track](tools/score/README.md), including Rehearsal. Listen for its piano theme returning as a synth hook on Rooftop. The music continues across retries and crossfades when you change maps. The beat stays steady as time slows. Each miniboss has a separate live arrangement that builds from its entrance motif. Adjust **Music** independently of **Master volume**.

## Run locally

Run these commands from the repository root with Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Open [localhost on port 3000](http://localhost:3000/).

| Command | Result |
| --- | --- |
| `npm test` | Checks simulation, campaign clears, motion, framing, weather and replays |
| `npm run build` | Replaces `dist/` with the static site |
| `npm run preview` | Serves the built site locally |
| `npm run package` | Creates `dist/pages/` for hosting with on-demand music and `dist/Last-Shot.html` for offline play with all music, fonts and license notices embedded |
| `node tools/check-hud.mjs` | Checks the packaged boss HUD against touch controls at eight phone sizes. Requires Playwright and Chromium. |

## Development and references

<details>
<summary>Rendering, animation and game systems</summary>

- **Rendering** — [Three.js r187](https://threejs.org/) and the [TSL pipeline](src/pipeline.js) combine the world and foreground in linear light. The [print pass](src/print.js) separates the inks and draws contours from depth. [GT-VBAO](https://github.com/norio/three-gtvbao) supplies ambient occlusion on High.
- **Materials and light** — [Scanned textures](docs/textures.md) supply roughness and height data for concrete, marble, paint and steel. [Surface lighting](src/highlights.js) uses height gradients to shade fine relief. [Planar floor reflections](src/reflection.js) can show offscreen objects. Screen-space reflections only see what the main camera sees.
- **Atmosphere** — [Rain](src/rain.js), [haze and wear](src/atmosphere.js), [indoor shafts](src/shafts.js) and [daylight](src/sunlight.js) share the ink palette. See the [weather studies](docs/references.md#weather-wear-and-light).
- **Characters** — [Footwork](src/gait.js), [tailoring](src/suiting.js), [wind and fabric motion](src/drape.js), [portraits](src/portrait.js) and [hands](src/relics.js) shape each pose. The [live title scene](docs/title.webp) uses the gameplay rig.
- **Simulation** — [Player and world clocks](src/game.js), [encounter scripts](src/encounters.js), [section scripts](src/districts.js), [collision](src/space.js), [loose item physics](src/loose.js) with [cannon-es](https://github.com/pmndrs/cannon-es), [pursuit](src/navigation.js), [item recovery](src/rearm.js) and [replay](src/replay.js) govern each run.

</details>

<details>
<summary>Map checks and visual review</summary>

| Command | Check |
| --- | --- |
| `node tools/duel-check.mjs` | Try 324 opening sequences against the nine minibosses on Standard |
| `node tools/portraits.mjs` and `node tools/gear-art.mjs` | Render the compendium artwork from game models. Requires Playwright and Chromium |
| `node tools/layout.mjs` | Inspect floors and regenerate the sightline plans |
| `node tools/pursuit.mjs` | Simulate pursuit at 30 Hz and report failed routes and abrupt turns |
| `node tools/materials.mjs` | Validate triangle area, UVs and metal tags across all nine locations. Requires `@napi-rs/canvas` |
| `node tools/coplanar.mjs` | Check both storeys for overlapping horizontal surfaces that can flicker. Requires `@napi-rs/canvas` |
| `node tools/tour.mjs` | Capture fixed views of the original six locations. Add `--only 0-5,0-6,0-7` for the slow rooftop pan. Requires Playwright and Chromium |
| `node tools/compare-art.mjs --quality high` | Capture live Rooftop gameplay beside the [original ink reference](docs/art/rooftop-red-ink.png). Requires Playwright and Chromium |

For a local comparison, run `npm run package` first and add `--local` to the comparison command. Open `side-by-side.png` for the full frames and `detail-sheet.png` for matching close-ups.

[Reviewer instructions](.codex/agents/last-shot-playtest-judge.toml) · [Project skills](.agents/skills) · [Agents](.codex/agents) · [Arena dimensions](docs/scale.md) · [Motion and art references](docs/references.md)

</details>

<details>
<summary>Earlier footage and design studies</summary>

These clips and stills predate the current red-ink treatment. They document movement, timing and layout changes.

- [Character motion comparison](docs/stride.mp4) · [Fall and retry](docs/fall.mp4) · [Landing study](docs/references.md#stumble-and-landing)
- [Rooftop opening](docs/rooftop.mp4) · [Midair catch and recovery](docs/recovery.mp4) · [Stagger and follow-through](docs/stagger.mp4)
- [Prop silhouettes](docs/profiles.jpg) · [Service-arm profiles](docs/arsenal.webp) · [Pickup locations](docs/pickups.webp) · [Side routes](docs/routes.webp)

</details>
