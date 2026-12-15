---
name: last-shot-animation-review
description: Review or refine Last Shot first-person animation, sentinel posing, hit effects and visual staging. Use for motion, contact and readability issues. Use gameplay QA for rule changes.
---

# Last Shot animation and art review

Start at the repository root with `docs/references.md`. Choose a single action and the information a player needs at its peak. For a catch, the loose item should be recognizable before the hand closes.

## Follow the action

1. Find the event in `src/game.js` and trace its handling through `src/view.js`. Record the arena, camera, equipped item and motion state. Reproduce the action in the running game with `npm run dev`.
2. Inspect `createHands()` in `src/relics.js` for the foreground. Check the sequence of `equip`, `play` and `update`. Equipping clears action timers. Advance these poses by elapsed seconds and check them against the world at both normal and reduced speed.
3. For a sentinel, inspect `createSentinel()` in `src/sentinels.js`. Follow the hand socket relative to the torso through the windup, contact and recovery. Check foot plants against the deck during a strafe. Look for a wrist flip, a sliding sole or a detached prop when a pose is interrupted.
4. Match impacts in `src/fx.js` and sound cues in `src/audio.js` to the same event. Keep a clear line from the player to the next threat as debris spreads.

## Inspect neighboring frames

Capture the lead-in, the frame before contact, contact, the following frame and recovery. Use both a first-person view and an oblique angle when diagnosing overlap. Track one landmark across the sequence, such as the prop grip moving from a sentinel's palm into the air. Locate the first incorrect frame and correct the responsible pose, transform or event.

Repeat with a second background and a narrower viewport. Check the silhouette at thumbnail size, then inspect the full frame for clipping, broken contours and highlights that obscure the reticle. Compare the revised shot at the original camera and timing. Replay at full speed to judge weight and rhythm.

Report the action, frame times, evidence and highest-impact issue first. For implementation work, include the changed files and the comparison result. Label any angle or motion state you could not verify.

## Framing and handoffs

Run `node --test test/framing.test.js` when the hands, camera or release poses change. The front pass and the world use the same 60° vertical lens. Trace the center path from `src/shot.js` to the first visible frame before measuring recoil. A later frame can legitimately show the wrist moving away from the original path. Inspect close cover and a portrait viewport separately. Check the restored grip when a catch interrupts another action. Compare the original pickup's screen location to its first frame in the hand.

For character proportions and architectural sightlines, consult [the scale notes](../../../docs/scale.md) and the camera study in [the reference notes](../../../docs/references.md).
