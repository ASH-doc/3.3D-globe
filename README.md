# Terra 3D — Interactive Orbital Atlas

A rotating, Google Earth–style 3D Earth globe, satellite tile atlas, and world history explorer that runs directly in any modern browser. Open `gravity/index.html` by double-clicking it in Finder—there is nothing to install. Embedded NASA textures, Three.js, all 197 world capitals, and the bilateral history engine work 100% offline, while live high-resolution satellite image tiles stream automatically when online for crisp street-level zoom.

App #3 of **THE 50 Apps**.

## Android APK

A ready-to-install, signed Android package is included directly in the repository: **`Terra-3D-Globe.apk`** (~930 KB, `v2.0.0`, Android 7.0+ / API 24–35).

- **Install:** Download `Terra-3D-Globe.apk` onto your Android device, tap it to install (allow *Install unknown apps* if prompted), and launch **Terra 3D**.
- **Native Wrapper Features:** Fullscreen immersive edge-to-edge display, hardware-accelerated WebGL, live HTTPS satellite image tile streaming (with automatic offline NASA fallback), smooth orientation rotation without reload, smart Android Back button navigation (dismisses open atlas, detail, and History A↔B panels before exiting), and automatic WebGL pause when backgrounded.
- **Rebuild from Source:** All native Android source files (`AndroidManifest.xml`, `MainActivity.java`, adaptive icons, and `build-apk.sh`) live in `android/`.

## Controls

| Action | Mouse / Touch | Keyboard |
|--------|---------------|----------|
| Spin the globe | Drag (1 finger on touch) | — |
| Zoom in / out | Scroll wheel or pinch | — |
| Inspect a marker | Hover a glowing beacon (tooltip) | — |
| Focus & zoom to location | Click a beacon or list item | — |
| Aerial satellite zoom | Click focused beacon again or **Aerial Zoom** | — |
| Compare two cities' history | **History A↔B** dock / detail button | — |
| Previous / Next landmark | **‹** / **›** buttons | `←` / `→` |
| Pause / Resume Auto-Spin | **Auto-Spin** dock button | `Space` |
| Return to Overview | **Overview** / **×** button | `Esc` |

- **Google Earth–Style Quadtree Satellite Image Tiles:** Multi-resolution Web Mercator (`z = 2..13`) curved spherical tile patches stream high-resolution Esri World Imagery (with EOX Sentinel-2 Cloudless fallback) as you zoom in, paired with dynamic camera near/far planes, altitude-proportional pan/zoom, cloud fade-out near ground, and an LRU GPU cache with smooth fade-in.
- **All 197 Sovereign World Capitals + 20 Wonders (217 Destinations):** Complete coverage across Europe, Asia, Africa, the Americas, and Oceania with instant search (by city, country, hero, or museum), category tabs (*All*, *Capitals*, *Wonders*, *Nature*), and continent filters.
- **Rich Cultural Country Profiles:** Every destination includes a 3-tab profile covering **Culture & Living Heritage**, **National Heroes & Historical Icons**, and **Must-See Places & Flagship Museums**.
- **Google Maps–Style Bilateral Historical Chronicle (`A ↔ B`):** Pick any two cities on Earth (or click a famous historical pair like *Athens ↔ Tehran*, *Rome ↔ Cairo*, *Madrid ↔ Mexico City*, *London ↔ New Delhi*, or *Beijing ↔ Rome*) to view a glowing geodesic arc on the 3D globe alongside the most prominent historical event and what happened between their peoples across history.
- **High-Fidelity & 60 FPS Performance:** GPU-instanced beacons (5 draw calls for all 217 markers), single-pass optical bloom, zero `backdrop-filter` compositor stalls, toggleable **HD Tiles**, **City Lights**, **Grid**, 3 solar lighting modes (*Twilight*, *Night Glow*, *Daylight*), and **Perf: HD / Eco** with an automatic framerate guard.

## Version history

Each major stage of development is saved as its own commit and tagged (`v1` to `v7`). To browse or download an earlier version on GitHub, click the branch menu, open the **Tags** tab, and choose one.

| Version | What changed |
|---------|--------------|
| v1 | Initial modular 3D globe with custom day/night, city lights, clouds & atmosphere shaders, 12 featured locations, UnrealBloomPass, hover/click tooltips, and desktop/mobile responsive UI |
| v2 | Isolated all 3D globe files cleanly inside the dedicated `gravity/` folder |
| v3 | Consolidated styles, shaders, and globe logic into a single self-contained `gravity/index.html` |
| v4 | Bundled local Three.js, OrbitControls, and embedded data-URI NASA textures as classic scripts so `gravity/index.html` opens offline and directly via `file://` in Safari without loading hangs |
| v5 | Expanded to a cohesive 40-landmark Planetary Atlas with search, 5 categories, World Tour, planetary graticule, great-circle flight distances, 4× lighter async-streamed textures, GPU instancing, single-pass optical bloom, and Smooth/HD performance mode |
| v6 | Native Android APK (`Terra-3D-Globe.apk`) with fullscreen hardware-accelerated WebView, smart Back navigation, custom adaptive orbital icon, and reproducible `android/` build project |
| v7 | Major Google Earth–style upgrade: multi-resolution Web Mercator quadtree satellite image tiles (`z = 2..13`), all 197 world capitals + 20 wonders with Culture, Heroes, Must-See Places & Museums profiles, Google Maps–style Bilateral Historical Events (`A ↔ B`) explorer, higher fidelity 60fps rendering, and rebuilt `Terra-3D-Globe.apk` (`v2.0.0`) |
