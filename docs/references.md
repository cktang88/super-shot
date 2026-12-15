# Visual and motion studies

These are viewing references. All characters, scenes, models, interface art, animation curves and audio in Last Shot are original to this project.

## Reading fast action

I sampled frames from six official trailers and the short embedded loops on the three Steam pages. Several of the short loops are title cards. The useful sequences were the ones that showed two actions together.

* [SUPERHOT](https://store.steampowered.com/app/322500/SUPERHOT/) — the launch trailer cuts from a close strike to an object rotating in open space. Keep the disarmed object aloft long enough to see its silhouette, then give the player a generous catch window. In the other trailer, broken pieces continue a motion after impact. Use the simulation clock for debris.
* [MIND CONTROL DELETE](https://store.steampowered.com/app/690040/SUPERHOT_MIND_CONTROL_DELETE/) — release and reveal trailers. Long streaks make converging trajectories readable at a glance, including against distant figures. Separate friendly and hostile trails by hue and add bright cores. Keep the center of the screen clear between bursts.
* [SUPERHOT VR](https://store.steampowered.com/app/617830/SUPERHOT_VR/) — Accolades and Boxing Day Update. A momentary open palm sells a catch. A strong silhouette at full extension makes a strike readable before the arm recoils.

## Standing still

In [a 2018 Steam reply](https://steamcommunity.com/app/322500/discussions/1/1727575977560396290/#c1736589519987260829), Sandra from the SUPERHOT Team attributes the slow passage of time at rest to small involuntary body movements. The [No Restart challenge description](https://www.trueachievements.com/game/SUPERHOT/walkthrough/4) separately lists a complete time stop as a special rule.

Last Shot uses its own idle rate of 10% from the opening frame. A two-second wait advances the simulation by 200 milliseconds. The [replay test](../test/replay.test.js) checks that the opening projectile and runner move at 30, 60 and 120 Hz and arrive at the same positions on replay. Pause halts the simulation.

## Throwing and catching

The phase diagram in [Seroyer et al., *The Kinetic Chain in Overhand Pitching*](https://pmc.ncbi.nlm.nih.gov/articles/PMC3445080/) separates acceleration, release and deceleration. Animation Mentor’s notes on [anticipation](https://www.animationmentor.com/blog/anticipation-the-12-basic-principles-of-animation/) and [overlapping action](https://www.animationmentor.com/blog/follow-through-and-overlapping-action-the-12-basic-principles-of-animation/) helped translate that sequence to a first-person view. The free hand comes up as the throwing arm draws back. The elbow leads the forward motion, the wrist turns late, and the open hand travels across the screen after release.

The [timings](../src/motion.js) are tuned for play. A can leaves the hand after 106 ms, a mug after 128 ms and a brick after 164 ms. The windup runs on the player clock. At release, the renderer samples the last grip pose and the object starts turning and falling on the world clock. The [action tests](../test/actions.test.js) check release and impact separately and replay the Rooftop catch and kick.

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

Last Shot uses 60° vertical for both passes. The horizontal angle is 91.49° at 16:9 and changes with the window aspect ratio. In the trailer's resting frame the leading end of the pistol appears near 59.5% of the width and 72% of the height, measured from the upper left. The Last Shot pose at five meters puts the center of the front face at 59.4% and 73.6%. It rises and shifts right on release, then settles with a small overshoot.

The [framing tests](../test/framing.test.js) project the foreground and simulation onto the same viewport. They cover a camera turn between input and display, five steps of center-tracer travel, four aspect ratios, opponent releases above and below the player, close cover, and the wrist during an item exchange. The 0.01 pixel tolerance applies to the projected centerline before lens effects. The outer pellets of a spread follow their own paths.

## Character proportions

The [Penn State ANSUR II data](https://www.openlab.psu.edu/ansur2/) provide reference measurements for the figures and gloves. For example, a subset of 793 men between 1.78 and 1.82 m tall has a median head breadth of 154 mm, outside shoulder breadth of 516 mm and foot length of 277 mm. The full adult male sample provides a hand reference of about 193 × 88 mm, before glove thickness. These are reference points for the artwork. The cast varies by role and the animations exaggerate anticipation and follow-through for readability.

See [scale checks](scale.md) for the city and [texture credits](textures.md) for material sources.
