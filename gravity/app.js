/*
 * Terra 3D — Interactive Orbital Globe
 * Classic (non-module) script: works when index.html is opened directly from Finder (file://)
 * as well as over http://. Depends only on local files in ./vendor:
 *   three.min.js (r147), OrbitControls.js, earth-textures.js (embedded data-URI textures)
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Loading screen + diagnostics (never leave the user stuck on a spinner)
  // ---------------------------------------------------------------------------
  var loadingScreen = document.getElementById('loading-screen');
  var loaderTitle = document.getElementById('loader-title');
  var loaderSubtitle = document.getElementById('loader-subtitle');
  var loaderRing = document.getElementById('loader-ring');
  var booted = false;

  function showFatal(title, detail) {
    if (booted) return;
    if (loaderRing) loaderRing.style.display = 'none';
    if (loaderTitle) loaderTitle.textContent = title;
    if (loaderSubtitle) loaderSubtitle.textContent = detail;
    if (loadingScreen) loadingScreen.classList.remove('is-loaded');
  }

  window.addEventListener('error', function (e) {
    var where = e && e.filename ? ' (' + String(e.filename).split('/').pop() + ':' + e.lineno + ')' : '';
    showFatal('The globe failed to start', ((e && e.message) || 'Unknown error') + where);
  });

  var watchdog = setTimeout(function () {
    showFatal(
      'The globe is taking too long to start',
      'WebGL did not render a frame within 12 seconds. Try enabling hardware acceleration or opening the page in another browser.'
    );
  }, 12000);

  if (typeof window.THREE === 'undefined') {
    showFatal('3D engine file missing', 'vendor/three.min.js could not be loaded. Keep the "vendor" folder next to index.html.');
    return;
  }
  if (typeof THREE.OrbitControls !== 'function') {
    showFatal('Controls file missing', 'vendor/OrbitControls.js could not be loaded. Keep the "vendor" folder next to index.html.');
    return;
  }

  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (err) {
      return false;
    }
  }
  if (!hasWebGL()) {
    showFatal('WebGL is not available', 'Your browser has WebGL disabled. In Safari, check Settings → Advanced / Feature Flags, or enable hardware acceleration.');
    return;
  }

  // ---------------------------------------------------------------------------
  // Data
  // ---------------------------------------------------------------------------
  var FEATURED_LOCATIONS = [
    { id: 'tokyo', name: 'Tokyo', country: 'Japan', category: 'Metropolis', lat: 35.6762, lng: 139.6503, utcOffset: 9, elevation: '40 m', highlight: 'Tokyo Bay & Shibuya', color: '#38bdf8',
      shortDesc: 'Luminous Pacific megacity blending serene lantern shrines with futuristic skylines.',
      description: 'Anchored along the curve of Tokyo Bay on Honshu Island, Greater Tokyo forms the largest urban illumination cluster on Earth—visible from low Earth orbit as a radiant web of rail corridors, coastal ports, and neon districts.' },
    { id: 'reykjavik', name: 'Reykjavik', country: 'Iceland', category: 'Horizon', lat: 64.1466, lng: -21.9426, utcOffset: 0, elevation: '15 m', highlight: 'Aurora Oval · 64°N', color: '#34d399',
      shortDesc: 'World’s northernmost sovereign capital powered by geothermal rifts beneath aurora skies.',
      description: 'Sitting on the Mid-Atlantic tectonic boundary just south of the Arctic Circle, Reykjavik pairs volcanic basalt peninsulas and steaming geothermal lagoons with front-row views of the aurora borealis.' },
    { id: 'paris', name: 'Paris', country: 'France', category: 'Metropolis', lat: 48.8566, lng: 2.3522, utcOffset: 1, elevation: '35 m', highlight: 'Seine Basin', color: '#fbbf24',
      shortDesc: 'The City of Light—radial Haussmann boulevards converging along the winding Seine.',
      description: 'From orbit at night, Paris reveals an iconic spiderweb of golden avenues radiating outward from the Arc de Triomphe and Île de la Cité across the sedimentary basin of northern France.' },
    { id: 'giza', name: 'Giza & Cairo', country: 'Egypt', category: 'Wonder', lat: 29.9792, lng: 31.1342, utcOffset: 2, elevation: '68 m', highlight: 'Nile Delta Apex', color: '#f59e0b',
      shortDesc: 'Ancient limestone pyramids standing where the emerald Nile opens into its desert delta.',
      description: 'Few sights from space rival the Nile at night: a ribbon of gold snaking through the dark Sahara before blossoming into a lotus-shaped delta right beside the 4,500-year-old Pyramids of Giza.' },
    { id: 'new-york', name: 'New York City', country: 'United States', category: 'Metropolis', lat: 40.7128, lng: -74.006, utcOffset: -5, elevation: '10 m', highlight: 'Hudson Estuary', color: '#60a5fa',
      shortDesc: 'Towering island archipelago anchoring the bright Northeast Atlantic corridor.',
      description: 'Framed by the Hudson estuary and Long Island Sound, Manhattan’s rectilinear grid and dense skyscrapers form the glowing centerpiece of North America’s BosWash megalopolis.' },
    { id: 'grand-canyon', name: 'Grand Canyon', country: 'United States', category: 'Wonder', lat: 36.1069, lng: -112.1129, utcOffset: -7, elevation: '2,100 m', highlight: 'Colorado Plateau', color: '#fb923c',
      shortDesc: 'Mile-deep crimson gorge carved across the Colorado Plateau over six million years.',
      description: 'Visible from orbit as a dramatic dendritic scar across northern Arizona, the Grand Canyon exposes nearly two billion years of layered geological history in terracotta cliffs and mesas.' },
    { id: 'machu-picchu', name: 'Machu Picchu', country: 'Peru', category: 'Wonder', lat: -13.1631, lng: -72.545, utcOffset: -5, elevation: '2,430 m', highlight: 'Eastern Andes', color: '#a78bfa',
      shortDesc: '15th-century Incan granite citadel perched where the Andes meet Amazon cloud forest.',
      description: 'Cradled above the hairpin bend of the Urubamba River between Andean peaks and misty tropical valleys, Machu Picchu aligns its astronomical stone temples with solstice sunrises.' },
    { id: 'rio', name: 'Rio de Janeiro', country: 'Brazil', category: 'Horizon', lat: -22.9068, lng: -43.1729, utcOffset: -3, elevation: '11 m', highlight: 'Guanabara Bay', color: '#2dd4bf',
      shortDesc: 'Granite monoliths, Atlantic surf crescents, and rainforest embracing Guanabara Bay.',
      description: 'Sculpted between Sugarloaf Mountain, Corcovado’s granite peak, and sweeping Atlantic beaches, Rio presents one of Earth’s most dramatic coastal topographies.' },
    { id: 'cape-town', name: 'Cape Town', country: 'South Africa', category: 'Horizon', lat: -33.9249, lng: 18.4241, utcOffset: 2, elevation: '25 m', highlight: 'Table Mountain', color: '#f472b6',
      shortDesc: 'Flat-topped sandstone amphitheater overlooking the meeting of two great ocean currents.',
      description: 'Guarded by the sheer cliffs of Table Mountain and the rugged Cape Peninsula, Cape Town marks Africa’s southwestern tip where cold Benguela waters mingle with warm Agulhas eddies.' },
    { id: 'taj-mahal', name: 'Agra & Taj Mahal', country: 'India', category: 'Wonder', lat: 27.1751, lng: 78.0421, utcOffset: 5.5, elevation: '171 m', highlight: 'Yamuna Plains', color: '#fcd34d',
      shortDesc: 'Ivory-white marble mausoleum gleaming on the Indo-Gangetic plain south of the Himalayas.',
      description: 'Set on the southern bank of the Yamuna River across the brightly lit northern Indian plains, the Taj Mahal’s Makrana marble shifts from rose dawn hues to silver under moonlight.' },
    { id: 'singapore', name: 'Singapore', country: 'Singapore', category: 'Metropolis', lat: 1.3521, lng: 103.8198, utcOffset: 8, elevation: '15 m', highlight: 'Equatorial Strait · 1°N', color: '#22d3ee',
      shortDesc: 'Biophilic equatorial island city-state at the crossroads of global maritime trade.',
      description: 'Just north of the Equator at the tip of the Malay Peninsula, Singapore glows with vertical sky-gardens, solar supertrees, and hundreds of vessels anchored across the Singapore Strait.' },
    { id: 'sydney', name: 'Sydney', country: 'Australia', category: 'Horizon', lat: -33.8688, lng: 151.2093, utcOffset: 10, elevation: '19 m', highlight: 'Port Jackson', color: '#818cf8',
      shortDesc: 'Sun-drenched harbor crowned by sculptural white sails on the Tasman Sea.',
      description: 'Built around one of the world’s deepest natural harbors, Sydney stretches from golden Tasman surf beaches inland toward the eucalyptus-hazed cliffs of the Blue Mountains.' }
  ];

  function formatCoordinates(lat, lng) {
    return Math.abs(lat).toFixed(2) + '° ' + (lat >= 0 ? 'N' : 'S') + ', ' + Math.abs(lng).toFixed(2) + '° ' + (lng >= 0 ? 'E' : 'W');
  }

  function formatLocalTime(utcOffset) {
    var now = new Date();
    var utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
    var local = new Date(utcMs + utcOffset * 3600000);
    var hh = String(local.getHours()).padStart(2, '0');
    var mm = String(local.getMinutes()).padStart(2, '0');
    var sign = utcOffset >= 0 ? '+' : '-';
    var abs = Math.abs(utcOffset);
    var h = Math.floor(abs);
    var m = Math.round((abs - h) * 60);
    return hh + ':' + mm + ' UTC' + sign + h + (m > 0 ? ':' + String(m).padStart(2, '0') : '');
  }

  var DEG2RAD = Math.PI / 180;

  /** Geographic → Cartesian, aligned with THREE.SphereGeometry equirectangular UVs. */
  function latLngToVector3(lat, lng, radius) {
    var phi = (90 - lat) * DEG2RAD;
    var theta = (lng + 180) * DEG2RAD;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  // ---------------------------------------------------------------------------
  // Textures: instant procedural fallback, then embedded NASA maps (data URIs)
  // ---------------------------------------------------------------------------
  var CONTINENTS = [
    [[-168, 65], [-140, 70], [-110, 73], [-80, 70], [-62, 58], [-55, 48], [-70, 42], [-81, 25], [-97, 26], [-90, 18], [-79, 9], [-85, 11], [-105, 20], [-117, 32], [-124, 48], [-145, 60]],
    [[-52, 60], [-42, 60], [-20, 70], [-18, 81], [-55, 82], [-70, 76]],
    [[-79, 9], [-62, 10], [-50, 0], [-35, -6], [-39, -18], [-48, -28], [-65, -42], [-68, -54], [-75, -50], [-71, -30], [-70, -18], [-81, -5]],
    [[-10, 36], [-9, 43], [-4, 48], [5, 53], [10, 58], [18, 69], [32, 70], [45, 66], [55, 60], [42, 45], [28, 41], [23, 37], [15, 38], [3, 42], [-5, 36]],
    [[-6, 50], [2, 51], [-2, 58], [-7, 57]],
    [[-17, 15], [-13, 28], [-5, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [35, -24], [27, -33], [18, -34], [12, -17], [9, 4], [-8, 5]],
    [[44, -25], [47, -25], [50, -13], [46, -15]],
    [[32, 31], [36, 37], [42, 42], [55, 60], [75, 72], [115, 73], [140, 70], [170, 66], [160, 55], [142, 50], [132, 42], [122, 38], [121, 23], [108, 16], [104, 1], [98, 16], [88, 22], [78, 8], [68, 23], [58, 25], [55, 22], [44, 13], [35, 28]],
    [[130, 31], [136, 34], [141, 41], [145, 44], [140, 43], [135, 36]],
    [[96, 5], [106, -6], [116, -8], [120, -2], [116, 6], [109, 2]],
    [[114, -22], [115, -34], [131, -32], [138, -35], [147, -38], [153, -28], [145, -15], [142, -11], [136, -12], [129, -14], [122, -18]],
    [[-180, -89], [-180, -72], [-120, -73], [-62, -64], [-55, -74], [0, -70], [70, -68], [140, -66], [170, -72], [180, -75], [180, -89]]
  ];

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function createFallbackTextures() {
    var W = 1024, H = 512;
    var toXY = function (lng, lat) { return [((lng + 180) / 360) * W, ((90 - lat) / 180) * H]; };

    var day = makeCanvas(W, H), d = day.getContext('2d');
    var water = makeCanvas(W, H), s = water.getContext('2d');
    d.fillStyle = '#0a2346'; d.fillRect(0, 0, W, H);
    s.fillStyle = '#ffffff'; s.fillRect(0, 0, W, H);
    d.fillStyle = '#4f6b3c'; s.fillStyle = '#000000';
    CONTINENTS.forEach(function (poly) {
      d.beginPath(); s.beginPath();
      poly.forEach(function (p, i) {
        var xy = toXY(p[0], p[1]);
        if (i === 0) { d.moveTo(xy[0], xy[1]); s.moveTo(xy[0], xy[1]); } else { d.lineTo(xy[0], xy[1]); s.lineTo(xy[0], xy[1]); }
      });
      d.closePath(); d.fill(); s.closePath(); s.fill();
    });

    var lights = makeCanvas(8, 4), l = lights.getContext('2d');
    l.fillStyle = '#000000'; l.fillRect(0, 0, 8, 4);
    var topo = makeCanvas(8, 4), t = topo.getContext('2d');
    t.fillStyle = '#000000'; t.fillRect(0, 0, 8, 4);
    var clouds = makeCanvas(8, 4), c = clouds.getContext('2d');
    c.fillStyle = '#000000'; c.fillRect(0, 0, 8, 4);

    return {
      day: new THREE.CanvasTexture(day),
      water: new THREE.CanvasTexture(water),
      lights: new THREE.CanvasTexture(lights),
      topo: new THREE.CanvasTexture(topo),
      clouds: new THREE.CanvasTexture(clouds)
    };
  }

  function loadEmbeddedTexture(key, anisotropy, onLoad) {
    var src = window.TERRA_TEXTURES && window.TERRA_TEXTURES[key];
    if (!src) return;
    new THREE.TextureLoader().load(
      src,
      function (tex) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.anisotropy = anisotropy;
        onLoad(tex);
      },
      undefined,
      function () { /* keep fallback */ }
    );
  }

  // ---------------------------------------------------------------------------
  // Shaders (gamma-space workflow: textures and output are both untouched sRGB)
  // ---------------------------------------------------------------------------
  var EARTH_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vEast;',
    'varying vec3 vNorth;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vUv = uv;',
    '  vec3 n = normalize(normal);',
    '  vec3 east = cross(vec3(0.0, 1.0, 0.0), n);',
    '  east = length(east) > 0.0001 ? normalize(east) : vec3(1.0, 0.0, 0.0);',
    '  vec3 north = normalize(cross(n, east));',
    '  mat3 m = mat3(modelMatrix);',
    '  vNormal = normalize(m * n);',
    '  vEast = normalize(m * east);',
    '  vNorth = normalize(m * north);',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var EARTH_FRAG = [
    'uniform sampler2D uDay;',
    'uniform sampler2D uLights;',
    'uniform sampler2D uWater;',
    'uniform sampler2D uTopo;',
    'uniform vec3 uSun;',
    'uniform float uCityLights;',
    'uniform float uBump;',
    'uniform vec2 uTexel;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vEast;',
    'varying vec3 vNorth;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 L = normalize(uSun);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    // Terrain relief from topology height map (finite differences, no derivatives extension needed)
    '  float hC = texture2D(uTopo, vUv).r;',
    '  float hE = texture2D(uTopo, vUv + vec2(uTexel.x, 0.0)).r;',
    '  float hN = texture2D(uTopo, vUv + vec2(0.0, uTexel.y)).r;',
    '  vec3 N = normalize(n - uBump * ((hE - hC) * normalize(vEast) + (hN - hC) * normalize(vNorth)));',
    '  float sunDot = dot(n, L);',
    '  float dayMix = smoothstep(-0.12, 0.22, sunDot);',
    '  float diffuse = max(dot(N, L), 0.0001);',
    '  vec3 albedo = texture2D(uDay, vUv).rgb;',
    '  float water = texture2D(uWater, vUv).r;',
    '  vec3 dayCol = albedo * (0.24 + 0.92 * pow(diffuse, 0.8));',
    '  vec3 H = normalize(L + V + vec3(0.0001));',
    '  float spec = pow(max(dot(n, H), 0.0001), 60.0) * water * smoothstep(-0.02, 0.22, sunDot);',
    '  dayCol += vec3(0.55, 0.66, 0.78) * spec * 0.55;',
    '  vec3 nightCol = albedo * vec3(0.10, 0.13, 0.22) + vec3(0.004, 0.010, 0.028);',
    '  vec3 color = mix(nightCol, dayCol, dayMix);',
    '  float twilight = exp(-pow((sunDot + 0.02) * 6.0, 2.0));',
    '  color += vec3(0.55, 0.24, 0.08) * twilight * 0.16;',
    '  float lights = texture2D(uLights, vUv).r;',
    '  float nightMask = 1.0 - smoothstep(-0.18, 0.08, sunDot);',
    '  color += vec3(1.0, 0.74, 0.40) * pow(max(lights, 0.0001), 1.15) * 1.25 * nightMask * uCityLights;',
    '  float fres = pow(clamp(1.0 - dot(n, V), 0.0001, 1.0), 3.0);',
    '  vec3 rim = mix(vec3(0.05, 0.12, 0.28), vec3(0.32, 0.62, 1.0), smoothstep(-0.4, 0.5, sunDot));',
    '  color += rim * fres * 0.55;',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  var CLOUDS_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  vUv = uv;',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
    '}'
  ].join('\n');

  var CLOUDS_FRAG = [
    'uniform sampler2D uClouds;',
    'uniform vec3 uSun;',
    'uniform float uOpacity;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'void main() {',
    '  float density = texture2D(uClouds, vUv).r;',
    '  float sunDot = dot(normalize(vNormal), normalize(uSun));',
    '  float day = smoothstep(-0.2, 0.3, sunDot);',
    '  float sunset = exp(-pow((sunDot + 0.03) * 5.5, 2.0));',
    '  vec3 col = mix(vec3(0.06, 0.09, 0.16), vec3(0.96, 0.98, 1.0), day) + vec3(0.9, 0.45, 0.2) * sunset * 0.3;',
    '  gl_FragColor = vec4(col, density * uOpacity * mix(0.12, 1.0, day));',
    '}'
  ].join('\n');

  var ATMO_VERT = [
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var ATMO_FRAG = [
    'uniform vec3 uSun;',
    'uniform float uIntensity;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 v = normalize(cameraPosition - vWorldPos);',
    '  float rim = clamp(-dot(n, v) * 1.7, 0.0, 1.0);',
    '  float glow = pow(max(rim, 0.0001), 2.6) * step(0.001, rim);',
    '  float sunF = smoothstep(-0.55, 0.65, dot(n, normalize(uSun)));',
    '  vec3 c = mix(vec3(0.05, 0.13, 0.32), vec3(0.28, 0.62, 1.0), sunF);',
    '  gl_FragColor = vec4(c * glow * uIntensity, glow * uIntensity);',
    '}'
  ].join('\n');

  var STAR_VERT = [
    'attribute float aSize;',
    'attribute float aPhase;',
    'attribute vec3 aColor;',
    'uniform float uTime;',
    'uniform float uPixelRatio;',
    'varying vec3 vColor;',
    'varying float vTwinkle;',
    'void main() {',
    '  vColor = aColor;',
    '  vTwinkle = 0.75 + 0.25 * sin(uTime * 1.3 + aPhase);',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = aSize * uPixelRatio * (55.0 / -mv.z);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var STAR_FRAG = [
    'varying vec3 vColor;',
    'varying float vTwinkle;',
    'void main() {',
    '  float d = length(gl_PointCoord - vec2(0.5));',
    '  if (d > 0.5) discard;',
    '  gl_FragColor = vec4(vColor * vTwinkle, smoothstep(0.5, 0.05, d));',
    '}'
  ].join('\n');

  var QUAD_VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  var BLUR_FRAG = [
    'uniform sampler2D tInput;',
    'uniform vec2 uDir;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec4 c = texture2D(tInput, vUv) * 0.2270270270;',
    '  c += texture2D(tInput, vUv + uDir * 1.3846153846) * 0.3162162162;',
    '  c += texture2D(tInput, vUv - uDir * 1.3846153846) * 0.3162162162;',
    '  c += texture2D(tInput, vUv + uDir * 3.2307692308) * 0.0702702703;',
    '  c += texture2D(tInput, vUv - uDir * 3.2307692308) * 0.0702702703;',
    '  gl_FragColor = c;',
    '}'
  ].join('\n');

  var COMPOSITE_FRAG = [
    'uniform sampler2D tBloomA;',
    'uniform sampler2D tBloomB;',
    'uniform float uStrength;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 c = texture2D(tBloomA, vUv).rgb * 0.9 + texture2D(tBloomB, vUv).rgb * 1.3;',
    '  gl_FragColor = vec4(c * uStrength, 1.0);',
    '}'
  ].join('\n');

  // ---------------------------------------------------------------------------
  // App
  // ---------------------------------------------------------------------------
  function start() {
    var GLOBE_RADIUS = 2.0;
    var AUTO_ROTATE_SPEED = 0.085;
    var IDLE_RESUME_MS = 2200;
    var BLOOM_LAYER = 1;
    var OCCLUDER_LAYER = 2;

    var $ = function (id) { return document.getElementById(id); };
    var canvasContainer = $('canvas-container');
    var statusDot = $('status-dot');
    var statusText = $('status-text');
    var locationsPanel = $('locations-panel');
    var locationsListEl = $('locations-list');
    var locationsCountEl = $('locations-count');
    var filterTabs = Array.prototype.slice.call(document.querySelectorAll('.filter-tab'));
    var mobileChipsEl = $('mobile-chips');
    var btnToggleDrawer = $('btn-toggle-drawer');
    var detailPanel = $('detail-panel');
    var detailCategory = $('detail-category');
    var detailCountry = $('detail-country');
    var detailName = $('detail-name');
    var detailShort = $('detail-short');
    var detailDescription = $('detail-description');
    var detailCoords = $('detail-coords');
    var detailTime = $('detail-time');
    var detailElevation = $('detail-elevation');
    var detailHighlight = $('detail-highlight');
    var btnCloseDetail = $('btn-close-detail');
    var btnPrevLoc = $('btn-prev-loc');
    var btnNextLoc = $('btn-next-loc');
    var btnZoomToggle = $('btn-zoom-toggle');
    var zoomToggleLabel = $('zoom-toggle-label');
    var tooltipEl = $('globe-tooltip');
    var tooltipDot = $('tooltip-dot');
    var tooltipCountry = $('tooltip-country');
    var tooltipName = $('tooltip-name');
    var tooltipDesc = $('tooltip-desc');
    var interactionHint = $('interaction-hint');
    var btnAutoRotate = $('btn-autorotate');
    var btnCityLights = $('btn-citylights');
    var btnSunMode = $('btn-sunmode');
    var sunModeLabel = $('sunmode-label');
    var btnReset = $('btn-reset');

    var state = {
      autoRotateEnabled: true,
      cityLightsEnabled: true,
      cityLightsValue: 1,
      sunModeIndex: 0,
      activeFilter: 'all',
      hoveredLocation: null,
      selectedLocation: null,
      isCloseZoom: false,
      isPointerDown: false,
      lastInteractionTime: -Infinity,
      spinSpeed: AUTO_ROTATE_SPEED,
      mobileDrawerOpen: false
    };

    var SUN_MODES = [
      { name: 'Twilight', mode: 'twilight' },
      { name: 'Night Glow', mode: 'night' },
      { name: 'Daylight', mode: 'day' }
    ];

    var isMobile = function () { return window.innerWidth <= 768; };

    // --- Renderer / scene / camera ---
    var renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    var pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    canvasContainer.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
    });

    var scene = new THREE.Scene();
    var SPACE_COLOR = new THREE.Color('#030712');
    scene.background = SPACE_COLOR;

    var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 240);
    camera.layers.enable(BLOOM_LAYER);

    var overviewDistance = function () { return isMobile() ? 7.15 : 6.15; };
    var focusDistance = function (closer) {
      if (closer) return isMobile() ? 3.35 : 2.98;
      return isMobile() ? 4.35 : 3.78;
    };

    camera.position.copy(latLngToVector3(22, 14, 1).normalize()).multiplyScalar(overviewDistance());

    var targetSun = latLngToVector3(20, -48, 1).normalize();
    var currentSun = targetSun.clone();

    // --- Starfield ---
    var starCount = 2500;
    var starGeo = new THREE.BufferGeometry();
    var sPos = new Float32Array(starCount * 3);
    var sCol = new Float32Array(starCount * 3);
    var sSize = new Float32Array(starCount);
    var sPhase = new Float32Array(starCount);
    var palette = [new THREE.Color('#dbeafe'), new THREE.Color('#f8fafc'), new THREE.Color('#fef3c7'), new THREE.Color('#bae6fd')];
    for (var i = 0; i < starCount; i++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var r = 52 + Math.random() * 68;
      sPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      sPos[i * 3 + 1] = r * Math.cos(phi);
      sPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      var pc = palette[Math.floor(Math.random() * palette.length)];
      var b = 0.35 + Math.pow(Math.random(), 2.2) * 0.6;
      sCol[i * 3] = pc.r * b;
      sCol[i * 3 + 1] = pc.g * b;
      sCol[i * 3 + 2] = pc.b * b;
      sSize[i] = 0.9 + Math.pow(Math.random(), 3) * 2.4;
      sPhase[i] = Math.random() * Math.PI * 2;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
    var starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio } }
    });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // --- Earth ---
    var globe = new THREE.Group();
    scene.add(globe);

    var anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    var fallback = createFallbackTextures();

    var earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDay: { value: fallback.day },
        uLights: { value: fallback.lights },
        uWater: { value: fallback.water },
        uTopo: { value: fallback.topo },
        uSun: { value: currentSun.clone() },
        uCityLights: { value: 1 },
        uBump: { value: 2.2 },
        uTexel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) }
      }
    });
    var earth = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 128, 96), earthMat);
    globe.add(earth);

    var cloudsMat = new THREE.ShaderMaterial({
      vertexShader: CLOUDS_VERT,
      fragmentShader: CLOUDS_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: { uClouds: { value: fallback.clouds }, uSun: { value: currentSun.clone() }, uOpacity: { value: 0.75 } }
    });
    var clouds = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 96, 72), cloudsMat);
    globe.add(clouds);

    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT,
      fragmentShader: ATMO_FRAG,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uSun: { value: currentSun.clone() }, uIntensity: { value: 0.85 } }
    });
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.135, 64, 48), atmoMat));

    // Black occluder sphere used only in the bloom pass, so markers behind Earth don't glow through it
    var occluder = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.001, 64, 48), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    occluder.layers.set(OCCLUDER_LAYER);
    globe.add(occluder);

    // Swap in high-res embedded textures as they decode
    loadEmbeddedTexture('day', anisotropy, function (t) { earthMat.uniforms.uDay.value = t; });
    loadEmbeddedTexture('lights', anisotropy, function (t) { earthMat.uniforms.uLights.value = t; });
    loadEmbeddedTexture('water', anisotropy, function (t) { earthMat.uniforms.uWater.value = t; });
    loadEmbeddedTexture('topo', anisotropy, function (t) {
      earthMat.uniforms.uTopo.value = t;
      if (t.image && t.image.width) earthMat.uniforms.uTexel.value.set(1 / t.image.width, 1 / t.image.height);
    });
    loadEmbeddedTexture('clouds', anisotropy, function (t) { cloudsMat.uniforms.uClouds.value = t; });

    // --- Markers ---
    var markers = createMarkers();
    globe.add(markers.group);

    function createGlowTexture() {
      var size = 128;
      var c = makeCanvas(size, size);
      var ctx = c.getContext('2d');
      var g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.22, 'rgba(255,255,255,0.6)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      return new THREE.CanvasTexture(c);
    }

    function createMarkers() {
      var UP = new THREE.Vector3(0, 1, 0);
      var WHITE = new THREE.Color('#ffffff');
      var group = new THREE.Group();
      var hitTargets = [];
      var entries = {};
      var glowTex = createGlowTexture();
      var R = GLOBE_RADIUS;

      var padGeo = new THREE.CircleGeometry(R * 0.011, 24);
      padGeo.rotateX(-Math.PI / 2);
      var ringGeo = new THREE.RingGeometry(R * 0.014, R * 0.021, 36);
      ringGeo.rotateX(-Math.PI / 2);
      var stemH = R * 0.055;
      var stemGeo = new THREE.CylinderGeometry(R * 0.0022, R * 0.0008, stemH, 8);
      stemGeo.translate(0, stemH / 2, 0);
      var coreGeo = new THREE.SphereGeometry(R * 0.0135, 20, 16);
      var hitGeo = new THREE.SphereGeometry(R * 0.07, 12, 10);

      FEATURED_LOCATIONS.forEach(function (loc, index) {
        var surfacePos = latLngToVector3(loc.lat, loc.lng, R * 1.003);
        var normal = surfacePos.clone().normalize();
        var anchor = new THREE.Group();
        anchor.position.copy(surfacePos);
        anchor.quaternion.setFromUnitVectors(UP, normal);
        var baseColor = new THREE.Color(loc.color);

        var pad = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.9, depthWrite: false }));
        pad.position.y = 0.002;
        pad.layers.set(BLOOM_LAYER);
        anchor.add(pad);

        var ringMat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.75, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        var ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.003;
        ring.layers.set(BLOOM_LAYER);
        anchor.add(ring);

        var ring2Mat = new THREE.MeshBasicMaterial({ color: baseColor.clone().lerp(WHITE, 0.45), transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        var ring2 = new THREE.Mesh(ringGeo, ring2Mat);
        ring2.position.y = 0.004;
        ring2.layers.set(BLOOM_LAYER);
        anchor.add(ring2);

        var stemMat = new THREE.MeshBasicMaterial({ color: baseColor, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
        var stem = new THREE.Mesh(stemGeo, stemMat);
        stem.layers.set(BLOOM_LAYER);
        anchor.add(stem);

        var coreMat = new THREE.MeshBasicMaterial({ color: baseColor.clone().lerp(WHITE, 0.35) });
        var core = new THREE.Mesh(coreGeo, coreMat);
        core.position.y = stemH;
        core.layers.set(BLOOM_LAYER);
        anchor.add(core);

        var haloMat = new THREE.SpriteMaterial({ map: glowTex, color: baseColor, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
        var halo = new THREE.Sprite(haloMat);
        var haloScale = R * 0.095;
        halo.position.y = stemH;
        halo.scale.set(haloScale, haloScale, 1);
        anchor.add(halo);

        var hit = new THREE.Mesh(hitGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
        hit.position.y = stemH * 0.65;
        hit.userData.location = loc;
        anchor.add(hit);
        hitTargets.push(hit);

        group.add(anchor);
        entries[loc.id] = {
          normal: normal, surfacePos: surfacePos, baseColor: baseColor, stemH: stemH, haloScale: haloScale,
          ring: ring, ringMat: ringMat, ring2: ring2, ring2Mat: ring2Mat, stem: stem, stemMat: stemMat,
          core: core, coreMat: coreMat, halo: halo, haloMat: haloMat, phase: index * 0.72, emphasis: 0
        };
      });

      var arc = null;
      var arcProgress = 1;

      function clearArc() {
        if (!arc) return;
        group.remove(arc);
        arc.geometry.dispose();
        arc.material.dispose();
        arc = null;
      }

      function showArc(fromLoc, toLoc) {
        clearArc();
        if (!fromLoc || !toLoc || fromLoc.id === toLoc.id) return;
        var a = latLngToVector3(fromLoc.lat, fromLoc.lng, 1).normalize();
        var bb = latLngToVector3(toLoc.lat, toLoc.lng, 1).normalize();
        var angle = a.angleTo(bb);
        if (angle < 0.02) return;
        var axis = new THREE.Vector3().crossVectors(a, bb);
        if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0); else axis.normalize();
        var lift = R * (0.06 + 0.24 * (angle / Math.PI));
        var q = new THREE.Quaternion();
        var pts = [];
        for (var s = 0; s <= 72; s++) {
          var t = s / 72;
          q.setFromAxisAngle(axis, angle * t);
          pts.push(a.clone().applyQuaternion(q).multiplyScalar(R * 1.006 + Math.sin(Math.PI * t) * lift));
        }
        var geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, R * 0.0028, 6, false);
        var mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(toLoc.color).lerp(WHITE, 0.35), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
        arc = new THREE.Mesh(geo, mat);
        arc.layers.set(BLOOM_LAYER);
        geo.setDrawRange(0, 0);
        arcProgress = 0;
        group.add(arc);
      }

      function update(time, dt, hoveredId, selectedId) {
        Object.keys(entries).forEach(function (id) {
          var e = entries[id];
          var selected = id === selectedId;
          var target = selected ? 1 : id === hoveredId ? 0.6 : 0;
          e.emphasis += (target - e.emphasis) * Math.min(1, dt * 10);
          var k = e.emphasis;

          var speed = selected ? 1.55 : 0.85;
          var cyc = (((time * speed + e.phase) % 1) + 1) % 1;
          var rs = 1 + cyc * (1.55 + k * 1.45);
          e.ring.scale.set(rs, 1, rs);
          e.ringMat.opacity = (1 - cyc) * (0.58 + k * 0.36);

          if (k > 0.02) {
            var cyc2 = (((time * speed + e.phase + 0.5) % 1) + 1) % 1;
            var rs2 = 1 + cyc2 * (2.1 + k * 1.2);
            e.ring2.scale.set(rs2, 1, rs2);
            e.ring2Mat.opacity = (1 - cyc2) * 0.75 * k;
          } else {
            e.ring2Mat.opacity = 0;
          }

          var sy = 1 + k * 0.52;
          e.stem.scale.set(1 + k * 0.35, sy, 1 + k * 0.35);
          e.stemMat.opacity = 0.65 + k * 0.33;

          var orbY = e.stemH * sy;
          var pulse = 1 + 0.08 * Math.sin(time * 3.2 + e.phase);
          e.core.position.y = orbY;
          e.core.scale.setScalar((1 + k * 0.42) * pulse);
          e.coreMat.color.copy(e.baseColor).lerp(WHITE, 0.3 + k * 0.4);

          e.halo.position.y = orbY;
          var hs = e.haloScale * (1 + k * 0.65) * pulse;
          e.halo.scale.set(hs, hs, 1);
          e.haloMat.opacity = 0.55 + k * 0.35;
        });

        if (arc && arcProgress < 1) {
          arcProgress = Math.min(1, arcProgress + dt * 1.45);
          var eased = 1 - Math.pow(1 - arcProgress, 3);
          var total = arc.geometry.index ? arc.geometry.index.count : 0;
          arc.geometry.setDrawRange(0, Math.floor((total * eased) / 3) * 3);
        }
      }

      return {
        group: group,
        hitTargets: hitTargets,
        update: update,
        showArc: showArc,
        clearArc: clearArc,
        get: function (id) { return entries[id] || null; }
      };
    }

    // --- Gentle selective bloom (markers + arc only), self-contained ---
    var bloom = createBloom();

    function createBloom() {
      try {
        var rtOpts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
        var rtA = new THREE.WebGLRenderTarget(2, 2, rtOpts);
        var rtB = new THREE.WebGLRenderTarget(2, 2, rtOpts);
        var rtC = new THREE.WebGLRenderTarget(2, 2, rtOpts);
        var rtD = new THREE.WebGLRenderTarget(2, 2, rtOpts);
        rtB.depthBuffer = false;
        rtC.depthBuffer = false;
        rtD.depthBuffer = false;

        var quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        var quadScene = new THREE.Scene();
        var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
        quad.frustumCulled = false;
        quadScene.add(quad);

        var blurMat = new THREE.ShaderMaterial({
          vertexShader: QUAD_VERT,
          fragmentShader: BLUR_FRAG,
          depthTest: false,
          depthWrite: false,
          uniforms: { tInput: { value: null }, uDir: { value: new THREE.Vector2() } }
        });
        var compMat = new THREE.ShaderMaterial({
          vertexShader: QUAD_VERT,
          fragmentShader: COMPOSITE_FRAG,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthTest: false,
          depthWrite: false,
          uniforms: { tBloomA: { value: rtA.texture }, tBloomB: { value: rtD.texture }, uStrength: { value: 1.15 } }
        });

        var black = new THREE.Color(0x000000);
        var prevClear = new THREE.Color();

        function setSize(w, h) {
          var hw = Math.max(2, Math.floor((w * pixelRatio) / 2));
          var hh = Math.max(2, Math.floor((h * pixelRatio) / 2));
          rtA.setSize(hw, hh);
          rtB.setSize(hw, hh);
          rtC.setSize(Math.max(2, hw >> 1), Math.max(2, hh >> 1));
          rtD.setSize(Math.max(2, hw >> 1), Math.max(2, hh >> 1));
        }

        function blur(src, dst, dx, dy) {
          quad.material = blurMat;
          blurMat.uniforms.tInput.value = src.texture;
          blurMat.uniforms.uDir.value.set(dx / src.width, dy / src.height);
          renderer.setRenderTarget(dst);
          renderer.render(quadScene, quadCam);
        }

        function render() {
          var mask = camera.layers.mask;
          var bg = scene.background;
          renderer.getClearColor(prevClear);
          var prevAlpha = renderer.getClearAlpha();

          // 1) Glow sources only (with Earth as a black occluder) at half resolution
          scene.background = null;
          renderer.setClearColor(black, 1);
          camera.layers.set(BLOOM_LAYER);
          camera.layers.enable(OCCLUDER_LAYER);
          renderer.setRenderTarget(rtA);
          renderer.clear();
          renderer.render(scene, camera);
          camera.layers.mask = mask;
          scene.background = bg;

          // 2) Blur at half and quarter resolution
          blur(rtA, rtB, 1.2, 0);
          blur(rtB, rtA, 0, 1.2);
          blur(rtA, rtC, 1.6, 0);
          blur(rtC, rtD, 0, 1.6);
          blur(rtD, rtC, 2.4, 0);
          blur(rtC, rtD, 0, 2.4);

          renderer.setRenderTarget(null);
          renderer.setClearColor(prevClear, prevAlpha);

          // 3) Main scene
          renderer.render(scene, camera);

          // 4) Additive composite on top
          renderer.autoClear = false;
          quad.material = compMat;
          renderer.render(quadScene, quadCam);
          renderer.autoClear = true;
        }

        setSize(window.innerWidth, window.innerHeight);
        return { render: render, setSize: setSize };
      } catch (err) {
        console.warn('Bloom disabled:', err);
        return null;
      }
    }

    // --- Controls ---
    var controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.78;
    controls.minDistance = 2.65;
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.16;
    controls.maxPolarAngle = Math.PI - 0.16;
    controls.target.set(0, 0, 0);
    controls.update();

    // --- Camera flight (great-circle arc with altitude bump) ---
    var flight = {
      active: false, elapsed: 0, duration: 1.15,
      startDir: new THREE.Vector3(), targetDir: new THREE.Vector3(),
      startDist: 6, targetDist: 4, angle: 0, lift: 0
    };
    var fAxis = new THREE.Vector3();
    var fQuat = new THREE.Quaternion();
    var fDir = new THREE.Vector3();

    function flushInertia() {
      var d = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = d;
    }

    function flyTo(dir, dist, duration) {
      flushInertia();
      flight.startDir.copy(camera.position).normalize();
      flight.targetDir.copy(dir).normalize();
      flight.startDist = camera.position.length();
      flight.targetDist = dist;
      flight.angle = flight.startDir.angleTo(flight.targetDir);
      flight.lift = flight.angle > 0.75 ? Math.min(1.35, (flight.angle / Math.PI) * 1.4) : 0;
      flight.duration = THREE.MathUtils.clamp((duration || 1.15) + flight.angle * 0.18, 0.85, 1.65);
      flight.elapsed = 0;
      flight.active = true;
    }

    function easeInOutCubic(t) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function updateFlight(dt) {
      flight.elapsed += dt;
      var raw = Math.min(1, flight.elapsed / flight.duration);
      var t = easeInOutCubic(raw);
      if (flight.angle < 1e-4) {
        fDir.copy(flight.targetDir);
      } else {
        fAxis.crossVectors(flight.startDir, flight.targetDir);
        if (fAxis.lengthSq() < 1e-6) {
          fAxis.set(0, 1, 0);
          if (Math.abs(flight.startDir.y) > 0.9) fAxis.set(1, 0, 0);
          fAxis.crossVectors(flight.startDir, fAxis).normalize();
        } else {
          fAxis.normalize();
        }
        fQuat.setFromAxisAngle(fAxis, flight.angle * t);
        fDir.copy(flight.startDir).applyQuaternion(fQuat).normalize();
      }
      var dist = THREE.MathUtils.lerp(flight.startDist, flight.targetDist, t) + Math.sin(Math.PI * t) * flight.lift;
      camera.position.copy(fDir).multiplyScalar(dist);
      controls.update();
      if (raw >= 1) flight.active = false;
    }

    function framedDirection(loc) {
      var lat = THREE.MathUtils.clamp(loc.lat + (isMobile() ? -9 : 0), -80, 80);
      return latLngToVector3(lat, loc.lng, 1).normalize();
    }

    // --- Picking / pointer ---
    var raycaster = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var down = { x: 0, y: 0, time: 0, moved: false };
    var camToMarker = new THREE.Vector3();
    var projVec = new THREE.Vector3();

    function dismissHint() {
      if (interactionHint) interactionHint.classList.add('is-faded');
    }

    function isFrontFacing(entry, threshold) {
      camToMarker.copy(camera.position).sub(entry.surfacePos).normalize();
      return entry.normal.dot(camToMarker) > threshold;
    }

    function pick(clientX, clientY) {
      var rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      var hits = raycaster.intersectObjects(markers.hitTargets, false);
      for (var h = 0; h < hits.length; h++) {
        var loc = hits[h].object.userData.location;
        var entry = markers.get(loc.id);
        if (entry && isFrontFacing(entry, 0.1)) return loc;
      }
      return null;
    }

    renderer.domElement.addEventListener('pointerdown', function (e) {
      state.isPointerDown = true;
      state.lastInteractionTime = performance.now();
      flight.active = false;
      down.x = e.clientX;
      down.y = e.clientY;
      down.time = performance.now();
      down.moved = false;
      canvasContainer.classList.add('is-dragging');
      dismissHint();
      if (state.mobileDrawerOpen) setDrawer(false);
    });

    window.addEventListener('pointermove', function (e) {
      if (state.isPointerDown) {
        var dx = e.clientX - down.x;
        var dy = e.clientY - down.y;
        if (dx * dx + dy * dy > 36) down.moved = true;
        state.lastInteractionTime = performance.now();
        return;
      }
      if (e.pointerType === 'touch') return;
      if (e.target === renderer.domElement) {
        var hovered = pick(e.clientX, e.clientY);
        state.hoveredLocation = hovered;
        canvasContainer.classList.toggle('is-pointer', !!hovered);
      } else if (!e.target.closest || !e.target.closest('.location-item')) {
        state.hoveredLocation = null;
        canvasContainer.classList.remove('is-pointer');
      }
    });

    window.addEventListener('pointerup', function (e) {
      if (!state.isPointerDown) return;
      state.isPointerDown = false;
      state.lastInteractionTime = performance.now();
      canvasContainer.classList.remove('is-dragging');
      var quick = performance.now() - down.time < 450;
      if (!down.moved && quick && e.target === renderer.domElement) {
        var loc = pick(e.clientX, e.clientY);
        if (loc) {
          if (state.selectedLocation && state.selectedLocation.id === loc.id) toggleCloser();
          else selectLocation(loc);
        }
      }
    });

    window.addEventListener('pointercancel', function () {
      state.isPointerDown = false;
      canvasContainer.classList.remove('is-dragging');
    });

    renderer.domElement.addEventListener('wheel', function () {
      flight.active = false;
      state.lastInteractionTime = performance.now();
      dismissHint();
    }, { passive: true });

    // --- UI: list, chips, details ---
    function filtered() {
      if (state.activeFilter === 'all') return FEATURED_LOCATIONS;
      return FEATURED_LOCATIONS.filter(function (l) { return l.category === state.activeFilter; });
    }

    function el(tag, className, text) {
      var n = document.createElement(tag);
      if (className) n.className = className;
      if (text !== undefined) n.textContent = text;
      return n;
    }

    function renderList() {
      var list = filtered();
      locationsCountEl.textContent = String(list.length);
      locationsListEl.innerHTML = '';
      list.forEach(function (loc) {
        var btn = el('button', 'location-item');
        btn.type = 'button';
        btn.dataset.id = loc.id;
        btn.setAttribute('role', 'option');
        btn.style.setProperty('--item-color', loc.color);
        var sel = !!(state.selectedLocation && state.selectedLocation.id === loc.id);
        btn.classList.toggle('is-selected', sel);
        btn.setAttribute('aria-selected', String(sel));

        var content = el('span', 'loc-content');
        var top = el('span', 'loc-top');
        top.appendChild(el('span', 'loc-name', loc.name));
        top.appendChild(el('span', 'loc-country', loc.country));
        content.appendChild(top);
        content.appendChild(el('span', 'loc-summary', loc.shortDesc));
        btn.appendChild(el('span', 'loc-beacon'));
        btn.appendChild(content);

        btn.addEventListener('mouseenter', function () { state.hoveredLocation = loc; });
        btn.addEventListener('mouseleave', function () {
          if (state.hoveredLocation && state.hoveredLocation.id === loc.id) state.hoveredLocation = null;
        });
        btn.addEventListener('click', function () {
          selectLocation(loc);
          if (state.mobileDrawerOpen) setDrawer(false);
        });
        locationsListEl.appendChild(btn);
      });
    }

    function renderChips() {
      mobileChipsEl.innerHTML = '';
      FEATURED_LOCATIONS.forEach(function (loc) {
        var chip = el('button', 'mobile-chip');
        chip.type = 'button';
        chip.dataset.id = loc.id;
        chip.style.setProperty('--chip-color', loc.color);
        chip.appendChild(el('span', 'mobile-chip-dot'));
        chip.appendChild(el('span', '', loc.name));
        chip.addEventListener('click', function () { selectLocation(loc); });
        mobileChipsEl.appendChild(chip);
      });
    }

    function syncSelection() {
      var id = state.selectedLocation ? state.selectedLocation.id : null;
      Array.prototype.forEach.call(locationsListEl.querySelectorAll('.location-item'), function (n) {
        var on = n.dataset.id === id;
        n.classList.toggle('is-selected', on);
        n.setAttribute('aria-selected', String(on));
        if (on && n.scrollIntoView) n.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
      Array.prototype.forEach.call(mobileChipsEl.querySelectorAll('.mobile-chip'), function (n) {
        var on = n.dataset.id === id;
        n.classList.toggle('is-selected', on);
        if (on && isMobile() && n.scrollIntoView) n.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      });
    }

    function fillDetails(loc) {
      detailCategory.textContent = loc.category;
      detailCategory.style.color = loc.color;
      detailCategory.style.borderColor = loc.color + '66';
      detailCategory.style.backgroundColor = loc.color + '22';
      detailCountry.textContent = loc.country;
      detailName.textContent = loc.name;
      detailShort.textContent = loc.shortDesc;
      detailDescription.textContent = loc.description;
      detailCoords.textContent = formatCoordinates(loc.lat, loc.lng);
      detailTime.textContent = formatLocalTime(loc.utcOffset);
      detailElevation.textContent = loc.elevation;
      detailHighlight.textContent = loc.highlight;
      zoomToggleLabel.textContent = state.isCloseZoom ? 'Standard Orbit' : 'Closer Look';
      detailPanel.classList.remove('is-hidden');
    }

    function selectLocation(loc) {
      var prev = state.selectedLocation;
      state.selectedLocation = loc;
      state.isCloseZoom = false;
      dismissHint();
      if (prev && prev.id !== loc.id) markers.showArc(prev, loc);
      else if (!prev) markers.clearArc();
      fillDetails(loc);
      syncSelection();
      flyTo(framedDirection(loc), focusDistance(false), 1.15);
    }

    function toggleCloser() {
      if (!state.selectedLocation) return;
      state.isCloseZoom = !state.isCloseZoom;
      zoomToggleLabel.textContent = state.isCloseZoom ? 'Standard Orbit' : 'Closer Look';
      flyTo(framedDirection(state.selectedLocation), focusDistance(state.isCloseZoom), 0.85);
    }

    function clearSelection(flyOut) {
      var dir = camera.position.clone().normalize();
      state.selectedLocation = null;
      state.isCloseZoom = false;
      markers.clearArc();
      detailPanel.classList.add('is-hidden');
      syncSelection();
      if (flyOut) {
        var lat = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / DEG2RAD, -25, 28);
        var lng = Math.atan2(dir.z, -dir.x) / DEG2RAD - 180;
        flyTo(latLngToVector3(lat, lng, 1).normalize(), overviewDistance(), 1.05);
      }
    }

    function step(delta) {
      var list = FEATURED_LOCATIONS;
      if (!state.selectedLocation) { selectLocation(list[0]); return; }
      var idx = list.findIndex(function (l) { return l.id === state.selectedLocation.id; });
      selectLocation(list[(idx + delta + list.length) % list.length]);
    }

    function setDrawer(open) {
      state.mobileDrawerOpen = open;
      locationsPanel.classList.toggle('is-mobile-open', open);
      btnToggleDrawer.setAttribute('aria-expanded', String(open));
    }

    filterTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        filterTabs.forEach(function (t) {
          t.classList.remove('is-active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');
        state.activeFilter = tab.dataset.filter;
        renderList();
      });
    });

    btnToggleDrawer.addEventListener('click', function () { setDrawer(!state.mobileDrawerOpen); });
    btnCloseDetail.addEventListener('click', function () { clearSelection(true); });
    btnPrevLoc.addEventListener('click', function () { step(-1); });
    btnNextLoc.addEventListener('click', function () { step(1); });
    btnZoomToggle.addEventListener('click', toggleCloser);

    btnAutoRotate.addEventListener('click', function () {
      state.autoRotateEnabled = !state.autoRotateEnabled;
      if (state.autoRotateEnabled && state.selectedLocation) clearSelection(false);
      btnAutoRotate.classList.toggle('is-active', state.autoRotateEnabled);
      btnAutoRotate.setAttribute('aria-pressed', String(state.autoRotateEnabled));
    });

    btnCityLights.addEventListener('click', function () {
      state.cityLightsEnabled = !state.cityLightsEnabled;
      btnCityLights.classList.toggle('is-active', state.cityLightsEnabled);
      btnCityLights.setAttribute('aria-pressed', String(state.cityLightsEnabled));
    });

    btnSunMode.addEventListener('click', function () {
      state.sunModeIndex = (state.sunModeIndex + 1) % SUN_MODES.length;
      sunModeLabel.textContent = 'Sun: ' + SUN_MODES[state.sunModeIndex].name;
      btnSunMode.classList.toggle('is-active', state.sunModeIndex !== 0);
    });

    btnReset.addEventListener('click', function () {
      state.autoRotateEnabled = true;
      btnAutoRotate.classList.add('is-active');
      btnAutoRotate.setAttribute('aria-pressed', 'true');
      clearSelection(true);
    });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.selectedLocation) clearSelection(true);
      else if (e.key === 'ArrowRight' && state.selectedLocation) step(1);
      else if (e.key === 'ArrowLeft' && state.selectedLocation) step(-1);
      else if (e.key === ' ' && document.activeElement === document.body) {
        e.preventDefault();
        btnAutoRotate.click();
      }
    });

    // --- HUD ---
    function interacting(now) {
      return state.isPointerDown || now - state.lastInteractionTime < IDLE_RESUME_MS;
    }

    var lastStatus = '';
    function updateStatus(now) {
      var cls = '';
      var text;
      if (state.selectedLocation) { cls = 'is-focused'; text = 'Focused · ' + state.selectedLocation.name; }
      else if (!state.autoRotateEnabled) { text = 'Auto-Spin Off'; }
      else if (interacting(now) || state.hoveredLocation) { text = 'Paused · Interacting'; }
      else { cls = 'is-active'; text = 'Auto-Rotate'; }
      var key = cls + '|' + text;
      if (key === lastStatus) return;
      lastStatus = key;
      statusDot.classList.remove('is-active', 'is-focused');
      if (cls) statusDot.classList.add(cls);
      statusText.textContent = text;
    }

    var tooltipLocId = null;
    function hideTooltip() {
      tooltipEl.classList.remove('is-visible');
      tooltipEl.setAttribute('aria-hidden', 'true');
    }

    function updateTooltip() {
      var loc = state.hoveredLocation || state.selectedLocation;
      if (!loc) { hideTooltip(); tooltipLocId = null; return; }
      var entry = markers.get(loc.id);
      if (!entry || !isFrontFacing(entry, 0.14)) { hideTooltip(); return; }

      entry.core.getWorldPosition(projVec);
      projVec.project(camera);
      var W = window.innerWidth, H = window.innerHeight;
      var x = (projVec.x * 0.5 + 0.5) * W;
      var y = (-projVec.y * 0.5 + 0.5) * H;
      var mob = isMobile();
      var minX = mob ? 115 : 135;
      var minY = mob ? 182 : 96;
      var maxY = mob ? H * 0.52 : H - 90;
      x = THREE.MathUtils.clamp(x, minX, Math.max(minX, W - minX));
      y = THREE.MathUtils.clamp(y, minY, Math.max(minY, maxY));

      if (tooltipLocId !== loc.id) {
        tooltipDot.style.backgroundColor = loc.color;
        tooltipDot.style.boxShadow = '0 0 8px ' + loc.color;
        tooltipCountry.textContent = loc.country;
        tooltipName.textContent = loc.name;
        tooltipDesc.textContent = loc.shortDesc;
        tooltipLocId = loc.id;
      }
      tooltipEl.classList.toggle('is-locked', !!(state.selectedLocation && state.selectedLocation.id === loc.id));
      tooltipEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%, calc(-100% - 16px))';
      tooltipEl.classList.add('is-visible');
      tooltipEl.setAttribute('aria-hidden', 'false');
    }

    // --- Sun modes ---
    var WORLD_UP = new THREE.Vector3(0, 1, 0);
    var vRight = new THREE.Vector3();
    var vUp = new THREE.Vector3();
    var vCam = new THREE.Vector3();

    function updateSun(time, dt) {
      var mode = SUN_MODES[state.sunModeIndex].mode;
      vCam.copy(camera.position).normalize();
      vRight.crossVectors(WORLD_UP, vCam);
      if (vRight.lengthSq() < 1e-6) vRight.set(1, 0, 0); else vRight.normalize();

      if (mode === 'twilight') {
        targetSun.copy(latLngToVector3(19, -42 + Math.sin(time * 0.04) * 18, 1)).normalize();
      } else if (mode === 'night') {
        targetSun.copy(vCam).multiplyScalar(-0.78).addScaledVector(vRight, 0.58).addScaledVector(WORLD_UP, 0.22).normalize();
      } else {
        vUp.crossVectors(vCam, vRight).normalize();
        targetSun.copy(vCam).multiplyScalar(0.76).addScaledVector(vRight, -0.48).addScaledVector(vUp, 0.36).normalize();
      }
      currentSun.lerp(targetSun, Math.min(1, dt * 3.5)).normalize();
      earthMat.uniforms.uSun.value.copy(currentSun);
      cloudsMat.uniforms.uSun.value.copy(currentSun);
      atmoMat.uniforms.uSun.value.copy(currentSun);
    }

    // --- Resize ---
    window.addEventListener('resize', function () {
      var w = window.innerWidth, h = window.innerHeight;
      pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h);
      starMat.uniforms.uPixelRatio.value = pixelRatio;
      if (bloom) bloom.setSize(w, h);
    });

    renderList();
    renderChips();

    // --- Loop ---
    var clock = new THREE.Clock();
    var bloomFailed = false;

    function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05);
      var time = clock.elapsedTime;
      var now = performance.now();

      var shouldSpin = state.autoRotateEnabled && !flight.active && !state.selectedLocation && !state.hoveredLocation && !interacting(now);
      state.spinSpeed += ((shouldSpin ? AUTO_ROTATE_SPEED : 0) - state.spinSpeed) * Math.min(1, dt * 4.5);
      if (!flight.active && Math.abs(state.spinSpeed) > 0.0002) {
        var ang = -state.spinSpeed * dt;
        var c = Math.cos(ang), s = Math.sin(ang);
        var px = camera.position.x, pz = camera.position.z;
        camera.position.x = px * c - pz * s;
        camera.position.z = px * s + pz * c;
      }

      if (flight.active) {
        updateFlight(dt);
      } else {
        controls.rotateSpeed = 0.64 * THREE.MathUtils.clamp((camera.position.length() - 2.4) / 4.5, 0.28, 1);
        controls.update();
      }

      clouds.rotation.y = time * 0.009;
      starMat.uniforms.uTime.value = time;
      state.cityLightsValue += ((state.cityLightsEnabled ? 1 : 0) - state.cityLightsValue) * Math.min(1, dt * 6);
      earthMat.uniforms.uCityLights.value = state.cityLightsValue;

      updateSun(time, dt);
      markers.update(time, dt, state.hoveredLocation ? state.hoveredLocation.id : null, state.selectedLocation ? state.selectedLocation.id : null);
      updateStatus(now);
      updateTooltip();

      if (bloom && !bloomFailed) {
        try {
          bloom.render();
        } catch (err) {
          bloomFailed = true;
          console.warn('Bloom render failed, falling back to plain render:', err);
          renderer.setRenderTarget(null);
          renderer.autoClear = true;
          renderer.render(scene, camera);
        }
      } else {
        renderer.render(scene, camera);
      }

      if (!booted) {
        booted = true;
        clearTimeout(watchdog);
        loadingScreen.classList.add('is-loaded');
      }
    }

    frame();
  }

  function boot() {
    try {
      start();
    } catch (err) {
      console.error(err);
      showFatal('The globe failed to start', (err && err.message) || String(err));
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
