# Round 3 transit review

Open the camera preset menu in demo.html. The three Transit views use Medium quality in these captures at 1440 × 840, with the procedural sky and sun. The Runways and Distance presets share the same camera. Distance uses full-length paths with the default lane spacing of 16 units. Runways magnifies the cross sections and reduces the number of dashes to show their construction.

## Transit · Runways

![Highway, suggested route, three lanes, Expressway rails and Gateway beam](runways.jpg)

The Highway and lane ends use the two colours passed to setArea. The pulse fades before the endpoints. The centre of the path stays sand-gold. Steel-blue rails outline the conduit. A minimum projected width keeps distant paths visible without changing the source curves. Suggested routes retain a spaced subset of points as the view recedes.

[Financial and Physical](green-red.jpg) · [Social and Family](blue-pink.jpg) · [Highlight](highlight.jpg) · [Dim](dim.jpg)

## Transit · Hardware

![Doorway, Gateway and Ship](hardware.jpg)

[Ship as an overlay in the centre](cursor.jpg) · [Collection](collection.jpg)

## Transit · Distance

![Full-length paths with the same camera](distant.jpg)

## Checks

Compared the transit factory names, returned object names and methods with the previous revision, including the kept=false fallback. Repeated builds of matching routes and hardware reused geometry and materials. The Gateway beam uses a narrow mesh internally to support the same projected width as the other paths.

The Medium benchmark uses the Musing stage at 1280 × 720, ten warm-up frames, then at least ten seconds per view. The base population is 40 Spheres, 400 Neurons and 400 Notes. A separate test added three Highways, one suggested route and one Gateway beam across each Sphere, for 200 additional paths. The runs used Chromium with SwiftShader software rendering and local copies of three.js r128 and OrbitControls. Hardware GPU performance remains unverified.

| Scene | Whole mind | Close Sphere |
| --- | ---: | ---: |
| 840 assets | 5.25 FPS | 7.10 FPS |
| 840 assets plus 200 paths | 3.92 FPS | 7.14 FPS |

In a separate path-only test, reversing the sun position between two renders produced identical pixel values for the Highway, suggested route, Expressway with three lanes and rails, and Gateway beam.
