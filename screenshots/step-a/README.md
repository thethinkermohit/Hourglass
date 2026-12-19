# Round 3 · Step A

[Round 2 and Step A, side by side](comparison.jpg) · [All six materials](minerals.jpg) · [Interior](inside.jpg) · [Whole mind and close view](scale.jpg)

The comparison uses matching cameras, sun position, lighting and simulation time. The left column uses the Round 2 library at `96fad89`. The right column uses Step A. The comparisons show paused inspection detail. [Reduced detail](motion-near.jpg) shows the close benchmark camera after ten simulated 100 ms updates at 1280 × 720. Timing tests below used live frame intervals. JPEGs are review images only. The demo generates its assets in code.

- [Mixed Sphere](sphere.jpg) has 60% Interests, 30% Financial and 10% Mental by angular area across the whole world. The visible side varies with the camera.
- [Dual-area Neuron](neuron.jpg) uses Social and Mental. Only Musing receives the new exterior and crystal treatments.
- [Area comparison](areas.jpg) places each mineral beside its Neuron and Note. Individual Sphere close-ups are [Financial](financial.jpg), [Physical](physical.jpg), [Mental](mental.jpg), [Family](family.jpg), [Social](social.jpg) and [Interests](interests.jpg).
- [System](system.jpg) shows the prototype at a distance. [Whole mind](whole.jpg) and [close](near.jpg) show the same benchmark population.

## Repeating the timing test

Open `demo.html`, select Medium and Benchmark, and leave the view running in the foreground. The bottom button reports the average after ten warm-up frames and at least ten seconds and 24 measured frames. Select Move closer to time the same population from the second camera. The top quality controls and the browser's viewport and device pixel ratio affect the results. Pause to inspect material detail.

The test contains 40 Musing Spheres, 400 Musing Neurons and 400 Notes, with Space and the sun. All groups fit in the whole-mind camera. The close camera keeps all 840 assets in the scene and lets normal frustum culling exclude offscreen objects. The grid is a repeatable stress test, not an application layout.

## Cloud timings

Chromium used ANGLE SwiftShader through Vulkan on four virtual CPU cores, without hardware GPU acceleration. Tests used Medium at 1280 × 720 with pixel ratio 1. The cloud network blocked cdnjs, so testing supplied the same three.js r128 library and OrbitControls from the official npm package. The demo retains the CDN URLs.

| View | Round 2 library | Step A |
|---|---:|---:|
| Whole mind | 3.24 FPS | 5.14 FPS |
| Close Sphere | 8.62 FPS | 5.49 FPS |

These are individual runs on software rendering. They do not establish laptop performance. The 60 FPS target remains unverified on hardware.

## Integration notes

Use the existing scene, camera, scale and picking conventions. Keep passing a stable Sphere ID and call `update(dt, camera)` on Musing Spheres as well as Neurons and Notes for early selection of simpler materials. Each shared material receives its object's state before drawing, including after transitions.

When frames exceed 19 ms for eight consecutive updates, Step A reduces detail while retaining the selected resolution. Small Neurons skip internal refraction. At thumbnail sizes Notes share a simplified card mesh. The terrain uses procedural relief shading, so the outer silhouette and raycast surface retain their original geometry.

All eight `setInside(true)` states draw the back faces with area colour, relief variation and separate edges. A test with edges hidden measured the wall alone from the centre and 95% of the way to the wall along the view axis. Alpha remained nonzero in every case, including after calling `setNear(1)`.

## Weighted Neurons and Notes

[50/30/20 Neuron](mixed-neuron.jpg) · [50/30/20 Note](mixed-note.jpg) · [Six-area mixes across all stages](six-area-stages.jpg)

Use the same six keys and nonnegative weights for Spheres, Neurons and Notes. This replaces the Neuron and Note primary/secondary API. Highway endpoint accents still use their existing setter.

```js
const mix = { financial: .5, mental: .3, social: .2 };
const neuron = HG.createNeuron({ stage: 'musing', mix });
const note = HG.createNote({ pages: 3, mix });
neuron.setAreaMix({ financial: 5, mental: 3, social: 2 });
note.setAreaMix({ interests: 1 });
```

The body and front card take the largest share. Equal shares follow the order of `HG.areas`. Positive weights are normalized automatically. An empty mix restores the default material. Spike tips and the Wisdom halo show proportions. A strip on the front card shows the full mix independently of the number of backing cards. Single-area Notes omit the strip.

Use the six weight sliders in View controls. The percentages show normalized shares. The Colours tab keeps one pure sample per area for comparison.
