# Arena scale

One world unit equals one meter. In `src/game.js`, the standing player has a 1.62 m eye height and a 1.82 m collision height. Crouching lowers both by 0.75 m. Measure furniture from its local floor and check it from both viewpoints.

| Arena | Playable footprint | Scale check |
| --- | --- | --- |
| Rooftop | 22 × 26 m | The 1.15 m perimeter rail sits below standing eye level. |
| High Line | 20 × 30 m | The bench cushion sits 0.47 m above the raised platform. The platform adds 0.28 m above the main deck. |
| The Works | 26 × 24 m | The neighboring frame has 3.70 m floor spacing and temporary rails about 1.12 m above each slab. |
| Headquarters | 32 × 34 m | Desk tops sit at 0.77 m. The higher dividers explain the 1.02–1.08 m cover height. |
| Northbank | 28 × 30 m | Terminal screens center at 1.37 m. The 1.03 m slot sits within forward reach. |
| Canal Street | 32 × 38 m | The 0.47 m seat height matches High Line. A 0.57 m seat depth leaves room for the back support. |

## Shared proportions

The three interiors rise 3.60 m in 21 steps. Each riser measures about 171 mm. Treads measure 333 mm at Headquarters and Northbank and 348 mm at Canal Street. The [U.S. Access Board stair guide, §504.2](https://www.access-board.gov/ada/chapter/ch05/) gives a 100–180 mm riser range and a 280 mm minimum tread. Movement in `src/space.js` uses a smooth ramp to keep the camera steady.

The [Access Board furniture guide, §§902–903](https://www.access-board.gov/ada/chapter/ch09/) gives work surfaces of 710–865 mm and bench seats 430–485 mm high and 510–610 mm deep. [§308.2.1](https://www.access-board.gov/ada/chapter/ch03/) gives 1.22 m as the maximum unobstructed forward reach. [OSHA §1910.29(b)](https://www.osha.gov/laws-regs/regulations/standardnumber/1910/1910.29) places the usual top rail at 1.07 m ± 0.08 m. These dimensions guide visual proportions in the game.

For steel drums, [Uline S-10758](https://www.uline.com/Product/Detail/S-10758/Drums/Steel-Drum-with-Lid-55-Gallon-Open-Top-Unlined-Black) measures 0.61 m across the lid and 0.876 m high. The game rounds that silhouette up by about 5% to 0.64 m by 0.92 m.
