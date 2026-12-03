# Reference pack

## In this folder

| File | What it is |
| --- | --- |
| `mockup-driving-pov.png` | The approved 2D mockup of the driving view at 1440×900, traced from press photo T_12831. It's the layout target for golden frame 3, not the look target |
| `cockpit-2d-trace.py` | The source of that trace. Every part is drawn in the photo's own pixels (1344×896) and mapped to the screen with `X = 1.0714·x`, `Y = 26 + 1.0714·y`. Read it for exact positions of vents, buttons and trim lines |

The design canvas, which holds all mockups (driving, parked HUD, car park intro storyboard, phone, visor, cluster), is private to Caspar: https://claude.ai/artifact/KPn6WTVyPzdfCjVJ8JnfoF

## Lexus UK press photos: CT 200h interior (2018–current)

Gallery: https://media.lexus.co.uk/images/lexus-ct-200h-interior-2018-current/

These photos are for **editorial use only**. Don't commit them or ship them. For local alignment work, download them into `docs/refs/local/` and copy T_12831 to `public/_ref/T_12831.jpg` for the dev `G` overlay. Both folders are gitignored.

| Photo | Use |
| --- | --- |
| [T_12831](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12831-scaled.jpg) | **The camera target.** Right-hand-drive driver's-seat view: dash, wheel, cluster, centre stack, console, A-pillar, door mirror, door |
| [T_12832](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12832-scaled.jpg) | Other interior angle |
| [T_12834](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12834-scaled.jpg) | Centre console close-up |
| [T_12835](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12835-scaled.jpg) | Centre console close-up |
| [T_12836](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12836-scaled.jpg) | Screen / dash detail |
| [T_12838](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12838-scaled.jpg) | Interior detail |
| [T_12839](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12839-scaled.jpg) | Interior detail |
| [T_12840](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12840-1-scaled.jpg) | Interior detail |
| [T_12841](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12841-scaled.jpg) | Interior detail |
| [T_12842](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12842-scaled.jpg) | Interior detail |
| [T_12843](https://media.lexus.co.uk/wp-content/uploads/sites/3/2017/11/T_12843-scaled.jpg) | Interior detail |

The photographed car isn't an F Sport: it has cream trim, a different wheel badge and a light headliner. Caspar's car is the F Sport with the Black/Red interior. Keep the photo's geometry and swap in his trim.

## Still wanted

- Caspar's own photos of his car: the centre panel straight on, the cluster at night in each mode, the phone mount.
- Night photos and dashcam stills of the IEC westbound: gantries, lane splits, barriers, the skyline ahead.
- TD drawings for the sign and marking elements used (*Transport Planning & Design Manual*, Vol. 3).
- Font licences: the Transport typeface family and the Chinese face.
