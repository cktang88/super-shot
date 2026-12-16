# Architectural surface textures

Last Shot uses six [Poly Haven](https://polyhaven.com/license) material scans released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Each square repeats at the measured size in the source metadata. One world unit equals one metre.

| Source | Artist | Width | Use |
| --- | --- | --- | --- |
| [Painted Concrete 02](https://polyhaven.com/a/painted_concrete_02) | Rob Tuytel | 4 m | Painted architectural surfaces and equipment |
| [Concrete Wall 004](https://polyhaven.com/a/concrete_wall_004) | Charlotte Baglioni, photography, and Dario Barresi, processing | 2 m | Cast surfaces at The Works and Canal Street |
| [Smooth Concrete Floor](https://polyhaven.com/a/smooth_concrete_floor) | Dimitrios Savva | 2 m | Rooftop, High Line, The Works and Canal Street floors |
| [Marble 01](https://polyhaven.com/a/marble_01) | Rob Tuytel | 1.5 m | Headquarters and Northbank floors |
| [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) | Rob Tuytel | 2.5 m | Scratched sheet steel on metal fittings and equipment |
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | Jenelle van Heerden | 1.83 m | Vertical grain on the Rooftop windbreaks |

## Texture channels

The renderer treats the files in [src/textures](../src/textures) as data. A value near 0.5 represents the average for each scan. The lighting shader adds the variation to the material's base finish before the final ink and paper pass.

| File | Red | Green | Blue |
| --- | --- | --- | --- |
| Original concrete and marble WebPs | Diffuse luminance | Roughness variation | Normal slope toward the upper-left light |
| Matching `*_height.webp` | Height | Same | Same |
| `metal.webp`, `oak_veneer_01.webp` | Diffuse luminance | Roughness variation | Height |

The four concrete and marble maps use Poly Haven's 1K JPEG diffuse, roughness and OpenGL normal maps. The normal projection uses tangent-space direction (−0.79, 0.61). All six height channels use the matching 1K displacement PNGs. Steel and oak use 1K JPEG diffuse and roughness maps. The shader derives their surface tilt from mipmapped height gradients.

The painted floor maps retain shadows and markings on both levels of Headquarters and Canal Street. The scan coordinates follow the world XZ plane, keeping the finish continuous across the separate gallery meshes. On walls and fittings a local projection keeps the grain upright. The material audit in [tools/materials.mjs](../tools/materials.mjs) compares all three projected edge lengths of every textured masonry triangle against the model in metres.

## Preparing the relief maps

The file lists and checksums come from Poly Haven's [asset API](https://api.polyhaven.com/files/blue_metal_plate). The source identifiers match the last segment of each link in the table. Select `Displacement → 1k → png`, and for steel and oak also select `Diffuse` and `Rough` at `1k → jpg`.

The relief maps use 512 × 512 samples. ImageMagick converts each source to grayscale and downsamples it with Lanczos filtering. For each resulting channel, subtract its mean, divide by its standard deviation, scale by the factor below and add 0.502. Clamp the result to [0, 1] before 8-bit encoding.

- Concrete and marble height use 0.088.
- Steel luminance, roughness and height use 0.090, 0.095 and 0.086 respectively.
- Oak luminance, roughness and height use 0.130, 0.080 and 0.080 respectively.

The grayscale WebPs use quality 73. Steel and oak each use one RGB WebP at quality 83 with sharp YUV conversion. Separate height files avoid alpha premultiplication during browser decoding. Vite embeds the textures in the standalone game.
