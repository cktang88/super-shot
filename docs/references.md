# Visual and motion studies

The characters, scenes, models, interface art and audio are original to Last Shot. The locomotion curves use motion data from Carnegie Mellon. The film, game and architecture studies below are visual references.

## Reading fast action

I sampled frames from six official trailers and the short embedded loops on the three Steam pages. Several of the short loops are title cards. The useful sequences were the ones that showed two actions together.

* [SUPERHOT](https://store.steampowered.com/app/322500/SUPERHOT/) — the launch trailer cuts from a close strike to an object rotating in open space. Keep the disarmed object aloft long enough to see its silhouette, then give the player a generous catch window. In the other trailer, broken pieces continue a motion after impact. Use the simulation clock for debris.
* [MIND CONTROL DELETE](https://store.steampowered.com/app/690040/SUPERHOT_MIND_CONTROL_DELETE/) — release and reveal trailers. Long streaks make converging trajectories readable at a glance, including against distant figures. Separate friendly and hostile trails by hue and add bright cores. Keep the center of the screen clear between bursts.
* [SUPERHOT VR](https://store.steampowered.com/app/617830/SUPERHOT_VR/) — Accolades and Boxing Day Update. A momentary open palm sells a catch. A strong silhouette at full extension makes a strike readable before the arm recoils.

## Standing still

In [a 2018 Steam reply](https://steamcommunity.com/app/322500/discussions/1/1727575977560396290/#c1736589519987260829), Sandra from the SUPERHOT Team attributes the slow passage of time at rest to small involuntary body movements. The [No Restart challenge description](https://www.trueachievements.com/game/SUPERHOT/walkthrough/4) separately lists a complete time stop as a special rule.

Last Shot uses its own idle rate of 7% from the opening frame. A two-second wait advances the simulation by 140 milliseconds. Entrance warnings use a separate five-second active clock, so the player gets the same notice at rest or in motion. The [replay test](../test/replay.test.js) checks that, after the entrance effect, the opening projectile and runner move at 30, 60 and 120 Hz and arrive at the same positions on replay. Pause halts the simulation.

## Throwing and catching

The phase diagram in [Seroyer et al., *The Kinetic Chain in Overhand Pitching*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3445080/) separates acceleration, release and deceleration. Animation Mentor’s notes on [anticipation](https://www.animationmentor.com/blog/anticipation-the-12-basic-principles-of-animation/) and [overlapping action](https://www.animationmentor.com/blog/follow-through-and-overlapping-action-the-12-basic-principles-of-animation/) helped translate that sequence to a first-person view. The free hand comes up as the throwing arm draws back. The elbow leads the forward motion, the wrist turns late, and the open hand travels across the screen after release.

The [timings](../src/motion.js) are tuned for play. A can leaves the hand after 106 ms, a mug after 128 ms and a brick after 164 ms. The windup runs on the player clock. At release, the renderer samples the last grip pose and the object starts turning and falling on the world clock. The [action tests](../test/actions.test.js) check release and impact separately and replay the Rooftop catch and kick.

## Stagger and recovery

In the short [SUPERHOT Steam loop](https://store.steampowered.com/app/322500/SUPERHOT/), an item rotates into view above the struck character. At four samples per second, the silhouette separates from the character over several samples. The player needs to see both the reaction and the catch opportunity. In Last Shot the original throw deflects low and the dislodged item arcs to the other side. The Catch prompt appears after contact.

Drew Adams explains how body parts lag a change of direction in [Follow-through and Overlapping Action](https://www.animationmentor.com/blog/follow-through-and-overlapping-action-the-12-basic-principles-of-animation/). Dave Burgess describes how motion and holds convey weight in [Timing](https://www.animationmentor.com/blog/timing-the-12-basic-principles-of-animation/). The [Rooftop clip](stagger.mp4) shows that idea in the game. The shoulders recoil first. The head tips back as the hand opens, then the knees bend to absorb the step. The character regains balance before pursuing the player again.

The timing is our own. A mug staggers a ranger for 0.80 world seconds. A brick moves the same character farther and holds them for about 0.86 world seconds. The [stagger tests](../test/stagger.test.js) track hand continuity, the order of the head and hip motions, planted feet, interrupted attacks and recovery against obstacles.

## Art direction

* [Arcane production interviews and breakdown clips](https://www.netflix.com/tudum/features/arcane-season-two-behind-the-scenes) — cool silhouettes against a warm pool of light, diagonal staging, and small sharp highlights on dark costumes. Give each location its own dominant light and reserve hot red for danger.
* [Official gallery](https://www.arcane.com/en-us/) and [Fortiche](https://forticheprod.com/) — angular planes carry expression in close shots. Use dark contours and stepped highlights on the hands. Reserve dry brush textures for the city and simplify the figures into planes of one color.
* [The Art and Making of Arcane, sample spreads](https://insighteditions.com/products/the-art-and-making-of-arcane) — color keys and energetic marks over painted forms. Combine solid models with graphic cuts of light, fragmented reflections and broken silhouettes.

## Arena layout and encounter timing

* **Orientation after a fast turn.** The art director's diagrams in [MCD Devlog 13](https://steamcommunity.com/games/690040/announcements/detail/1647632012678576682) show how changing wall heights and silhouettes distinguishes four sides of a room. Try a high corporate sign opposite a low bank of windows. Check whether a player can point back to the entry after a spin.
* **Two floors in one view.** The [Mirror Update](https://steamcommunity.com/games/690040/announcements/detail/1586823910672127555) and [Whoof Update](https://steamcommunity.com/games/690040/announcements/detail/3074151724715665711) show stairs, elevated walkways and open interiors. For Last Shot, frame an upper gallery from the ground floor and keep the lower route visible from its landing. Let players spot an opponent on the stairs before it reaches the top.
* **A predictable opening, then variation.** [MCD Devlog 16](https://steamcommunity.com/games/690040/announcements/detail/1694940102908299040) explains the team's scripted introductions and variable arenas. [Xbox Wire's hands-on SUPERHOT preview](https://news.xbox.com/en-us/2016/03/25/a-closer-look-at-superhot/) describes the escalating pressure. Stage one clear disarm and catch first. Then stagger arrivals from different heights, testing that each warning stays visible when movement speeds up time.

## Field of view and motion

I estimated the field of view using eight 16:9 promotional screenshots from the [SUPERHOT Steam gallery](https://store.steampowered.com/app/322500/SUPERHOT/). I detected long architectural lines, grouped them by their fit to three perpendicular vanishing directions and solved for camera orientation and vertical field of view. This assumes square pixels and a centered lens. The vertical estimates ranged from 59.15° to 60.21°, with a median of 59.92°. Those measurements do not establish the original game's internal settings.

Last Shot uses 60° vertical for both passes. The horizontal angle is 91.49° at 16:9 and changes with the window aspect ratio. In the trailer's resting frame the leading end of the pistol appears near 59.5% of the width and 72% of the height, measured from the upper left. The Last Shot pose at five meters puts the center of the front face at 59.7% and 69.7%. It rises and shifts right on release, then settles with a small overshoot.

The [framing tests](../test/framing.test.js) project the foreground and simulation onto the same viewport. They cover a camera turn between input and display, five steps of center-tracer travel, four aspect ratios, opponent releases above and below the player, close cover, and the wrist during an item exchange. The 0.01 pixel tolerance applies to the projected centerline before lens effects. The outer pellets of a spread follow their own paths. When a dash or abrupt turn moves the camera past an old release point, the foreground blends back to the current pose. This keeps both wrists in the frame without moving the world event.

## First-person performance study

* [3d-fps, hand contact study](https://github.com/cktang88/3d-fps/blob/ad05d6e3513b5a8def704a288629d8474de1e676/docs/screenshots/hand-contact.webp) and [carry animation](https://github.com/cktang88/3d-fps/blob/ad05d6e3513b5a8def704a288629d8474de1e676/src/game/weapons/CarryPose.js). The reference separates finger curl from wrist orientation. Last Shot gives each finger its own three joints, fans them on release, and keeps the supporting wrist relative to the moving prop. The short ivory cuffs separate the gloves from the jacket in silhouette.
* [3d-fps carry view](https://github.com/cktang88/3d-fps/blob/ad05d6e3513b5a8def704a288629d8474de1e676/docs/screenshots/carry.webp) and [Valorant side views and finishes](https://valorant-api.com/v1/weapons). The first-person study focused on the negative space between the sleeve and the carried object. Side profiles helped evaluate where a break in the outline would remain visible across a room. The four original models in [collection.js](../src/collection.js) use curved sections, highlights along the bevels, warm wood grain and smoked glass. Each has a separate pose for the support wrist, thumb, fingers and cuff. The same surfaces appear in the [six opening views](locations.webp) and [environment placements](pickups.webp).
* [Valorant, Tailwind and Cloudburst](https://playvalorant.com/en-us/agents/jett/). In the 60 fps dash clip, the hands overlap near frame 162, separate by 171 and clear the view around 180. The 30 fps throw clip has an open hand near frame 21, a separate object by 25 and a trailing wrist through 30. We used a shorter gap before recovery to keep catches responsive.
* [Marathon, Launch Gameplay Trailer](https://store.steampowered.com/app/3065800/Marathon/). Stepping through 93–94 seconds shows the free hand closing the distance while the other arm and prop stay high. At 105–106 seconds a camera turn changes the background faster than the hands move on screen. Last Shot uses damped motion on the arms and keeps camera input immediate.
* [John Wick: Chapter 4, Apple TV trailer](https://tv.apple.com/us/movie/john-wick-chapter-4/umc.cmc.5qacjvwsjrto1bqr8bweu81r4). At 41.0–42.6 seconds, a bright background and steady verticals keep two full figures legible. The closer angle follows after the movement is clear. We reduced vertical camera bounce, eased the end of each step and put the largest movement in the hands. The Rooftop clip keeps the whole exchange in one continuous take.

All timing observations describe the selected footage. The three moving surfaces, brass animation and sound cues are original stylized effects. The prop motion runs on player time and the airborne brass runs on world time.

## Character proportions

The [Penn State ANSUR II data](https://www.openlab.psu.edu/ansur2/) provide reference measurements for the figures and gloves. For example, a subset of 793 men between 1.78 and 1.82 m tall has a median head breadth of 154 mm, outside shoulder breadth of 516 mm and foot length of 277 mm. The full adult male sample provides a hand reference of about 193 × 88 mm, before glove thickness. These are reference points for the artwork. The cast varies by role and the animations exaggerate anticipation and follow-through for readability.

See [scale checks](scale.md) for the city and [texture credits](textures.md) for material sources.

## City locations and sightlines

The layout study used the chapters on [flow](https://book.leveldesignbook.com/process/layout/flow), [cover](https://book.leveldesignbook.com/process/combat/cover) and [encounters](https://book.leveldesignbook.com/process/combat/encounter) in *The Level Design Book*. The opening should give the player time to read the room, a route out of the first exchange, and a reason to leave the entrance. A low bench preserves a view. A tall, solid corner lets the player break contact even after all the glass is gone. Where possible, the far end of a side passage rejoins the main floor.

The maps use original geometry and graphics. Photos of real places guided the materials and the purpose of each space.

- **Rooftop** uses layered planting, steel edging and irrigation gear from [Brooklyn Grange](https://commons.wikimedia.org/wiki/File:Brooklyn_Grange_Rooftop_at_Brooklyn_Navy_Yard_2.jpg) and [High Line Park](https://commons.wikimedia.org/wiki/File:High_Line_Park,_Section_1a.jpg). A timber screen turns around the condenser. The garden and service walk lead back to opposite sides of the deck.
- **High Line** takes its canopy, cross-bracing and hanging signs from [Queensboro Plaza](https://commons.wikimedia.org/wiki/File:Queensboro_Plaza_Upper_Level_Platform,_December_2024.jpg). The bank of ticket machines splits the entrance. Passengers have benches, a map and a shuttered newsstand on the island platform.
- **The Works** uses [formwork](https://en.wikipedia.org/wiki/Formwork) and [bundles of reinforcing bar](https://commons.wikimedia.org/wiki/File:A_bunch_of_rebar.jpg) as references. Offset pours make a turn through the core. A glazed opening gives a second way through the service bay.
- **Headquarters** borrows the rhythm of timber slats and planted galleries from [Bloomberg London](https://en.wikipedia.org/wiki/Bloomberg_London). Private offices, a studio corridor and screens along the bridge offer different ways to cross the atrium.
- **Northbank** combines the bright grid ceiling of the [Manufacturers Trust Company Building](https://en.wikipedia.org/wiki/Manufacturers_Trust_Company_Building) with customer seating and greenery inspired by the [Union Square bank café](https://www.capitalone.com/local/union-square/). Teller partitions form side passages leading back to the central stair.
- **Canal Street** uses [platform tile and columns](https://commons.wikimedia.org/wiki/File:IRT_Lexington_Canal_Street_Northbound_Platform.jpg), [bilingual wayfinding](https://commons.wikimedia.org/wiki/File:Canal_St_Chinese_vc.jpg) and [ceramic motifs](https://commons.wikimedia.org/wiki/File:Canal_Street_wall.jpg). A newsstand, ticket office with a breakable window, and maintenance passages divide the concourse. Screens shelter sections of the elevated route.

### Glass and circulation

The roof nursery takes its framed panes and planting beds from [Sky Garden](https://commons.wikimedia.org/wiki/File:The_Sky_Garden.jpg) and [a greenhouse for seedlings](https://commons.wikimedia.org/wiki/File:TomateJungpflanzenAnzuchtNiederlande.jpg). The [glazed shelter study](https://commons.wikimedia.org/wiki/File:Yorkshire_bus_stop.jpg) informed how the High Line ticket enclosure meets its beams. The Works leaves the structure open around the unfinished entrance, following [construction photographs from Wuhan](https://commons.wikimedia.org/wiki/File:Partially_completed_buildings_in_Wuhan.jpg).

Indoors, the office partitions flank a doorway. Teller windows rise from counters, leaving the bank stairs open. The station keeps its ticket window and glazing along upper edges. In each location the pane can break while the frame stays in place.

### Checking the layouts

Run `node tools/layout.mjs` to regenerate the [floorplans](sightlines.svg). The script checks a navigation route from the start to every authored spawn. It also flood-fills the walkable samples on each deck to find sealed pockets. Stairs are drawn separately. The review included the entrance, a side view and three additional first-person camera positions per location. Compare the [entrances](locations.webp) with the [alternate views](routes.webp).

The percentages below measure ground floor area visible from the starting point, sampled on a 25 cm grid at 1.45 m sight height. Both measurements exclude breakables. The first column uses the layout at `fa2c8ba`. The last column measures the area visible to all three original opening positions in the revised layout. This includes melee characters. Actual visibility changes as everyone moves.

| Location | From player before | From player now | From all three now |
| --- | ---: | ---: | ---: |
| Rooftop | 89% | 53% | 39% |
| High Line | 81% | 44% | 23% |
| The Works | 80% | 54% | 6% |
| Headquarters | 76% | 48% | 16% |
| Northbank | 86% | 61% | 39% |
| Canal Street | 69% | 47% | 19% |

## Character locomotion

The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
See the [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) and [usage terms](http://mocap.cs.cmu.edu/faqs.php).

The reference set consists of six 120 Hz Acclaim trials. The viewer links on CMU's site also list the skeleton and per-frame joint rotations.

| Performer | Walk | Jog or run |
| --- | --- | --- |
| [02](http://mocap.cs.cmu.edu/search.php?subjectnumber=02) | [02_01](http://mocap.cs.cmu.edu/subjects/02/02_01.amc) | [02_03](http://mocap.cs.cmu.edu/subjects/02/02_03.amc) |
| [07](http://mocap.cs.cmu.edu/search.php?subjectnumber=07) | [07_01](http://mocap.cs.cmu.edu/subjects/07/07_01.amc), [07_03](http://mocap.cs.cmu.edu/subjects/07/07_03.amc) | |
| [09](http://mocap.cs.cmu.edu/search.php?subjectnumber=09) | | [09_01](http://mocap.cs.cmu.edu/subjects/09/09_01.amc), [09_03](http://mocap.cs.cmu.edu/subjects/09/09_03.amc) |

The analysis converted each skeleton and its joint rotations to world coordinates, aligned the direction of travel and removed forward movement. The walk samples span frames 142–275, 62–193 and 62–211 respectively, counting from zero. The faster samples span 48–140, 34–123 and 25–116. The last two begin with the other leg forward, so their cycles were shifted by half a stride. The left and mirrored right sides were averaged to reduce individual asymmetry.

[Stride](../src/stride.js) interpolates 16 samples per cycle. The recordings supply the rise and fall of the hips, opposing pelvis and shoulder turns, and the timing of elbow, wrist and ankle motion. [Gait](../src/gait.js) sets the length and duration of each step from actual game movement. Planted feet remain fixed in world space, including on stairs. A moving hand follows a blend of the captured swing and a pose authored for its carried object. Turns, sidesteps, grips, reactions and pickups use the game rig.

### Stumble and landing

![Side views of the three motion studies sampled at 120 Hz](fall-study.png)

The [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu/) provided the motion studies. The frames above are indexed from zero. [104_13](http://mocap.cs.cmu.edu/subjects/104/104_13.amc) shows a stumble in which the torso tips forward while the pelvis stays nearly level for the first 0.4 seconds. In [90_18](http://mocap.cs.cmu.edu/subjects/90/90_18.amc), the pelvis descends most rapidly between 0.3 and 0.5 seconds. The shoulders continue turning after contact. In [90_16](http://mocap.cs.cmu.edu/subjects/90/90_16.amc), one hand reaches the floor before the other.

[The game animation](../src/fall.js) uses those timings to drive the hips and upper body. The rig solves for the elbows and knees from separate hand and foot targets. The final contact point changes which foot steps out and how early the knees fold. The direction of travel and nearby walls determine which way the character turns and lands. The sequence runs at 79% of the studied speed, independently of the play clock.

The [opponent knockdown](../src/knockdown.js) uses the hip and shoulder sequence from 90_18 for a backward fall and the staggered hand contacts from 90_16 for a forward fall. The [landing check](../src/landing.js) turns the fall along a wall or shortens the pose in tight spaces. The hand-assisted rise starts as soon as the body settles. The rise blends into a planted stance before locomotion resumes.

### Arm support and getting up

We reconstructed the CMU joint positions from the [subject 90](http://mocap.cs.cmu.edu/subjects/90/90.asf) and [subject 140](http://mocap.cs.cmu.edu/subjects/140/140.asf) skeletons. Frame numbers start at zero and advance at 120 Hz. Elbow angles below are the inside angle from shoulder to elbow to wrist, with 180° fully extended. Trunk inclination measures the line from pelvis to shoulder midpoint against vertical. Shoulder tilt measures the line across the shoulders against horizontal. Wrist height minima help estimate contact timing. The recordings contain no contact force measurements.

| Motion study | Observation for animation review |
| --- | --- |
| [Forward landing, 90_16](http://mocap.cs.cmu.edu/subjects/90/90_16.amc) | The right wrist reaches its first low point at frame 438, the left at 445, about 58 ms later. As the chest drops, the right elbow folds from 124° to 54° and the left from 102° to 60° between frames 436 and 452. |
| [Backward landing, 90_18](http://mocap.cs.cmu.edu/subjects/90/90_18.amc) | The pelvis bottoms out at frame 131. The trunk continues tipping from 57° there to 84° by frame 158. Both elbows stay low as the wrists rebound above them. |
| [Side landing after a twist, 90_13](http://mocap.cs.cmu.edu/subjects/90/90_13.amc) | From frames 606 to 666 the left shoulder stays lower and the shoulder tilt increases from 52° to 79°. The lower elbow remains bent at 70–74° at these two samples. |
| [Oblique slip, 90_17](http://mocap.cs.cmu.edu/subjects/90/90_17.amc) | The right wrist dips first at frame 406 and the left follows at 422. The shoulders roll from right side lower by 43° at frame 390 to left side lower by 18° at 430. |
| [Face-down rise, 140_01](http://mocap.cs.cmu.edu/subjects/140/140_01.amc) | From frames 168 to 296 the left elbow opens from 57° to 120° and the right from 64° to 111° while both wrists stay low. By frame 360 one knee is 27 cm higher than the other. |
| [Side rise, 140_03](http://mocap.cs.cmu.edu/subjects/140/140_03.amc) | The shoulders roll from 83° of tilt at frame 60 to 23° at 240 before the torso comes upright. At frame 540 the left wrist is 29 cm above the right. |
| [Face-up rise, 140_08](http://mocap.cs.cmu.edu/subjects/140/140_08.amc) | From frames 335 to 425 the pelvis lifts 11 cm as the left and right elbows open from 104° and 91° to 151° and 153°. At frame 470 the left wrist has lifted 32 cm above the supporting right wrist. |

These are samples from individual performances. The game adapts the sequence to its own timing and available floor space. For the twisting and airborne takes, only the landing and recovery phases inform the pose.

### Backward balance recovery

Item 5 of the [Mini-BESTest](https://www.bestest.us/files/7413/6380/7277/MiniBEST_revised_final_3_8_13.pdf) distinguishes a single corrective step from a recovery that needs several steps. [Research on step placement](https://doi.org/10.1109/86.750556) informed how we anticipate the moving body’s position. [Research on lateral stability](https://doi.org/10.1093/gerona/51a.6.m289) informed the smaller follow-up step.

[The gait controller](../src/gait.js) starts with the actor’s current stance, plants one foot and swings the other to catch the retreat. It checks the new stance before taking a second step. The timings are tuned for the game’s slow motion.

### Prop silhouette review

[Before and after](profiles.jpg) shows the original models on the left and the sculpted revisions on the right. Each view fits the silhouette to the same width. We measured the width and height of the silhouette in a side projection, using the [game art gallery](https://valorant-api.com/v1/weapons) for visual comparison. These ratios describe screen space. Hand contacts and animation pivots stay consistent across first-person and world views.

| In-game prop | Earlier width ÷ height | Revised width ÷ height |
| --- | ---: | ---: |
| Pistol | 1.40 | 1.63 |
| SMG | 1.87 | 2.55 |
| Shotgun | 4.09 | 5.25 |
| Rifle | 3.50 | 4.67 |

### Service-arm reference pass

The [current studio profiles](arsenal.webp) replace the sculpted props with stylized versions of real service arms. Each prop keeps its muzzle point, grip origin and support-hand contact, so the shot origin, hands and animation pivots are unchanged. The [muzzle views](arsenal-muzzles.webp) show the open bores, and the [three-quarter views](arsenal-quarter.webp), [first-person views](arsenal-hands.webp) and [title pistol](arsenal-title.webp) compare the earlier models with these. Every barrel is a hollow tube with an inked lining, so shots and the title screen's flash leave through a visible bore.

| In-game prop | Reference | What carries over |
| --- | --- | --- |
| Pistol | [Glock 17 Gen5](https://eu.glock.com/en/products/pistols/g17-gen5): 202 mm long, 114 mm barrel | Flat-topped slide with a chamfered nose, front and rear serrations, ejection port over the chamber, squared polymer trigger guard, accessory rail and a short tang over the web of the hand |
| SMG | [HK MP5A3](https://en.wikipedia.org/wiki/Heckler_%26_Koch_MP5): 700 mm with the stock out, 225 mm barrel | Magazine well ahead of the trigger guard, a 30-round magazine that curves toward the muzzle, cocking tube over the barrel, hooded front ring, drum rear sight and two struts on the bore line ending in a hooked butt plate |
| Shotgun | [Remington 870](https://www.nordicmarksman.com/Remington-870-Police-18-Ghost-Ring-Parkerized.html): 18 in barrel, 14 in length of pull | Receiver with ejection and loading ports, magazine tube that stops short of the muzzle, a pump riding on action bars, a cross-bolt safety, and a stock whose comb continues the receiver line before it drops to a square pad |
| Rifle | [Accuracy International AWM](https://en.wikipedia.org/wiki/Accuracy_International_AWM): 686 mm barrel | Closed thumbhole stock that loops from the grip back to the butt, raised cheekpiece, spacers behind the pad, straight box magazine ahead of the trigger, flat-bottomed forend clear of a fluted barrel, two-port muzzle brake and a scope centered over the action |

The props stay shorter than their references where the game's muzzle and hand points require it. The rifle's length of pull is about 360 mm, inside the AWM's adjustable range. Loose props size their physics boxes from these meshes. The [comparison tool](../tools/arsenal.mjs) renders flat-shaded side, quarter, rear and muzzle plates with `node tools/arsenal.mjs --grid`.

### First-person heft

At life size, the long guns read as thin rods seen from behind. The first-person reference for weight was the viewmodels in [DOOM (2016)](https://store.steampowered.com/app/379720/DOOM/). The gun fills the lower right, the bulk of the receiver stays in view, and every shot kicks hard. The designs here remain the service arms above.

- **Presence:** `presence` in [shot.js](../src/shot.js) draws the SMG, shotgun and rifle, with both gloves, at 1.2×, 1.3× and 1.16×. They are scaled about the muzzle, so the launch point, the bore axis and the simulation match the life-size pose. The [framing tests](../test/framing.test.js) still hold. The pistol stays life-size to keep the trailer framing described above.
- **Steel:** gun metal uses a `steel` paint. It prints as a hatched grey wash that falls to solid ink at the silhouette, so a flank in shade still separates from a black ground shadow. `frame()` in [collection.js](../src/collection.js) leans each section's shading toward its edges, so flat slides and receivers keep a sheen instead of printing solid black.
- **Bulk:**
  - The shotgun takes a police fit: a thicker barrel under a vented heat shield, a six-shell carrier on the left of the receiver, a fuller pump and a ghost-ring sight.
  - The rifle and SMG thicken their barrels, actions, magazines and stocks. They stay inside their earlier drop boxes, because loose-prop physics sizes itself from the mesh.
- **Cant:** `cant` in [shot.js](../src/shot.js) turns the drawn shotgun about its own bore, so the flank of the receiver, its shell carrier and the trigger glove face the player. The muzzle and the line of fire don't move.
- **Light in shade:** the [foreground light](../src/exposure.js) still follows the room for the gloves. A held prop never drops below 58% of full sun, so steel stays grey under a station roof or indoors.
- **Kick:** the shotgun rises harder, adds a stronger camera punch and racks its pump after the kick peaks. The rifle's camera punch is stronger too.
- **Sleeves:** the leather highlights mix two fold waves of unrelated frequency, so the larger forearms show irregular creases rather than a row of evenly spaced beads.

The [first-person sheet](arsenal-hands.webp) compares the models before this pass, after the first reference pass, and now. The [shotgun frames](arsenal-shot.webp) show the kick and pump rack.

## Foreground hand studies

The [submitted animation preview](https://sketchfab.com/3d-models/fps-pistol-animations-0d7a343dcb6f401197a73c91aee93f6d) was the wrist overlap reference for the opening pose. Keep the two sleeves visually connected across the lower right. The game uses its own lens and original glove meshes. The [WebXR hand skeleton](https://www.w3.org/TR/webxr-hand-input-1/#skeleton) distinguishes the thumb metacarpal, proximal and distal joints. All three blend during an item change.

| Poses reviewed | Visual references | What to inspect |
|---|---|---|
| Pulse and empty hands | Submitted preview, [posed hand scans](https://sketchfab.com/models/7942199419f5400a8de0a6d9496dc0c6) | Wrist overlap, distinct thumbs and uninterrupted seams |
| Stream, Scatter and Lance | [Glove folds](https://sketchfab.com/models/4d82af35ba424fff9c1d3bcdbaaba8f0), [paired gloves](https://sketchfab.com/models/5a6a434b8ec943ffacc581358781eecb) | Separate near and far hand silhouettes as the body turns |
| Maul, Saber and Bottle | [Pencil hand studies](https://sketchfab.com/models/f8ac468d9f1047f88e3506f0cdd1aab0), [gesture studies](https://sketchfab.com/models/46a2647b5ac84b389c5a0a9b86c688af) | Finger overlap and foreshortening when the arm moves across the frame |
| Disc, book, brick, handset, stapler, can and mug | [Hands holding a book](https://sketchfab.com/models/c714117a4543421983ff0c765886a025), [stylized hands and phone](https://sketchfab.com/models/21204a629c2b463fa349bd2eb4808c41), posed scans above | Distinct pad curl across broad, narrow and curved objects, staggered release |

Inspect both sides of the rig with flat contrasting colors for the thumbs before checking ink coverage through the game camera. A black silhouette can hide intersecting fingers.

## Weather, wear and light

- [Damp in buildings](https://en.wikipedia.org/wiki/Damp_(structural)) shows irregular marks on the lower parts of walls and salt deposits as moisture dries. Concentrate broken stains near floor level. Stretch the finer marks vertically where water runs down a face. The [surface pass](../src/atmosphere.js) projects those patterns in world coordinates so a mark stays with the wall when the camera turns.
- [Transmittance in Physically Based Rendering](https://pbr-book.org/4ed/Volume_Scattering/Transmittance) describes how light falls off exponentially along a path through a medium. The game estimates local density from two moving layers of noise. Distant architecture loses contrast more quickly during a shower. The protected red ink and the clear foreground are deliberate departures from physical extinction.
- [GPU Gems 3 on light scattering](https://developer.nvidia.com/gpugems/gpugems3/part-ii-light-and-shadows/chapter-13-volumetric-light-scattering-post-process) discusses occlusion and shafts. The [interior lights](../src/shafts.js) use a different implementation that works when the light source is offscreen. The camera ray crosses a bounded volume beneath a real fixture or opening and stops at the first opaque surface. The [bloom study](https://learnopengl.com/Advanced-Lighting/Bloom) informed the separation of bright highlights before the print pass.
- [Rainfall speeds](https://en.wikipedia.org/wiki/Rain) and [capillary waves](https://en.wikipedia.org/wiki/Capillary_wave) informed the range of speeds and ripple sizes. Larger drops fall faster, with wind carrying smaller ones farther sideways. The stroke width and exposure are exaggerated to survive the halftone. Covers and intact panes intercept the drops.
- The follow-through study above also applies to [cloth](../src/drape.js). Adjacent characters feel the same gust at slightly different times. The collar holds the first tie section in place while successive sections rotate. The heavier coat lining trails a turn or a sudden stop.

## Figure shadows

[![Enemy shadows before and after on Rooftop and at Headquarters](enemy-shadows.webp)](enemy-shadows.webp)

A figure's shadow comes from its own meshes. Each frame, [the contact pass](../src/contact.js) draws the posed costume and the held items from the sun into a small coverage map. A quad on the deck beneath the figure then prints that map. Lance Williams describes the method in [Casting curved shadows on curved surfaces](https://doi.org/10.1145/965139.807402) (1978). The map stores coverage instead of depth because the deck is the only surface that receives it. The quad averages nine samples in a disc, following Reeves, Salesin and Cook, [Rendering antialiased shadows with depth maps](https://doi.org/10.1145/37402.37435) (1987). The disc widens with distance from the boots. The feet stay sharp, while the head and a raised rifle soften like the painted box shadows.

- The sun's view fits the joints' share of the costume and the held items. It snaps to a 12.5 cm grid so a standing figure keeps the same texels.
- The sun draws a welded copy of the costume with about 37 percent of its triangles. The copy shares the body's skinning, cloth and dissolve.
- Each location takes its direction and ink from the box shadows painted into its floor. [The second sheet](enemy-shadows-locations.webp) shows High Line, Canal Street, the Twins and the Headquarters stairs.
- Maps are 112, 160 and 256 pixels square at low, medium and high quality. Low quality redraws each figure on alternate frames and moves the last map with the body in between. Figures outside the camera's view are not drawn.
- The print fades to 15 percent when its far end leaves the figure's deck, so it never hangs past a mezzanine lip. On stairs the whole print fades.

## Flight and hand animation

- The flying disc photographs [above the water](https://commons.wikimedia.org/wiki/File:Person_throwing_flying_disc.jpg) and [overhead](https://commons.wikimedia.org/wiki/File:Frisbee_Catch-_Fcb981.jpg) show a narrow edge in flight. In [the game animation](../src/flight.js), the disc keeps its bank through a reversal. Its return is a fictional game mechanic.
- The gameplay galleries for [THE FINALS](https://store.steampowered.com/app/2073850/THE_FINALS/) and [Marathon](https://store.steampowered.com/app/3065800/Marathon/) informed the silhouette of the second glove, the sleeve taper and the space around the wrist. The original procedural hand rig is checked from several angles, including during turns.

## Gold editions

The [Valve finish gallery](https://www.counter-strike.net/workshop/workshopfinishes) shows how the same material reads differently across surface angles. The Prime, Sovereign and Champions images in the [Valorant skin catalogue](https://valorant-api.com/v1/weapons/skins) use broad dark areas to separate bright trim. I used those images to study contrast and highlight size at play distance.

Last Shot uses original raised diamond emblems, ink-black inlays and a procedural engraved pattern. A height field drives shallow parallax and supplies normals. Short rays baked between decorative layers darken seams and gaps. The shader approximates bright sky and dark surroundings analytically so the highlights follow the view in both the world and the separately drawn foreground. This effect does not capture a reflection of individual objects.

## City views from the playable spaces

[![Rooftop fire stairs, a factory at High Line, the view from Night Mail and the street at Northbank](city-views.webp)](city-views.webp)

The district changes as the player travels. The real locations below informed scale, construction and lighting. The buildings and painted window sheets are original.

| Location | Photo study | What to look for |
| --- | --- | --- |
| Rooftop | [Flatiron district from above](https://commons.wikimedia.org/wiki/File:Flatiron_District.jpg) and [Lower East Side tenements](https://commons.wikimedia.org/wiki/File:LowerEastSideTenements.JPG) | Roof setbacks, deep shadow on side elevations, closely spaced stone lintels, iron landings, planted edges |
| High Line | [Chelsea Market](https://commons.wikimedia.org/wiki/File:Chelsea_Market_IMG_9040.JPG) and [High Line north of 19th Street](https://commons.wikimedia.org/wiki/File:High_Line_looking_north_past_19th_Street_Manhattan.jpeg) | Squat lofts overlooking the viaduct, a loading canopy and the sawtooth roof opposite the station |
| The Works | [Long Island City from the elevated line](https://commons.wikimedia.org/wiki/File:40th_Street_Lowery_Street_Station_024.jpg) | Low service roofs in front of modern glass towers, contrasting mullions and shadow lines |
| Headquarters | [Seagram Building](https://en.wikipedia.org/wiki/Seagram_Building) | Vertical piers and tinted office glazing, neighboring mechanical terraces visible from above |
| Northbank | [Haughwout Building](https://commons.wikimedia.org/wiki/File:E._V._Haughwout_Building,_1_(cropped).JPG) and [Fifth Avenue](https://en.wikipedia.org/wiki/Fifth_Avenue) | Arched window surrounds, ground-floor shops, street trees and passing cabs |
| Canal Street | [Canal Street entrance](https://commons.wikimedia.org/wiki/File:Canal_St_entrance_JZ.jpg) and [Orchard Street](https://commons.wikimedia.org/wiki/File:Orchard_St_looking_south_at_Rivington_St.jpg) | Daylight between tenements at the head of the tiled stair, framed by paired globe lamps |
| Night Mail | [Sunnyside Yard, Brewster Building and Silvercup Studios](sleeper.md#outside-the-windows) | Utility lines sweep past first, then brick piers, warehouse signs and the distant city |
| Steam House | [Bathhouse study](baths.md) and [Fujiyoshida](https://commons.wikimedia.org/wiki/File:Fujiyoshida_-_Fujiyoshida6772.jpg) | High clerestories look onto a narrow service court. Mount Fuji stays on the painted wall. |
| Backstage | [Theatre study](theatre.md) and [Brooklyn Navy Yard dry dock](https://commons.wikimedia.org/wiki/File:Bnydrydockjeh.JPG) | A lighting booth above the backstage rooms and a harbor scene painted on the stage drop |
| Rehearsal | [SoHo cast-iron façades](https://commons.wikimedia.org/wiki/File:Cast_Iron_Grand_Crosby_jeh_crop.jpg) | A short service alley with the opposite loft and its escape stairs at the height of the studio windows |

For matched views run `node tools/tour.mjs --width 960 --only 0-11,1-11,6-3,4-0`. Use `6-3,6-4,6-5` for a fixed camera in the moving sleeper, or omit `--only` for the complete tour.
