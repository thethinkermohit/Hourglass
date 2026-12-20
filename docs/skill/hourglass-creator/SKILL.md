---
name: hourglass-creator
description: Build a 3D "fly through your mind" map in three.js (spheres, neurons, Notes, roads, a sun, a ship, chase and first-person views) and run the visual-asset loop with GPT Astra or another code model. Use when the user wants an Hourglass-style space mind map, a planetary-flyby UI for notes or ideas, photoreal procedural space assets without images, or to brief, review and integrate three.js assets from another AI.
---

# Hourglass creator

A recipe for a mind map you fly through, learnt building Hourglass (Dec 2026). Claude owns the app and data; an outside code model (GPT Astra 6.3 Codex, medium) builds the procedural visual assets; the user decides the look.

## 1. The model of the mind

- **Spheres**: lasting areas of life. They can go dormant. A neuron with more than 3 links outside its sphere becomes a sphere.
- **Neurons**: topics inside spheres. Their name follows what they are about and can evolve.
- **Notes**: live on the road between two neurons. A Note with more than 2 links becomes a neuron.
- **Roads**: highways between neurons; girth grows with the Notes on them. Between spheres, links bundle into one multi-lane **expressway** with a labelled **doorway** at each sphere's edge.
- **Sun (the Hourglass)**: the centre. Every sphere has a **gateway** to it. Wisdom neurons move in. A clickable 3D hourglass at its heart adds new thoughts.
- **Stages** (shape = maturity): unplaced tetrahedron (shown as a small wireframe star), curiosity cube, knowledge octahedron, musing dodecahedron, idea icosahedron, project icosphere 2, content icosphere 3, wisdom smooth sphere. Content comes before wisdom.
- **Colour = life area**, stored as a weighted mix (an item can carry all six): financial #3ccf8e, physical #ff6b5e, mental #a283ff, family #ff7eb3, social #4fc3f7, interests #ffa142. Sun sand gold #e2b764, steel blue #8fa6bd, ink #0a0c10. Spheres show the summed mix of their neurons. Dormant fades to grey.
- **Brightness = activity**: log `touched:` dates on every open, edit, link and capture.

Store each item as a Markdown doc with frontmatter (`kind, title, sphere, stage, areas: [interests 60, mental 40], journey: [idea 2026-12-19], touched: [...], from, to, status`) so the map exports as plain .md files.

## 2. Navigation that felt right

- Mouse is the joystick. Scroll flies toward the cursor; the cursor guides zoom. Wheel-press drag looks around; Shift + wheel drag pans. Hover shows details; clicking opens the item straight into the reader with the map shrunk to a corner.
- Three views, stepped by scroll: **map** (the ship is the cursor) → **chase** (W drops the camera behind the ship; W flies toward a cursor reticle, S slows, A/D slide with bank, scroll out or Esc leaves) → **first person** (scroll in near a neuron; a 0.9 s hull-pass transition into a windscreen view).
- First person glides only along roads, never jumps: W/scroll on, S back, the cursor or A/D picks the road at a fork. Elsewhere a tap of A/D glances about 40° and eases back; holding 1 s turns the ship round and it waits for W. Never U-turn on its own.
- Inside a sphere, scroll steps get shorter; spheres keep a subtle translucent surface inside so you stay oriented.
- Slow tilted orbits around the sun as ambient motion, inner faster.

## 3. Briefing the asset model

- Write one brief listing every asset by the app's own names, each as a drop-in factory: `HG.createX(options)` returns a THREE.Group with `setX(...)`, `update(dt, camera)` and `dispose()`. Ask it to keep names and APIs stable across rounds.
- Code only: no textures, models, HDRIs or new dependencies. Same three.js version as the app (r128 here).
- Ask for a plan before code, then numbered steps (A materials, B animation, C integrated flight), each pushed to a feature branch with main untouched, with screenshots at the real display size (1440×900) and a demo page.
- State budgets: triangles per level of detail, draw calls, a benchmark page. Check frame rate on the user's own laptop (75 FPS was the bar here).
- Give creative freedom on how colour shows, but fix the colour rules and ask for its plan first.
- When the user is short on tokens, say "skip demos, videos and screenshots" and ask only for the build change.

## 4. Look lessons

- Photoreal space without images: layered procedural nebula, depth in star fields, a sun with limb and corona, sRGB + ACES tone mapping. Convert the app's own sRGB colours to linear once.
- Spheres as matte mineral worlds; neurons as crystals with coloured spike tips in proportion to the mix; Notes as a 3D stack of cards (one card per paragraph) that billboards to the camera.
- Roads as **rivers of light**: self-lit flowing streams with trails and sparks, area tints only near the ends.
- First-person HUD must be film-grade FUI, not "90s game": hairline strokes, layered rings, micro text, glow, glass, transparent panels, small type. Show it as a curved windscreen visor, not a cockpit; add only dark canopy pillars, a thin top bar and a dashboard lip, all fading with power on/off.
- Useful instruments: centre reticle with lock-on ring and distance, fork markers (picked road brighter, others dimmed), location strip (sphere › current › next), neuron panel with a six-colour ring, life-cycle ladder with dates, activity waveform (30 days), radar of the whole mind north-up with heading wedge.
- Forks split like a river around a point: each branch starts at half the trunk width, no seam, no overlap, streaks continue into the branches.
- Glass curvature must not squash round objects (the sun). Remove debug readouts like screen x/y.
- Ship: a silhouette that reads at 40 px from every angle, three LODs, hollow engine bells with hot cores, warm gold exhaust. For more realism next time: dark weathered hull with few muted plates, strong backlight with rim light and haze, softer engine glow.

## 5. Reviewing rounds

- Look at every screenshot; for video, take stills (ffmpeg, 1 fps) and say you went by stills.
- Reply with what works, then numbered fixes that each say what's wrong and what it should look like, then "push to the feature branch, main untouched". Ask for an assembled view at real size before approving parts.
- Ask for host-driven controls (setTransition(t), setForks(list, selected), setGlance, setHold) so the app owns input and the camera.

## 6. Integrating

- Ship the page as two files: index.html and the asset file. Republish both.
- Keep the old meshes built but hidden so picking and motion keep working; mark asset objects (userData.hg) so colour conversion skips them; dispose on rebuild; call update(dt, camera) each frame.
- Map live data into the HUD every frame for positions (forks, lock-on) and every ~0.3 s for the rest, skipping unchanged values.
- Test headless (puppeteer + swiftshader) with local copies of three.js and the asset file; check modes, keys, transitions and zero console errors before updating the artifact.
- Bring outside assets in only when the user says they're final.
