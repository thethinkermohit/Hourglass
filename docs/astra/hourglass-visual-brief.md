# Hourglass: visual brief for GPT Astra

> Paste everything below into GPT Astra. Keep every asset name exactly as written, so the pieces can be swapped into the existing app one at a time.

---

## Your task, in one line

Build a library of **photorealistic, image-free three.js assets** and a **space environment** for an existing 3D app called **Hourglass**, plus a demo page that shows each one. Do not build the app itself: navigation, data, orbits and UI logic already exist and stay as they are.

**Start with a plan only. Don't implement it yet.** List each asset, how you will make it look real without image files, what you will precompute and what must react live, and the performance cost. Wait for my go-ahead, then build an early version of the demo page first and improve from my screenshot feedback.

---

## What Hourglass is

Hourglass is a personal mind map that you fly through like a small planetary system:

- At the centre is a glowing sun called **the Hourglass**. A small 3D hourglass sits at its heart; clicking it adds a new thought.
- **Spheres** (life areas such as Clinic, Health or Hobbies) orbit the sun slowly on tilted paths, each on its own radius. Inner ones move faster.
- Inside each Sphere float **Neurons** (topics), shaped like stars.
- Neurons are joined by **Highways** (glowing roads). **Notes** are small planets parked beside the roads.
- Between two Spheres runs one **Expressway** with a lane for each link. It leaves each Sphere through a **Doorway** labelled with the next Sphere's name.
- Every Sphere has a **Gateway** (a wormhole) on its side facing the sun, joined to a matching gateway on the sun.
- The cursor is a tiny **Ship**. In first person, you glide along roads.

The mood: quiet, vast and calm, like drifting through a real nebula-lit star system at night. It should be beautiful, not busy. The UI floats over it and must stay readable.

---

## Hard rules

1. **three.js r128 only** (global `THREE`, loaded from cdnjs). Extras may come from `https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/...`, for example `EffectComposer`, `UnrealBloomPass` or `Lensflare`. Do not use ES modules, a bundler or WebGPU.
2. **No image, model or HDR files.** Every texture, environment map and sky comes from code: shaders, noise and canvas drawing.
3. **Shapes carry meaning, so keep them** (see the stage table below). Make them richer, but keep the silhouette readable.
4. **Two-tone palette.** Use warm sand `#e2b764` and cool steel blue `#8fa6bd` on near-black ink `#0a0c10`. The space background may add subtle natural colour (dim nebula hues, star temperatures), but every asset stays in the two tones. There is no colour coding by stage yet.
5. **Performance.** Hold 60 fps on a mid-range laptop with about 10 Spheres, 150 Neurons, 300 Notes and 200 roads on screen. Provide a quality setting (`low`, `medium`, `high`) and use `low` automatically on phones.
6. **Units and scale stay the same** (table below), so the assets drop into the existing scene.
7. **Delivery format:**
   - `hourglass-assets.js`: one plain script that defines `window.HG`, with every factory listed below.
   - `demo.html`: a page that loads three r128 and `hourglass-assets.js` and shows every asset in the space environment. Add a simple orbit camera, a quality switch, and sliders for each asset's states (hover, near, inside, dim).
   - Set each object's `.name` to its asset name, for example `"Sphere:musing"`.

---

## Scale and units (keep)

| Thing | Size in scene units |
|---|---|
| Neuron | 8 (its radius); an unplaced Neuron is 0.65 of that, a wisdom one 0.8 |
| Note planet | radius 5.5, with a ring of 8–10 |
| Highway tube | radius 0.9 to 2.6 (thicker with more Notes) |
| Suggested highway | a dotted line of small points, 3 px |
| Sphere radius `C` | about 600 + 340 × √(neurons inside), and up to 1.9× bigger for spiky solids |
| Sun (Hourglass) radius | about 900 + 240 × √(neurons inside) |
| Hourglass core | half-height 0.1 × the sun's radius |
| Expressway | lane width 16, half-width = 16 × lanes ÷ 2 + 10 |
| Gateway ring | radius 60 + 6 × lanes |
| Orbit radius | the sun's radius + 2000 up to about 20,000; each Sphere has its own shell |
| Camera | 60° field of view; near 0.5, far 140,000 |

---

## Stage table (shapes are fixed)

The stages run in this order: Unplaced → Curiosity → Knowledge → Musing → Idea → Project → Content → Wisdom.

| Stage | Sphere solid | Neuron star |
|---|---|---|
| Unplaced | tetrahedron | wireframe star only (cube base, long spikes), no fill |
| Curiosity | cube | stellated cube, long spikes (spike height 0.95) |
| Knowledge | octahedron | stellated octahedron (0.85) |
| Musing | dodecahedron | stellated dodecahedron (0.7) |
| Idea | icosahedron | stellated icosahedron (0.62) |
| Project | icosphere, 2 subdivisions | stellated icosphere (0.4) |
| Content | icosphere, 3 subdivisions | stellated icosphere, short spikes (0.24) |
| Wisdom | smooth sphere | smooth glowing orb with a soft halo |

The rule behind the table: a thought grows smoother and rounder as it matures, from a sharp, spiky question to a calm sphere of wisdom. Keep that progression readable at a glance.

---

## Assets to build (keep these names)

Each factory returns a `THREE.Object3D` and takes the options shown. Add an `update(dt, camera)` method on anything animated, and the state setters listed. Use no globals except `HG`.

### 1. Space (the environment)
`HG.createSpace(renderer, scene, {quality})` returns `{update(dt, camera), setExposure(v), dispose()}`.
- This is the biggest win. See **Making space look real** below.
- Also build a procedural environment map from the sky (PMREM) and set `scene.environment`, so glass and metal reflect the nebula.
- Add a faint dust volume near the camera that gives a sense of motion when flying (parallax motes), and fades out when still.

### 2. Hourglass (the sun)
`HG.createSun({radius})`, with `setHover(0..1)` and `setInside(0..1)`.
- A real star seen up close: a bright HDR core, a limb-darkened surface with slowly churning granulation (animated noise shader), a soft corona with streamers, and gentle bloom. It must still read as warm sand, not white.
- The shell turns translucent as you come near, so the Hourglass core and the wisdom Neurons inside stay visible. Once you're inside, it's a faint warm haze with a fine latitude–longitude wire grid.
- A natural lens flare when the sun is on screen and you're outside it, kept subtle.

### 3. Hourglass core
`HG.createHourglassCore({height})`, with `setHover(0..1)` and `update(dt)`. Also expose `.pickMesh` for clicks.
- A small, real-looking hourglass: two clear glass bulbs with a narrow neck, a brass or sand-gold frame of two discs and three posts, glowing sand in the top bulb, a pile in the bottom bulb, and a thin falling stream of grains.
- Glass uses `MeshPhysicalMaterial`, with transmission, low roughness and thickness, reflecting the environment map.
- Idle: it turns slowly and a soft ring pulses around it. Hover: it grows about 20%, spins faster, the sand runs quicker and glows brighter, and the ring brightens. Hover must clearly say "click me".

### 4. Sphere
`HG.createSphere({stage, radius, dormant})`, with `setNear(0..1)`, `setInside(bool)` and `setHover(0..1)`.
- A large solid in the stage's shape (table above), steel blue, like a crystal or cut-glass planet with real refraction and edge highlights. Dormant Spheres are greyer and dimmer.
- **Near or far behaviour (keep):** far away it's solid; as you come near it turns translucent with its edges drawn as fine lines; inside, only the wireframe remains, so the Neurons inside are visible.
- A soft rim glow on the edges facing the sun.
- A floating title label above it, rendered crisply (see Labels).

### 5. Neuron
`HG.createNeuron({stage})` at unit size (the app scales it by 8), with `setHover(0..1)`, `setActive(bool)` and `update(dt)`.
- A sand-gold stellated star (table above) that slowly spins. It should look like a small faceted metal-and-light object with emissive tips, bright enough to find in the dark.
- Wisdom is a smooth glowing orb with a halo. Unplaced is only a wireframe star.
- Active (you are here, in first person) adds a subtle targeting ring.

### 6. Note
`HG.createNote()` at unit size, with `setHover(0..1)`.
- A tiny sand-coloured planet (radius 5.5) with a tilted thin ring (8–10), like a miniature Saturn, slowly turning. A thin tether line joins it to the road it sits beside.

### 7. Highway and Suggested highway
`HG.createHighway(curve, {radius, kept})`, with `setHighlight(0..1)` and `update(dt)`. `curve` is any `THREE.Curve`.
- Kept: a glowing sand road (tube) with moving dashes running along it, like light pulses in a fibre or runway lights. It's thicker when more Notes sit on it (radius is given).
- Suggested: `HG.createSuggestedHighway(curve)` draws a dotted line of steel-blue points, clearly tentative.
- Highlight (the road you're on, or the one picked at a fork) makes it brighter and slightly wider.

### 8. Expressway and Lanes
`HG.createExpressway(curve, {lanes, halfWidth, dim})`, with `setHover(0..1)`.
- One wide, translucent steel-blue tube between two Spheres, like a glass conduit or a space-lane corridor, with two bright edge lines. Inside it run the individual lanes (Highways, built separately) side by side, spaced 16 apart.
- Dim means no lane is kept yet, so it fades.

### 9. Doorway
`HG.createDoorway({width, height, label, dim})`.
- A rectangular steel-blue frame where an Expressway leaves a Sphere's surface, like a space-station airlock gate, with the label "→ Sphere name" above it. Faces along the Expressway.

### 10. Gateway and Gateway beam
`HG.createGateway({radius, label, toSun})`, with `update(dt)`.
- A sand-gold torus ring with a swirling wormhole disc inside (animated shader, spiralling inward, a little spatial distortion if affordable). Its label goes above it.
- `HG.createGatewayBeam(curve)` draws a faint dashed sand beam running between a Sphere's gateway and the sun's.

### 11. Ship (cursor)
`HG.createShip()`, with `setBank(radians)`, `setThrust(0..1)` and `update(dt)`.
- A tiny elegant spacecraft (about 2.3 units long, viewed at cursor size): a cream hull, steel-blue wings and fin, and a sand engine glow that brightens with thrust. It's drawn in its own overlay layer, so it must look good at about 40 px on screen.

### 12. Labels
`HG.createLabel(text, {size, color})`.
- Crisp text sprites rendered from canvas at high resolution, with a soft dark halo for legibility over bright nebula. They must stay readable at any distance within their fade range.

### 13. HUD callout (style only)
The HUD is HTML and SVG drawn by the app. Please give a CSS and SVG style proposal: a thin sand-coloured target ring around the hovered object, an elbow leader line, and a small label block (kind, name, detail) in a clean sci-fi style that's calmer than typical game HUDs. Provide a static mockup in `demo.html`.

---

## Making space look real (without images)

This is where you can help most. Aim for "a real photo taken from inside a quiet galaxy", not cartoon space.

**Sky (skydome or cube, generated in shaders):**
- A **Milky Way band** across one great circle: dense, faint, unresolved starlight with dark **dust lanes** (absorption) cutting through it, made with layered fBm noise and domain warping.
- **Nebulae** made of soft emission clouds: mostly dim, desaturated hydrogen red and teal, with a little warm sand. Keep them low contrast and partly hidden by dust, so the two-tone assets stay the stars of the show. Use ray-marched or layered noise volumes on the dome, with no hard edges.
- A few **distant galaxies**: tiny elliptical smudges with bright cores.
- Precompute the sky once into a cubemap at load (render the shader to a `WebGLCubeRenderTarget`), then render that cheaply each frame. Re-bake only if the quality setting changes.

**Stars:**
- Thousands of point stars with a realistic **brightness distribution**: most faint, very few bright, following a power law.
- **Colour from temperature** (blackbody: orange-red through white to pale blue), mostly white and pale yellow.
- The brightest few get a tiny cross-shaped **diffraction spike** and bloom. There is no twinkling in space.
- A **parallax layer** of nearer stars that shifts slightly as the camera flies, so motion feels real.

**Light and lens (feel physically based):**
- Use HDR rendering with **ACES filmic tone mapping**, sRGB output and physically correct lights.
- The sun is the key light. Spheres and Neurons should show a lit side and a dark side, with a faint cool fill from the nebula (via the environment map).
- Use **bloom** on emissive things only (the sun, Neuron tips, gateways, road pulses), kept tasteful.
- Add very slight **film grain** and a gentle **vignette**. Chromatic aberration should be close to zero, and only at the screen edges.
- Optionally add **light shafts** from the sun through the dust when it is partly hidden.
- Optionally add **auto-exposure** that adapts slowly when you fly into the bright sun, then back out to dark space.

**Atmosphere of scale:**
- Very faint interstellar haze that grows with distance, so far Spheres fall back into space.
- Sub-pixel sparkles of dust near the camera when moving.

**Precompute or live:**
- Precompute: the sky cubemap, the environment map, the star catalogue and noise lookup textures.
- Live: the sun surface and corona animation, gateway swirls, road pulses, dust parallax, bloom and exposure.

---

## How I'll judge it

1. It looks like real space at first glance, and every asset is still instantly readable.
2. The stage shapes are unmistakable.
3. It runs at 60 fps at the medium setting on a laptop.
4. It drops in: same names, same units, the factory interface above, three r128 and no files.

Please work in steps:
1. Send the plan only.
2. Build the demo with Space, the Hourglass sun and core, and one Sphere, Neuron and Note.
3. I send screenshots and feedback.
4. Add the remaining assets.
5. Polish.

When I report a visual bug, I'll send a screenshot and say where the camera was. Please save that view in the demo and recheck it after the fix.
