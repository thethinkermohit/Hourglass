# Hourglass: space game archive

This branch keeps the 3D "fly through your mind" version of Hourglass as it stood on Dec 20, 2026, before a rebuild from scratch. Anything here can be reused later.

## What is where
- `app/index.html`: the full app (three.js r128 from a CDN). Data layer (.md items with frontmatter), layout, scene build, flight modes, panels, reader, capture, outline, 2D/3D toggle.
- `app/hourglass-assets.js`: the visual assets (`window.HG`), GPT Astra's code from commit 0a4390c plus two later edits: smoother, wider river-of-light roads, and a `backdrop` uniform with `Space.setBackdrop(v)` to dim the sky and stars.
- `hourglass-assets.js`, `demo.html`, `ship.html`, `screenshots/`: GPT Astra's branch as it was (asset demos and review shots).
- `docs/astra/`: the visual brief and round messages given to GPT Astra, and ship notes with reference images.
- `docs/skill/hourglass-creator/SKILL.md`: lessons from building the assets with GPT Astra.
- `docs/note-structure-draft.md`: the draft structure for a Note.
- `build/patch12.py`, `build/patch13.py`: the scripted changes that added the visor, chase view and first person, then the gravity layout.

## The model
- Spheres: areas of life. Neurons: topics inside a sphere. Notes: sit on the road (highway) between exactly two neurons.
- Stage = shape: unplaced tetrahedron, curiosity cube, knowledge octahedron, musing dodecahedron, idea icosahedron, project and content icospheres, wisdom smooth sphere. Colour = life area mix (financial, physical, mental, family, social, interests).
- Promotion: a Note with more than 2 links becomes a neuron; a neuron with more than 3 links outside its sphere becomes a sphere.
- Storage: one document per item, `{md, updated, path}`, ids `s-*` spheres, `n-*` neurons, `t-*` Notes, `y-<a>--<b>` highways.

## Last state of the map (version of Dec 19, 21:28 UTC)
- Gravity layout: neurons repel, kept highways pull (harder with more Notes), each neuron is held near its sphere, sphere clusters never overlap, light pull to the Hourglass at the centre. Constants in `LAY`.
- Size by words; click to centre and focus (links half bright, rest faded); click again to open; neurons appear near their sphere; labels only for focus, links and the biggest few.
- Controls: drag turns, right or Shift drag pans, scroll zooms; in 3D, scroll into a neuron for first person on the roads, W for the chase view. 2D is the same layout flattened and seen from above.
- Outline panel with area and stage filters. Expressways between spheres; no orbits, gateways or doorways.
