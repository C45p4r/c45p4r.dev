# c45p4r.dev

Caspar's portfolio: an endless cinematic night drive through a cyberpunk Hong Kong, seen from the driver's seat of his own Lexus CT200h. The car drives itself, visitors can take over with WASD or the arrow keys, and each page is reached by changing into its lane under a gantry sign. The page content then shows on a head-up display.

Read these first, in order:
1. This file.
2. `.claude/skills/hk-night-drive/SKILL.md`: how to build the scene (camera, cabin, road, signs, look, verification).
3. `docs/brief.md`: the full design brief, exported from the design doc. Where it disagrees with this file, this file wins (see *Corrections since the brief*).
4. `docs/refs/`: the traced cockpit, the reference photo links and the approved mockup frames.

## Stack and commands

- **Framework:** Astro 7 and Keystatic, with content collections in `src/content` (Markdoc, YAML) and the schema in `keystatic.config.ts`.
- **Hosting:** Cloudflare Workers through `@astrojs/cloudflare`, with the Worker `c45p4r-dev` serving the custom domain c45p4r.dev. Config is in `wrangler.jsonc`.
- **Commands:**
  - `npm run dev` starts local dev, with Keystatic at `/keystatic` using local storage.
  - `npm run build`, then `npx wrangler deploy`, is what CI runs.
- **Deploy:** every push to `main` deploys to production through Workers Builds, and other branches get preview URLs. Keep `main` deployable.
- **Branches:** all work goes on `develop`, in small focused commits pushed as you go. Never commit to or push `main`. Caspar reviews and refines on `develop` and merges to `main` himself.
- **Gotchas:**
  - `compatibility_date` must not be newer than the date Workers Builds supports.
  - Sessions and the Images binding are off on purpose (`session: false`, `imageService: 'passthrough'`).
  - `/learning-hub*` and `/trip-ahead*` are served by other Workers behind Cloudflare Access. Never add routes for them here.
- **Planned 3D stack:** `three` (WebGPURenderer with automatic WebGL 2 fallback, TSL), `@react-three/fiber`, `@react-three/drei`, `nanostores`, `gsap`, `simplex-noise`, plus `leva` and `stats-gl` in dev. Check the current versions before installing.

## Non-negotiables

1. **No human is ever created or shown.** That means no driver body, hands, arms or legs, and no reflection of one. It also means no pedestrians, no people in other vehicles (use tinted glass), and no silhouettes in windows or posters. The point of view has no body. This holds for every asset, texture and generated image.
2. **The car is exact.** It's a Lexus CT200h F Sport, late-2017 facelift, white exterior, Black/Red interior, right-hand drive. Every vent, stalk, physical button, the steering wheel and the whole instrument cluster are present and in their real places. The phone sits on a clip mount on the right vent, right of the wheel.
3. **The camera is the driver's eye, matched to Lexus press photo T_12831.** The specification is in the skill. The cabin has real 3D depth with no flat panel cut-outs, and lines converge as a real lens sees them.
4. **The road is the Island Eastern Corridor, westbound, at night, just after rain.** The Central skyline is ahead, with Victoria Harbour and the Kowloon shore on the right and North Point and Quarry Bay on the left. Traffic keeps left. The road climbs, dips and bends gently.
5. **Hong Kong Transport Department standards only** for signs and markings. Nothing is invented (rules are in the skill).
6. **Navigation:**
   - No traditional header or footer.
   - Navigation is the half-open sun visor, with paper corners in its pouch as links (Work, Notes, CV, About, Contact).
   - Pages are also reached by changing lane under the gantry.
   - Page content shows on the HUD. Everything stays reachable by keyboard and screen reader.
7. **Traffic:** at most five vehicle models, light night traffic, and no model repeated back to back.
8. **Randomness is seeded.** Use a seeded RNG plus simplex noise for every repeating thing. Golden-frame tests use a fixed seed; production uses a new seed per visit.
9. **Accessibility and performance budgets** follow `docs/brief.md` (*Responsive, performance & accessibility*, *Quality tiers*). Lite mode always works without WebGL.
10. **Licences:**
    - Every third-party asset goes in `CREDITS.md` with its source and licence.
    - The Lexus press photos are for editorial use only. Never commit them; keep local copies in `docs/refs/local/` or `public/_ref/` (both gitignored).

## Corrections since the brief

- **POWER button:** it's on the dash at the right end of the centre vents, just left of the cluster hood. Photo T_12831 shows it clearly, so the brief's "exact spot to confirm" is settled.
- **Remote Touch:** it's a mouse-like joystick controller at the front of the armrest, not a touchpad.
- **Cluster:** one large central speedometer between two small screens (hybrid system indicator or tachometer on the left, information display, gear and fuel on the right).
- **Cabin approach:** blockout first, with simple shapes placed at the traced positions so the camera and layout are proven in WebGL. Detailed Blender modelling comes after the look test.
- **Camera:** it's lower than a typical seated eye, to match the press photo, so little road surface shows above the dash. The `eyeLift` tunable exists so Caspar can trade some of that likeness for more road.

## Milestone 1: vertical slice (greybox drive)

Build on `develop` in small commits and push them; each push gives a preview URL. Don't merge to `main`.

**Checkpoints:** stop and wait for Caspar's review at each one. Hand over the preview URL and the frames each time.
1. After the driver camera and cabin blockout. Include the frame 3 overlay with T_12831.
2. After the endless road and gantry.
3. At the end of M1.

**Scope**
- One persistent R3F canvas island on the home page, with `aria-hidden`, and Astro view transitions with `transition:persist` so page changes never reload the scene.
- **Driver camera** per the skill, with `eyeLift`, `fov` and `pitch` exposed in Leva.
- **Devices:** desktop and laptop get the 3D drive. Phones (portrait, under 768 px) get Lite mode in M1; the portrait 3D layout comes later.
- **HUD headline:** read it from the Keystatic `site` singleton (`headline`, `tagline`). Use the placeholder `[Name · Role]` for now.
- **Cabin blockout** at the traced positions. It must include:
  - the wheel with its spokes, button pads and the three stalks;
  - the instrument cluster as a live canvas texture (speed, gear, mode);
  - the centre screen, vents, hazard button, POWER button and climate panel;
  - the console with the shift lever, drive-mode dial, P switch and Remote Touch;
  - the right vent with the phone;
  - the A-pillar, side window, door mirror and door panel;
  - the rear-view mirror;
  - the half-open sun visor with its papers.

  Use matte greys plus a few emissive parts. No textures yet.
- **Endless road:** greybox, a spline treadmill of about 6 tiles of 100 m with gentle grade and curve, four page lanes plus the through lane, lane lines, parapets and lamp posts.
- **One overhead gantry** with five green panels (Work, Notes, CV, About, Central), repeating every loop as a real 3D object.
- **Driving:** autopilot in the through lane; A/D (←/→) changes lane; W/S changes speed. After 15 s without input, autopilot resumes.
- **Work lane:** taking it slows the car, it parks, and the Work page opens on the HUD as a real HTML dialog (focus trapped, Esc closes it and you return to the road).
- **Navigation without driving:** visor links work without driving and on Lite mode.
- **Dev and Lite:**
  - the Leva panel and stats overlay show in local dev, and on preview builds when the URL has `?tune`. They never show on c45p4r.dev: check `location.hostname !== 'c45p4r.dev'` and keep the panel code in a lazily loaded chunk. A "Copy values" button exports the current values as JSON for `tunables.ts`;
  - a `G` key (same conditions as the panel) that toggles a 40% opacity overlay of `public/_ref/T_12831.jpg` (if present), for camera alignment;
  - Lite mode: a static poster with the visor links, used without WebGL or with `prefers-reduced-motion`.

**Acceptance checks**
- The golden frame "cabin, cruising, gantry ahead" overlays T_12831 within roughly ±2% screen width for the wheel, cluster, centre screen, vents, POWER button, A-pillar base and door mirror.
- Work is reachable by driving, by the visor, by keyboard only, and in Lite mode.
- 60 fps on an Apple-silicon laptop at the High tier, with no console errors.
- First paint stays within budget; the 3D code loads after it.
- Nothing human appears anywhere.

**Out of scope for M1:** the car park intro, traffic, city buildings, rain, reflections, bloom, audio, the music player, Easter eggs and real content.

## Code layout (planned)

```
src/drive/               React island for the 3D drive
  Drive.tsx              canvas, renderer, quality tier, Lite fallback
  camera/DriverCamera.tsx
  cabin/Blockout.tsx     traced cabin parts (one component per part group)
  cabin/clusterTexture.ts
  road/Treadmill.tsx     spline tiles, lanes, parapets, lamps
  signs/Gantry.tsx       TD-standard panels as 3D meshes with canvas-text textures
  hud/Hud.tsx            HUD dialog layer (HTML)
  state.ts               nanostores: page, lane, speed, mode, autopilot
  rng.ts                 seeded RNG + simplex helpers
  tunables.ts            every Leva value with its default (committed after tuning)
src/components/Visor.astro   visor links (works with or without the canvas)
docs/refs/               reference pack (no editorial-only images)
tests/golden/            Playwright golden-frame specs + baseline PNGs
```

## Working loop

1. **Plan:** restate the milestone's acceptance checks and anything in the brief you'd question before writing code.
2. **Build:** small, focused commits on `develop`, pushed as you go (one part per commit, e.g. camera, wheel, road tiles, gantry).
3. **Verify:**
   - Playwright (the MCP server is configured in `.mcp.json`) captures the golden frames with a fixed seed at the High and Medium tiers.
   - Compare them with `docs/refs/mockup-driving-pov.png` and, locally, the T_12831 overlay.
   - Read the console and log frame times.
   - Fix what's off, then repeat once.
4. **Hand over:** the preview URL, the frames, frame-time numbers, and the list of tunables. Caspar tunes in Leva and you commit the values to `tunables.ts`.

## Tools

- **Playwright MCP** (`.mcp.json`) for screenshots, console and performance checks. Use a real GPU browser on this machine.
- **Blender MCP** (`.mcp.json`, server `mcp-for-blender`). It needs Blender open with the "MCP for Blender" add-on enabled (`uvx mcp-for-blender install-addon`). It runs Python inside Blender, so use it only for this project's assets. It isn't needed for M1.
- **frontend-design skill** for the HUD, visor papers and Lite mode.
