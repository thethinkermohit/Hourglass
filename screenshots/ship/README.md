# Hourglass ship · Step B

[Watch the 12-second flight sequence](Flight.mp4) or open `ship.html#Flight` for a live loop. The review camera orbits to show the backward and forward jets. The production chase camera keeps its Step A framing.

| Time | Action |
|---|---|
| 0–1.1 s | Idle drift and core fluctuations |
| 1.1–2.35 s | Ignition and increasing thrust |
| 2.35–5.41 s | Opposing banks, differential thrust and lateral jets |
| 5.41–7.4 s | Reverse jets, nose dip and damped recovery |
| 7.4–12 s | Acceleration, boost and coast |

Open [the ship review](../../ship.html) at 1440 × 900. Choose Chase, Rear, Quarter, Front, Side or Top. Pass scrubs the host handoff. Visor shows the glance and hold instruments. Levels compares the real 40 CSS px hull with all three enlarged meshes. The LOD selector overrides automatic detail in individual views.

[Chase](Chase.png) · [Rear](Rear.png) · [Quarter](Quarter.png) · [Front](Front.png) · [Side](Side.png) · [Top](Top.png) · [Pass](Pass.png) · [Levels](Levels.png) · [Visor](Visor.png)

## Host example

The nose is local +Y and the dorsal axis is +Z. Hull length is about 2.33 units. Set the root transform from the host. Banking now rolls the child hull about +Y, leaving the root heading intact. The chase camera reads the root world transform. Use uniformly scaled parents.

```js
const ship = HG.createShip()
scene.add(ship)
const chase = HG.createChaseCamera(ship, camera, {
  lag: .14, fov: 60, fovGain: 5, distance: 4.5, height: 1.56
})
const aim = HG.createChaseReticle()
aim.show()

function frame(dt, input) {
  // Apply the host's position and orientation first.
  ship.setBank(input.bankRadians)
  ship.setThrust(input.throttle)
  ship.setBrake(input.brake)
  ship.setBoost(input.boost)
  ship.setTurn(input.turn)
  ship.setTransition(input.pass)
  chase.update(dt)
  ship.update(dt, camera, renderer.domElement.clientHeight)
  aim.setPosition(input.clientX, input.clientY)
  aim.show(input.pass === 0)
}
```

The perspective camera controller starts enabled. Its settings are mutable. Lag is the angular smoothing time in seconds. The camera pivot stays attached during translation. FOV and gain are degrees. Distance and height are ship-local units. Disable with `chase.setEnabled(false)` to release camera ownership without resetting its pose. Re-enabling snaps to the current ship on the next update.

The host owns keyboard timing, movement, branch choice, actual turns, stop and navigation. Send normalized 0–1 values for brake, thrust and boost. Turn runs from −1 (left) to +1 (right) and biases the engine output. Positive bank raises the left side. Use seconds for dt. Feed the desired bank angle directly. The hull eases into the roll. Turn biases the six drive plumes and fires the opposite lateral jet. Brake suppresses drive and lights the forward nozzles. Boost increases drive by up to 0.65. The host controls linear speed independently. The cursor level omits idle drift and pitch. The reticle uses client CSS pixels by default, or local pixels with `HG.createChaseReticle(container)`. Call `aim.hide()` or `aim.dispose()` when leaving.

Drive `ship.setTransition(t)` over about 0.9 s, keeping chase enabled. At 1 the visual hull hides and the camera faces forward from local (0, 1.16, 0.52). Disable chase there and power the visor on. Reverse from 1 to 0 to return. Use `visor.setGlance(radians)` with the host's eased side look and `visor.setHold(fraction)` with the reticle enabled. Reaching 1 triggers a 0.52 s cue. Reset to 0 on release or at forks. Neither setter rotates the world.

## Detail selection

`ship.update(dt, camera, viewportHeightCSS)` selects the mesh by projected size. Supply the current camera and CSS height for precise thresholds. Without a camera the last level stays in use, initially close. For a permanent overlay call `ship.setLOD('cursor')`. Other choices are `'medium'`, `'close'` and `'auto'`. Read `ship.currentLOD` for the active mesh.

| Level | Estimated projected length | Hull triangles |
|---|---:|---:|
| Cursor | below 72 px | 1,008 |
| Medium | 72–224 px | 6,496 |
| Close | 225 px and up | 30,732 |

The shared light mesh adds 36 triangles per level. In an isolated r128 WebGL render, the ship used two draw calls and 1,044 / 6,532 / 30,768 total triangles at cursor / medium / close respectively. The medium and close hulls include rounded ceramic panels and hollow nozzles. The cursor uses simplified emitters. `ship.dispose()` detaches it. Geometry and shader resources live until Space teardown. The camera controller installs no listeners.
