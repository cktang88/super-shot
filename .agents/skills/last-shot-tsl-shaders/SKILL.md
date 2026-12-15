---
name: last-shot-tsl-shaders
description: Develop, debug and profile Last Shot shaders, procedural effects and lighting passes in Three.js Shading Language. Use for WebGPU or WebGL2 rendering changes. Use the animation review skill for pose timing.
---

# Last Shot shader development

Work from the repository root. Define a visible goal the player can judge, such as distinguishing an incoming bolt against both a dark arch and a sunlit window.

## Locate the effect

- Trace the object from `src/view.js` to its material. Start with `src/bolt.js` for a sprite, `src/fx.js` for bursts or `src/pipeline.js` for a screen effect.
- Use the version in `package-lock.json`. The r187 renderer uses `three/webgpu` and `three/tsl`. One graph serves both backends. Keep shared geometry, materials and uniform nodes alive across frames.
- Drive motion with the appropriate clock. For example, advance `tickBolts(game.time)` with simulation seconds so rotation follows a slowed projectile. Preserve the caller's API and the effect's depth ordering.

## Make the image readable

1. Save a baseline at a fixed camera, viewport, quality and simulation time. Isolate the silhouette, depth or mask by routing it temporarily to the color output.
2. Compare broad value groups with `docs/art/rooftop-red-ink.png`. Keep hostile trails vermilion, outgoing trails ink with ivory edges, and pickups marked with an ivory diamond. Check each against cover, at arm's length and at the far side of the arena. Use `fwidth` to soften narrow strokes and fade unresolved detail.
3. Keep illumination linear through composition. Apply display conversion with opaque alpha before packing log distance into the fourth channel. Compare first and second frames for reflection alignment at the soles after a resize or a backend change. Trace depth, view normals, AO and denoising in dependency order before changing contact shadows. Inspect the unlit foreground hands separately.
4. Remove debug outputs. Replay the same shot in motion, reverse the camera pan and resize. Watch for shimmer, light leaking across cover, halos around silhouettes and changes during pause.

## Verify

Run `npm run build` and use `npm run dev` for browser checks. Confirm the actual backend after `await renderer.init()`. Exercise default selection and `forceWebGL: true` in a temporary test harness. Check low and high quality, browser validation errors and resource disposal on arena changes. Report any unavailable backend.

For performance claims, separate shader compilation from warm frames. Report the backend, resolution, quality, timing source, sample count, median and p95 frame time on the same route before and after.

## Further study

Consult [three-gtvbao](https://github.com/norio/three-gtvbao) for AO requirements. Use [Shader Skills](https://github.com/gokayfem/shader-skills) and [GLSL Studies](https://github.com/gokayfem/glsl-studies) to study how individual effects are evaluated. Design original TSL graphs for this game.
