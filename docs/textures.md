# Architectural surface textures

Last Shot uses four [Poly Haven](https://polyhaven.com/license) material scans released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each square repeats at the measured size in the source metadata. One world unit equals one metre.

| Source | Artist | Width | Use |
| --- | --- | --- | --- |
| [Painted Concrete 02](https://polyhaven.com/a/painted_concrete_02) | Rob Tuytel | 4 m | Painted architectural surfaces and equipment |
| [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004) | Charlotte Baglioni, photography, and Dario Barresi, processing | 2 m | Cast surfaces at The Works and Canal Street |
| [Smooth Concrete Floor](https://polyhaven.com/a/smooth_concrete_floor) | Dimitrios Savva | 2 m | Rooftop, High Line, The Works and Canal Street floors |
| [Marble 01](https://polyhaven.com/a/marble_01) | Rob Tuytel | 1.5 m | Headquarters and Northbank floors |

The source files were the 1K JPEG diffuse, roughness and OpenGL normal maps. Each WebP in `src/textures` packs three signals centered on mid-gray. Red carries diffuse luminance, green carries roughness variation and blue carries the normal map's slope toward the upper-left key light. The normal projection uses the tangent-space direction (−0.79, 0.61). Roughness controls the grazing-angle sheen. The painted lighting and cool palette come from the game's own floor artwork and architectural vertex colors.

Vite embeds the packed maps in the game script for offline play. The shader reads one extra texture sample per shaded surface. The sky, glass, signs and characters keep their own materials.
