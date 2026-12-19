# First-person visor

Open [demo.html](../../demo.html) with access to the three.js r128 CDN scripts. Press **1** for [Glide](glide.png), **2** for [Fork](fork.png) or **3** for [Lock-on](lock.png). Use **←** and **→** to select a branch and **H** to toggle the explorer controls. The same views are in the camera preset menu. All three screenshots are 1440 × 900.

## Host integration

Create Space once. Keep one visor across road rebuilds. The no-argument factory uses the Space scene's after-render hook on the default framebuffer.

```js
const visor = HG.createVisor();
visor.setLocation(['Hobbies', 'Cooking', 'Dhoop']);
visor.setNeuron({name: 'Dhoop', stage: 'idea', mix: {interests: .7, mental: .3}});
visor.setLadder({current: 'idea', dates: ['08 Jan', '12 Jan', '24 Jan', '05 Feb', '19 Feb']});
visor.setRadar({points: [{x: -.25, y: .3, area: 'social', kind: 'sphere'}], heading: .4, sphere: 0});
visor.setActivity(Array(30).fill(0));
visor.setReticle(true);
visor.setPower(true);

function draw(dt) {
  space.update(dt, camera);
  // Update world objects and projected screen positions here.
  visor.update(dt);
  renderer.render(scene, camera);
}
```

- Pass seconds to update and radians to setBank. Boolean setPower, show() and hide() fade the canopy and instruments together. Continue updating during power-down. Numeric setPower from 0 to 1 lets the host drive the transition.
- Positions use canvas-local CSS pixels from the upper left. Pass `setForks([{x, y, label, area, road}, ...], selectedIndex)` with a zero-based index. Supply the optional Highway or Expressway reference as road for automatic highlight and dim. Use `visible: false` behind the camera. Clear with `setForks([])` before disposing roads. Per-marker active flags still work without an index.
- Build one continuous junction with `const fork = HG.createFork(trunkCurve, branchCurves, { radius: 0.93, areas: ['social', 'mental'], selected: 1 })`. Pass two to four noncrossing curves leaving the trunk endpoint in distinct directions. Each inherits an equal share of the trunk. Areas and selection follow input order, starting at zero. Call `fork.setSelected(i)` and `visor.setForks(markers, i)` together, omitting `road` on these markers. Use −1 for no selection. Use `fork.setDim(v)`, `fork.update(dt)` (seconds) and `fork.dispose()` as for a Highway.
- `setTarget({x, y, radius, label, distance})` and `lock(...)` are equivalent. The optional distance is in scene units. Pass null to release.
- Neuron accepts name or title and mix or areaMix. Ladder dates can be an array in stage order or a map keyed by lowercase stage name. Activity uses 30 daily counts from oldest to newest.
- Radar points use a unit disc with positive Y down. Heading is clockwise in radians from up. Points accept area names or one of the six palette hex values in color. Sphere can be a point, index or matching string id or name.
- For explicit composition use `HG.createVisor(camera)` and call `visor.render(renderer, elapsedSeconds)` after drawing the scene instead of using the automatic update path. Dispose the visor and Space at renderer teardown.
- Highway and Expressway retain their factory arguments and methods. Create each Expressway lane separately with `HG.createHighway` on a curve from `.laneCurves`.
