# Terra 3D — Interactive Orbital Atlas

A rotating 3D Earth globe and planetary atlas that runs directly in any modern browser. Open `gravity/index.html` by double-clicking it in Finder—there is nothing to install and no internet connection required (Three.js, OrbitControls, and NASA Earth textures are bundled locally inside `gravity/vendor/`).

App #3 of **THE 50 Apps**.

## Android APK

A ready-to-install, signed Android package is included directly in the repository: **`Terra-3D-Globe.apk`** (~841 KB, works 100% offline on Android 7.0+ / API 24–35).

- **Install:** Download `Terra-3D-Globe.apk` onto your Android device, tap it to install (allow *Install unknown apps* if prompted), and launch **Terra 3D**.
- **Native Wrapper Features:** Fullscreen immersive edge-to-edge display, hardware-accelerated WebGL, smooth orientation rotation without reload, smart Android Back button navigation (dismisses open panels before exiting), and automatic WebGL pause when backgrounded to save battery.
- **Rebuild from Source:** All native Android source files (`AndroidManifest.xml`, `MainActivity.java`, adaptive icons, and `build-apk.sh`) live in `android/`.

## Controls

| Action | Mouse / Touch | Keyboard |
|--------|---------------|----------|
| Spin the globe | Drag (1 finger on touch) | — |
| Zoom in / out | Scroll wheel or pinch | — |
| Inspect a marker | Hover a glowing beacon (tooltip) | — |
| Focus & zoom to location | Click a beacon or list item | — |
| Closer orbital inspection | Click focused beacon again or **Closer Look** | — |
| Previous / Next landmark | **Prev** / **Next** buttons | `←` / `→` |
| Pause / Resume Auto-Spin | **Auto-Spin** dock button | `Space` |
| Return to Overview | **Overview** / **×** button | `Esc` |

- **40 Curated Global Destinations:** 12 Cities, 10 Ancient & Cultural Wonders, 10 Natural & Geological Wonders, and 8 Extreme Horizons & Science Outposts across all 7 continents, with live search and category filtering.
- **Day/Night Earth & City Lights:** Realistic NASA Blue Marble day map, toggleable Black Marble night-side city lights, drifting clouds, atmospheric Fresnel glow, and 3 solar lighting modes (*Twilight*, *Night Glow*, *Daylight*).
- **Planetary Graticule & Flight Arcs:** Toggleable lat/lng grid highlighting the Equator, Prime Meridian, Tropics of Cancer & Capricorn, and Polar Circles, plus animated geodesic flight arcs with great-circle distances in `km`.
- **Guided World Tour & Performance Mode:** Automated **World Tour** smoothly flies between landmarks and pauses on interaction; **Perf: Smooth / HD** defaults to `1×` DPR with GPU-instanced markers and single-pass optical bloom for fluid performance on older hardware.

## Version history

Each major stage of development is saved as its own commit and tagged (`v1` to `v6`). To browse or download an earlier version on GitHub, click the branch menu, open the **Tags** tab, and choose one.

| Version | What changed |
|---------|--------------|
| v1 | Initial modular 3D globe with custom day/night, city lights, clouds & atmosphere shaders, 12 featured locations, UnrealBloomPass, hover/click tooltips, and desktop/mobile responsive UI |
| v2 | Isolated all 3D globe files cleanly inside the dedicated `gravity/` folder |
| v3 | Consolidated styles, shaders, and globe logic into a single self-contained `gravity/index.html` |
| v4 | Bundled local Three.js, OrbitControls, and embedded data-URI NASA textures as classic scripts so `gravity/index.html` opens offline and directly via `file://` in Safari without loading hangs |
| v5 | Expanded to a cohesive 40-landmark Planetary Atlas with search, 5 categories, World Tour, planetary graticule, great-circle flight distances, 4× lighter async-streamed textures, GPU instancing, single-pass optical bloom, and Smooth/HD performance mode |
| v6 | Native Android APK (`Terra-3D-Globe.apk`) with fullscreen hardware-accelerated WebView, smart Back navigation, custom adaptive orbital icon, and reproducible `android/` build project |
