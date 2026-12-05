/*
 * Terra 3D — Google Earth–Style Satellite Tile Atlas & World History Explorer
 * Classic non-module script (works via file://, http://, and Android WebView).
 * Features:
 *  - Multi-resolution Web Mercator Quadtree Satellite Image Tile Engine (z=2..13, Esri World Imagery + EOX Sentinel-2 fallback)
 *  - All 197 world capitals + 20 wonders (217 markers rendered in 5 GPU draw calls via InstancedMesh + optical bloom Points)
 *  - Dynamic camera near/far, altitude-proportional pan/zoom, cloud fade-out near ground, and adaptive marker sizing
 *  - Culture, National Heroes, Must-See Places & Museums country tabs
 *  - Google Maps–style A <-> B Historical Chronicle mode with traveling arc pulse
 */
(function () {
  'use strict';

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
      'WebGL did not render a frame within 12 seconds. Check that WebGL / hardware acceleration is enabled.'
    );
  }, 12000);

  if (typeof window.THREE === 'undefined' || typeof THREE.OrbitControls !== 'function') {
    showFatal('3D engine files missing', 'Keep the "vendor" folder (three.min.js & OrbitControls.js) next to index.html.');
    return;
  }
  if (!Array.isArray(window.TERRA_WORLD_DATA) || window.TERRA_WORLD_DATA.length === 0) {
    showFatal('World data missing', 'world-data.js could not be loaded. Keep it next to index.html.');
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
    showFatal('WebGL is not available', 'Enable hardware acceleration / WebGL in your browser settings.');
    return;
  }

  // ---------------------------------------------------------------------------
  // Math & Formatting Utilities
  // ---------------------------------------------------------------------------
  var DEG2RAD = Math.PI / 180;
  var WORLD_DATA = window.TERRA_WORLD_DATA;
  var HISTORY_API = window.TERRA_HISTORY || null;

  function latLngToVector3(lat, lng, radius) {
    var phi = (90 - lat) * DEG2RAD;
    var theta = (lng + 180) * DEG2RAD;
    return new THREE.Vector3(
      -radius * Math.sin(phi) * Math.cos(theta),
      radius * Math.cos(phi),
      radius * Math.sin(phi) * Math.sin(theta)
    );
  }

  function mercatorYToLat(fracY) {
    var n = Math.PI * (1.0 - 2.0 * fracY);
    var sinhN = 0.5 * (Math.exp(n) - Math.exp(-n));
    return Math.atan(sinhN) / DEG2RAD;
  }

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

  function formatKm(km) {
    return String(Math.round(km)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' km';
  }

  // ---------------------------------------------------------------------------
  // Fast Procedural Base Earth + Async Embedded NASA Textures (Offline Fallback)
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

  function configureFastTexture(tex, anisotropy) {
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    if (anisotropy) tex.anisotropy = anisotropy;
    return tex;
  }

  function createFallbackTextures(anisotropy) {
    var W = 512, H = 256;
    var toXY = function (lng, lat) { return [((lng + 180) / 360) * W, ((90 - lat) / 180) * H]; };
    var day = makeCanvas(W, H), d = day.getContext('2d');
    var water = makeCanvas(W, H), s = water.getContext('2d');

    var oceanGrad = d.createLinearGradient(0, 0, 0, H);
    oceanGrad.addColorStop(0.0, '#cfe0ee');
    oceanGrad.addColorStop(0.08, '#0c2748');
    oceanGrad.addColorStop(0.5, '#071b36');
    oceanGrad.addColorStop(0.92, '#0c2748');
    oceanGrad.addColorStop(1.0, '#dce8f2');
    d.fillStyle = oceanGrad;
    d.fillRect(0, 0, W, H);
    s.fillStyle = '#ffffff';
    s.fillRect(0, 0, W, H);

    var landGrad = d.createLinearGradient(0, 0, 0, H);
    landGrad.addColorStop(0.0, '#e5edf4');
    landGrad.addColorStop(0.15, '#486245');
    landGrad.addColorStop(0.32, '#3d683b');
    landGrad.addColorStop(0.40, '#968156');
    landGrad.addColorStop(0.52, '#2d5a30');
    landGrad.addColorStop(0.70, '#6a7446');
    landGrad.addColorStop(0.90, '#e5edf4');
    d.fillStyle = landGrad;
    s.fillStyle = '#000000';

    CONTINENTS.forEach(function (poly) {
      d.beginPath();
      s.beginPath();
      poly.forEach(function (p, i) {
        var xy = toXY(p[0], p[1]);
        if (i === 0) { d.moveTo(xy[0], xy[1]); s.moveTo(xy[0], xy[1]); }
        else { d.lineTo(xy[0], xy[1]); s.lineTo(xy[0], xy[1]); }
      });
      d.closePath(); d.fill();
      s.closePath(); s.fill();
    });

    var lights = makeCanvas(256, 128), l = lights.getContext('2d');
    l.fillStyle = '#000000';
    l.fillRect(0, 0, 256, 128);
    l.fillStyle = '#ffcf7d';
    for (var i = 0; i < WORLD_DATA.length; i++) {
      var loc = WORLD_DATA[i];
      if (loc.category === 'Capital') {
        l.beginPath();
        l.arc(((loc.lng + 180) / 360) * 256, ((90 - loc.lat) / 180) * 128, 1.4, 0, Math.PI * 2);
        l.fill();
      }
    }

    var tiny = makeCanvas(4, 2);
    var tc = tiny.getContext('2d');
    tc.fillStyle = '#000000';
    tc.fillRect(0, 0, 4, 2);

    return {
      day: configureFastTexture(new THREE.CanvasTexture(day), anisotropy),
      water: configureFastTexture(new THREE.CanvasTexture(water), anisotropy),
      lights: configureFastTexture(new THREE.CanvasTexture(lights), anisotropy),
      topo: configureFastTexture(new THREE.CanvasTexture(tiny), anisotropy),
      clouds: configureFastTexture(new THREE.CanvasTexture(tiny), anisotropy)
    };
  }

  function streamEmbeddedTexturesAsync(anisotropy, onTextureReady) {
    function begin() {
      if (!window.TERRA_TEXTURES) return;
      var order = ['day', 'water', 'lights', 'clouds', 'topo'];
      var loader = new THREE.TextureLoader();
      order.forEach(function (key, idx) {
        var src = window.TERRA_TEXTURES[key];
        if (!src) return;
        setTimeout(function () {
          loader.load(src, function (tex) {
            configureFastTexture(tex, anisotropy);
            onTextureReady(key, tex);
          }, undefined, function () {});
        }, idx * 80);
      });
    }
    if (window.TERRA_TEXTURES) { begin(); return; }
    var script = document.createElement('script');
    script.src = './vendor/earth-textures.js';
    script.async = true;
    script.onload = begin;
    script.onerror = function () {};
    document.body.appendChild(script);
  }

  // ---------------------------------------------------------------------------
  // High-Fidelity Fast Shaders (Base Earth, Satellite Tiles, Clouds, Atmo, Bloom)
  // ---------------------------------------------------------------------------
  var EARTH_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vUv = uv;',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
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
    'uniform float uCloseLift;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 L = normalize(uSun);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  float sunDot = dot(n, L);',
    '  float dayMix = max(smoothstep(-0.14, 0.24, sunDot), uCloseLift * 0.92);',
    '  vec3 albedo = texture2D(uDay, vUv).rgb;',
    '  float water = texture2D(uWater, vUv).r;',
    '  float topo = texture2D(uTopo, vUv).r;',
    '  float diffuse = max(sunDot, 0.0);',
    '  float relief = mix(0.92 + 0.24 * topo, 1.0, water);',
    '  float litTerm = mix(0.24 + 0.90 * (0.35 * diffuse + 0.65 * sqrt(diffuse + 0.0001)), 1.04, uCloseLift * 0.85);',
    '  vec3 dayCol = albedo * relief * litTerm;',
    '  vec3 H = normalize(L + V + vec3(0.0001));',
    '  float s = max(dot(n, H), 0.0);',
    '  float s2 = s * s; float s4 = s2 * s2; float s8 = s4 * s4; float s16 = s8 * s8;',
    '  float spec = s16 * s16 * water * smoothstep(-0.02, 0.22, sunDot) * (1.0 - uCloseLift * 0.7);',
    '  dayCol += vec3(0.54, 0.66, 0.78) * (spec * 0.52);',
    '  vec3 nightCol = albedo * vec3(0.11, 0.15, 0.24) + vec3(0.005, 0.011, 0.028);',
    '  vec3 color = mix(nightCol, dayCol, dayMix);',
    '  float tOff = sunDot + 0.02;',
    '  float tw = max(0.0, 1.0 - tOff * tOff * 28.0);',
    '  color += vec3(0.48, 0.20, 0.07) * (tw * tw * 0.18 * (1.0 - uCloseLift));',
    '  if (sunDot < 0.08 && uCityLights > 0.01) {',
    '    float l = texture2D(uLights, vUv).r;',
    '    float nm = (1.0 - smoothstep(-0.18, 0.08, sunDot)) * (1.0 - uCloseLift * 0.85);',
    '    color += vec3(1.0, 0.76, 0.42) * (l * (0.78 + 0.62 * l)) * nm * uCityLights;',
    '  }',
    '  float f = clamp(1.0 - max(dot(n, V), 0.0), 0.0, 1.0);',
    '  float fres = f * f * f;',
    '  vec3 rim = mix(vec3(0.05, 0.12, 0.28), vec3(0.30, 0.60, 1.0), smoothstep(-0.4, 0.5, sunDot));',
    '  color += rim * (fres * 0.48 * (1.0 - uCloseLift * 0.6));',
    '  gl_FragColor = vec4(color, 1.0);',
    '}'
  ].join('\n');

  // Quadtree Satellite Tile Shader: seamlessly matches day/night, city lights & lifts into full HD daylight on close zoom!
  var TILE_VERT = [
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vUv = uv;',
    '  vNormal = normalize(mat3(modelMatrix) * normal);',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vWorldPos = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n');

  var TILE_FRAG = [
    'uniform sampler2D uMap;',
    'uniform sampler2D uLights;',
    'uniform vec3 uSun;',
    'uniform float uCityLights;',
    'uniform float uOpacity;',
    'uniform float uCloseLift;',
    'varying vec2 vUv;',
    'varying vec3 vNormal;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vec3 n = normalize(vNormal);',
    '  vec3 L = normalize(uSun);',
    '  vec3 V = normalize(cameraPosition - vWorldPos);',
    '  float sunDot = dot(n, L);',
    '  float dayMix = max(smoothstep(-0.14, 0.24, sunDot), uCloseLift * 0.94);',
    '  vec3 sat = texture2D(uMap, vUv).rgb;',
    '  float diffuse = max(sunDot, 0.0);',
    '  float lit = mix(0.28 + 0.86 * (0.35 * diffuse + 0.65 * sqrt(diffuse + 0.0001)), 1.02, uCloseLift * 0.88);',
    '  vec3 dayCol = sat * lit;',
    '  vec3 nightCol = sat * vec3(0.11, 0.15, 0.24) + vec3(0.004, 0.009, 0.022);',
    '  vec3 color = mix(nightCol, dayCol, dayMix);',
    '  float tOff = sunDot + 0.02;',
    '  float tw = max(0.0, 1.0 - tOff * tOff * 28.0);',
    '  color += vec3(0.45, 0.18, 0.06) * (tw * tw * 0.16 * (1.0 - uCloseLift));',
    '  if (sunDot < 0.08 && uCityLights > 0.01 && uCloseLift < 0.92) {',
    // Analytical equirectangular UV from sphere normal for seamless city lights over satellite tiles
    '    float eqU = 0.5 + atan(-n.z, n.x) * 0.15915494;',
    '    float eqV = 0.5 + asin(clamp(n.y, -1.0, 1.0)) * 0.31830989;',
    '    float l = texture2D(uLights, vec2(eqU, eqV)).r;',
    '    float nm = (1.0 - smoothstep(-0.18, 0.08, sunDot)) * (1.0 - uCloseLift);',
    '    color += vec3(1.0, 0.76, 0.42) * (l * (0.78 + 0.62 * l)) * nm * uCityLights;',
    '  }',
    '  float f = clamp(1.0 - max(dot(n, V), 0.0), 0.0, 1.0);',
    '  float fres = f * f * f;',
    '  vec3 rim = mix(vec3(0.05, 0.12, 0.28), vec3(0.30, 0.60, 1.0), smoothstep(-0.4, 0.5, sunDot));',
    '  color += rim * (fres * 0.44 * (1.0 - uCloseLift * 0.7));',
    '  gl_FragColor = vec4(color, uOpacity);',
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
    '  if (uOpacity < 0.01) discard;',
    '  float density = texture2D(uClouds, vUv).r;',
    '  if (density < 0.03) discard;',
    '  float sunDot = dot(normalize(vNormal), normalize(uSun));',
    '  float day = smoothstep(-0.2, 0.3, sunDot);',
    '  float tOff = sunDot + 0.03;',
    '  float sunset = max(0.0, 1.0 - tOff * tOff * 24.0);',
    '  vec3 col = mix(vec3(0.06, 0.09, 0.16), vec3(0.95, 0.98, 1.0), day) + vec3(0.85, 0.42, 0.18) * (sunset * sunset * 0.28);',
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
    '  float rim = clamp(-dot(n, v) * 1.68, 0.0, 1.0);',
    '  float glow = rim * rim * sqrt(rim + 0.0001) * step(0.001, rim);',
    '  float sunF = smoothstep(-0.55, 0.65, dot(n, normalize(uSun)));',
    '  vec3 c = mix(vec3(0.05, 0.13, 0.32), vec3(0.28, 0.62, 1.0), sunF);',
    '  gl_FragColor = vec4(c * (glow * uIntensity), glow * uIntensity);',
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
    '  vTwinkle = 0.78 + 0.22 * sin(uTime * 1.2 + aPhase);',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = aSize * uPixelRatio * (52.0 / max(-mv.z, 1.0));',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var STAR_FRAG = [
    'varying vec3 vColor;',
    'varying float vTwinkle;',
    'void main() {',
    '  float d = length(gl_PointCoord - vec2(0.5));',
    '  if (d > 0.5) discard;',
    '  gl_FragColor = vec4(vColor * vTwinkle, smoothstep(0.5, 0.06, d));',
    '}'
  ].join('\n');

  var BLOOM_POINT_VERT = [
    'attribute vec3 aNormal;',
    'attribute vec3 aColor;',
    'attribute float aScale;',
    'attribute float aOpacity;',
    'uniform float uPixelRatio;',
    'uniform float uZoomScale;',
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vec3 wNorm = normalize(mat3(modelMatrix) * aNormal);',
    '  vec3 viewDir = normalize(cameraPosition - wp.xyz);',
    '  float vis = smoothstep(0.02, 0.24, dot(wNorm, viewDir));',
    '  vColor = aColor;',
    '  vAlpha = aOpacity * vis;',
    '  vec4 mv = viewMatrix * wp;',
    '  gl_PointSize = clamp(aScale * uZoomScale * uPixelRatio * (155.0 / max(-mv.z, 0.25)), 5.0, 74.0);',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n');

  var BLOOM_POINT_FRAG = [
    'varying vec3 vColor;',
    'varying float vAlpha;',
    'void main() {',
    '  if (vAlpha < 0.01) discard;',
    '  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;',
    '  if (d > 1.0) discard;',
    '  float inv = 1.0 - d;',
    '  float core = inv * inv * inv * inv;',
    '  float halo = inv * inv * 0.36;',
    '  vec3 col = mix(vColor, vec3(1.0), core * 0.65);',
    '  float alpha = (core * 0.92 + halo) * vAlpha;',
    '  gl_FragColor = vec4(col * alpha, alpha);',
    '}'
  ].join('\n');

  // ---------------------------------------------------------------------------
  // Google Earth–Style Quadtree Satellite Image Tile Engine (z = 2..13)
  // ---------------------------------------------------------------------------
  function createTileEngine(globeRadius, sharedUniforms, maxAnisotropy) {
    var group = new THREE.Group();
    var TILE_RADIUS = globeRadius * 1.00025;
    var MAX_CONCURRENT = 6;
    var MAX_UPLOADS_PER_FRAME = 2;
    var MAX_CACHE = 180;
    var MIN_ZOOM = 2;

    var cache = {};      // key -> tileRecord
    var activeCount = 0; // currently downloading images
    var downloadQueue = [];
    var uploadQueue = [];
    var enabled = true;
    var maxZoom = 13;
    var activeMaxZoom = 0;
    var offlineUntil = 0;
    var consecutiveErrors = 0;

    var frustum = new THREE.Frustum();
    var projScreenMat = new THREE.Matrix4();
    var tmpSphere = new THREE.Sphere();
    var camDir = new THREE.Vector3();
    var tmpVec = new THREE.Vector3();

    function tileKey(z, x, y) {
      return z + '/' + x + '/' + y;
    }

    function primaryUrl(z, x, y) {
      return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/' + z + '/' + y + '/' + x;
    }

    function fallbackUrl(z, x, y) {
      return 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/GoogleMapsCompatible/' + z + '/' + y + '/' + x + '.jpg';
    }

    function buildTileGeometry(z, tx, ty) {
      var segs = z <= 3 ? 10 : 7;
      var n = Math.pow(2, z);
      var verts = (segs + 1) * (segs + 1);
      var pos = new Float32Array(verts * 3);
      var norm = new Float32Array(verts * 3);
      var uvs = new Float32Array(verts * 2);
      var idx = [];

      var ptr = 0, uvPtr = 0;
      for (var iy = 0; iy <= segs; iy++) {
        var fracY = (ty + iy / segs) / n;
        var lat = mercatorYToLat(fracY);
        var phi = (90 - lat) * DEG2RAD;
        var sinPhi = Math.sin(phi);
        var cosPhi = Math.cos(phi);
        var v = 1.0 - iy / segs;

        for (var ix = 0; ix <= segs; ix++) {
          var fracX = (tx + ix / segs) / n;
          var lng = fracX * 360 - 180;
          var theta = (lng + 180) * DEG2RAD;
          var nx = -sinPhi * Math.cos(theta);
          var ny = cosPhi;
          var nz = sinPhi * Math.sin(theta);

          pos[ptr] = nx * TILE_RADIUS;
          pos[ptr + 1] = ny * TILE_RADIUS;
          pos[ptr + 2] = nz * TILE_RADIUS;
          norm[ptr] = nx;
          norm[ptr + 1] = ny;
          norm[ptr + 2] = nz;
          ptr += 3;

          uvs[uvPtr] = ix / segs;
          uvs[uvPtr + 1] = v;
          uvPtr += 2;
        }
      }

      for (var y = 0; y < segs; y++) {
        for (var x = 0; x < segs; x++) {
          var a = y * (segs + 1) + x;
          var b = (y + 1) * (segs + 1) + x;
          var c = y * (segs + 1) + (x + 1);
          var d = (y + 1) * (segs + 1) + (x + 1);
          // Outward counter-clockwise winding (FrontSide)
          idx.push(a, b, c, b, d, c);
        }
      }

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      return geo;
    }

    function createTileRecord(z, x, y, key) {
      var n = Math.pow(2, z);
      var latN = mercatorYToLat(y / n);
      var latS = mercatorYToLat((y + 1) / n);
      var latC = 0.5 * (latN + latS);
      var lngC = ((x + 0.5) / n) * 360 - 180;
      var center = latLngToVector3(latC, lngC, TILE_RADIUS);
      var normal = center.clone().normalize();
      var cornerNW = latLngToVector3(latN, (x / n) * 360 - 180, TILE_RADIUS);
      var cornerSE = latLngToVector3(latS, ((x + 1) / n) * 360 - 180, TILE_RADIUS);
      var boundRadius = Math.max(center.distanceTo(cornerNW), center.distanceTo(cornerSE)) * 1.15;

      return {
        key: key, z: z, x: x, y: y,
        latC: latC, center: center, normal: normal, boundRadius: boundRadius,
        state: 'idle', // idle | queued | loading | uploading | ready | failed
        img: null,
        texture: null,
        mesh: null,
        opacity: 0,
        lastUsed: 0,
        desired: false
      };
    }

    function disposeTile(rec) {
      if (rec.mesh) {
        group.remove(rec.mesh);
        if (rec.mesh.geometry) rec.mesh.geometry.dispose();
        if (rec.mesh.material) rec.mesh.material.dispose();
        rec.mesh = null;
      }
      if (rec.texture) {
        rec.texture.dispose();
        rec.texture = null;
      }
      rec.img = null;
    }

    function evictLRUIfNeeded(now) {
      var keys = Object.keys(cache);
      if (keys.length <= MAX_CACHE) return;
      var removable = [];
      for (var i = 0; i < keys.length; i++) {
        var r = cache[keys[i]];
        if (!r.desired && r.state !== 'loading' && r.z > MIN_ZOOM) {
          removable.push(r);
        }
      }
      removable.sort(function (a, b) { return a.lastUsed - b.lastUsed; });
      var toDrop = keys.length - MAX_CACHE;
      for (var j = 0; j < Math.min(toDrop, removable.length); j++) {
        disposeTile(removable[j]);
        delete cache[removable[j].key];
      }
    }

    function startNextDownloads(now) {
      if (!enabled || now < offlineUntil) return;
      while (activeCount < MAX_CONCURRENT && downloadQueue.length > 0) {
        var item = downloadQueue.shift();
        var rec = item.rec;
        if (!rec.desired || rec.state !== 'queued') continue;
        rec.state = 'loading';
        activeCount++;

        (function (tileRec) {
          var triedFallback = false;
          function fetchImage(url) {
            var img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function () {
              activeCount = Math.max(0, activeCount - 1);
              consecutiveErrors = 0;
              if (!cache[tileRec.key]) return;
              tileRec.img = img;
              tileRec.state = 'uploading';
              uploadQueue.push(tileRec);
              startNextDownloads(performance.now());
            };
            img.onerror = function () {
              if (!triedFallback && tileRec.z <= 12) {
                triedFallback = true;
                fetchImage(fallbackUrl(tileRec.z, tileRec.x, tileRec.y));
                return;
              }
              activeCount = Math.max(0, activeCount - 1);
              tileRec.state = 'failed';
              consecutiveErrors++;
              if (consecutiveErrors >= 10) {
                offlineUntil = performance.now() + 20000;
                consecutiveErrors = 0;
              }
              startNextDownloads(performance.now());
            };
            img.src = url;
          }
          fetchImage(primaryUrl(tileRec.z, tileRec.x, tileRec.y));
        })(rec);
      }
    }

    function processUploads() {
      var uploaded = 0;
      while (uploaded < MAX_UPLOADS_PER_FRAME && uploadQueue.length > 0) {
        var rec = uploadQueue.shift();
        if (!cache[rec.key] || !rec.img) continue;

        var tex = new THREE.Texture(rec.img);
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.anisotropy = maxAnisotropy;
        tex.needsUpdate = true;

        var geo = buildTileGeometry(rec.z, rec.x, rec.y);
        var mat = new THREE.ShaderMaterial({
          vertexShader: TILE_VERT,
          fragmentShader: TILE_FRAG,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1 - rec.z * 0.25,
          polygonOffsetUnits: -1,
          uniforms: {
            uMap: { value: tex },
            uLights: sharedUniforms.uLights,
            uSun: sharedUniforms.uSun,
            uCityLights: sharedUniforms.uCityLights,
            uCloseLift: sharedUniforms.uCloseLift,
            uOpacity: { value: 0.01 }
          }
        });

        var mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 10 + rec.z;
        mesh.visible = rec.desired;
        group.add(mesh);

        rec.texture = tex;
        rec.mesh = mesh;
        rec.img = null;
        rec.opacity = 0.01;
        rec.state = 'ready';
        uploaded++;
      }
    }

    function getOrCreate(z, x, y) {
      var key = tileKey(z, x, y);
      var rec = cache[key];
      if (!rec) {
        rec = createTileRecord(z, x, y, key);
        cache[key] = rec;
      }
      return rec;
    }

    function updateQuadtree(camera, viewportH, now) {
      if (!enabled) {
        group.visible = false;
        activeMaxZoom = 0;
        return;
      }
      group.visible = true;

      camera.updateMatrixWorld();
      projScreenMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projScreenMat);
      camDir.copy(camera.position).normalize();

      var keys = Object.keys(cache);
      for (var i = 0; i < keys.length; i++) {
        cache[keys[i]].desired = false;
      }

      var fovScale = viewportH / (2.0 * Math.tan((camera.fov * DEG2RAD) * 0.5));
      var pending = [];
      var highestVisibleZ = 0;

      function visit(z, x, y) {
        var rec = getOrCreate(z, x, y);
        // Horizon culling
        var halfAngle = Math.min(1.3, rec.boundRadius / TILE_RADIUS);
        if (rec.normal.dot(camDir) < -Math.sin(halfAngle) - 0.14) return;

        // Frustum culling
        tmpSphere.set(rec.center, rec.boundRadius);
        if (!frustum.intersectsSphere(tmpSphere)) return;

        // Screen-space pixel size estimation
        var distToCenter = camera.position.distanceTo(rec.center);
        var nearestDist = Math.max(0.004, distToCenter - rec.boundRadius * 0.72);
        var cosLat = Math.max(0.22, Math.cos(rec.latC * DEG2RAD));
        var arcSize = (2.0 * Math.PI * TILE_RADIUS * cosLat) / Math.pow(2, z);
        var pxSize = (arcSize / nearestDist) * fovScale;

        var shouldSubdivide = pxSize > 230 && z < maxZoom;

        if (!shouldSubdivide) {
          rec.desired = true;
          rec.lastUsed = now;
          if (rec.state === 'ready') {
            if (z > highestVisibleZ) highestVisibleZ = z;
          } else if (rec.state === 'idle') {
            rec.state = 'queued';
            // Prioritize tiles closest to the center of camera view
            tmpVec.copy(rec.center).project(camera);
            var centerDistSq = tmpVec.x * tmpVec.x + tmpVec.y * tmpVec.y;
            pending.push({ rec: rec, priority: centerDistSq + (rec.z * 0.04) });
          }
          // Ensure an already-loaded ancestor stays visible underneath while leaf downloads
          if (rec.state !== 'ready' || rec.opacity < 0.98) {
            var pz = z - 1, px = x >> 1, py = y >> 1;
            while (pz >= MIN_ZOOM) {
              var parentRec = cache[tileKey(pz, px, py)];
              if (parentRec && parentRec.state === 'ready') {
                parentRec.desired = true;
                parentRec.lastUsed = now;
                if (pz > highestVisibleZ) highestVisibleZ = pz;
                break;
              }
              pz--; px >>= 1; py >>= 1;
            }
          }
          return;
        }

        // Subdivide into 4 children; keep this node visible if already ready while children load
        var c0 = getOrCreate(z + 1, x * 2, y * 2);
        var c1 = getOrCreate(z + 1, x * 2 + 1, y * 2);
        var c2 = getOrCreate(z + 1, x * 2, y * 2 + 1);
        var c3 = getOrCreate(z + 1, x * 2 + 1, y * 2 + 1);
        var allChildrenReady =
          c0.state === 'ready' && c0.opacity > 0.95 &&
          c1.state === 'ready' && c1.opacity > 0.95 &&
          c2.state === 'ready' && c2.opacity > 0.95 &&
          c3.state === 'ready' && c3.opacity > 0.95;

        if (!allChildrenReady && rec.state === 'ready') {
          rec.desired = true;
          rec.lastUsed = now;
          if (z > highestVisibleZ) highestVisibleZ = z;
        } else if (!allChildrenReady && rec.state === 'idle' && z <= 4) {
          // Always ensure low-zoom base tiles load promptly as seamless backdrop
          rec.desired = true;
          rec.state = 'queued';
          pending.push({ rec: rec, priority: -10 + z });
        }

        visit(z + 1, x * 2, y * 2);
        visit(z + 1, x * 2 + 1, y * 2);
        visit(z + 1, x * 2, y * 2 + 1);
        visit(z + 1, x * 2 + 1, y * 2 + 1);
      }

      var rootN = Math.pow(2, MIN_ZOOM);
      for (var ry = 0; ry < rootN; ry++) {
        for (var rx = 0; rx < rootN; rx++) {
          visit(MIN_ZOOM, rx, ry);
        }
      }

      // Sync visibility & reset un-needed queued items
      var updatedKeys = Object.keys(cache);
      for (var k = 0; k < updatedKeys.length; k++) {
        var t = cache[updatedKeys[k]];
        if (t.mesh) t.mesh.visible = t.desired;
        if (!t.desired && t.state === 'queued') t.state = 'idle';
      }

      if (pending.length > 0) {
        pending.sort(function (a, b) { return a.priority - b.priority; });
        downloadQueue = pending;
        startNextDownloads(now);
      }

      activeMaxZoom = highestVisibleZ;
      evictLRUIfNeeded(now);
    }

    function tick(dt) {
      if (!enabled) return;
      processUploads();
      var keys = Object.keys(cache);
      for (var i = 0; i < keys.length; i++) {
        var r = cache[keys[i]];
        if (r.mesh && r.mesh.visible && r.opacity < 1.0) {
          r.opacity = Math.min(1.0, r.opacity + dt * 5.0);
          r.mesh.material.uniforms.uOpacity.value = r.opacity;
        }
      }
    }

    return {
      group: group,
      updateQuadtree: updateQuadtree,
      tick: tick,
      setEnabled: function (val) { enabled = !!val; group.visible = enabled; },
      setMaxZoom: function (z) { maxZoom = z; },
      getActiveMaxZoom: function () { return activeMaxZoom; }
    };
  }

  // ---------------------------------------------------------------------------
  // Planetary Graticule (1 single LineSegments draw call)
  // ---------------------------------------------------------------------------
  function createPlanetaryGrid(radius) {
    var positions = [];
    var colors = [];
    var r = radius * 1.0024;
    var cSubtle = new THREE.Color('#3b5170');
    var cEquator = new THREE.Color('#38bdf8');
    var cTropic = new THREE.Color('#d97706');
    var cPolar = new THREE.Color('#10b981');

    function push(a, b, col) {
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      colors.push(col.r, col.g, col.b, col.r, col.g, col.b);
    }
    function parallel(lat, col, step) {
      for (var lng = -180; lng < 180; lng += step) push(latLngToVector3(lat, lng, r), latLngToVector3(lat, lng + step, r), col);
    }
    function meridian(lng, col, step) {
      for (var lat = -80; lat < 80; lat += step) push(latLngToVector3(lat, lng, r), latLngToVector3(lat + step, lng, r), col);
    }
    for (var lat = -60; lat <= 60; lat += 20) { if (lat !== 0) parallel(lat, cSubtle, 6); }
    for (var lng = -180; lng < 180; lng += 30) meridian(lng, lng === 0 ? cEquator : cSubtle, 6);
    parallel(0, cEquator, 4);
    parallel(23.44, cTropic, 5);
    parallel(-23.44, cTropic, 5);
    parallel(66.56, cPolar, 6);
    parallel(-66.56, cPolar, 6);

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false
    }));
  }

  // ---------------------------------------------------------------------------
  // Main Application
  // ---------------------------------------------------------------------------
  function start() {
    var GLOBE_RADIUS = 2.0;
    var AUTO_ROTATE_SPEED = 0.08;
    var IDLE_RESUME_MS = 2200;

    var $ = function (id) { return document.getElementById(id); };
    var canvasContainer = $('canvas-container');
    var statusDot = $('status-dot');
    var statusText = $('status-text');
    var locationsPanel = $('locations-panel');
    var locationsListEl = $('locations-list');
    var locationsCountEl = $('locations-count');
    var searchInput = $('location-search');
    var filterTabs = Array.prototype.slice.call(document.querySelectorAll('.filter-tab'));
    var regionChips = Array.prototype.slice.call(document.querySelectorAll('.region-chip'));
    var mobileChipsEl = $('mobile-chips');
    var btnToggleDrawer = $('btn-toggle-drawer');
    var btnMobileHistory = $('btn-mobile-history');

    // Detail panel
    var detailPanel = $('detail-panel');
    var detailCategory = $('detail-category');
    var detailCountry = $('detail-country');
    var detailRegion = $('detail-region');
    var detailName = $('detail-name');
    var detailShort = $('detail-short');
    var detailDescription = $('detail-description');
    var detailCulture = $('detail-culture');
    var detailCoords = $('detail-coords');
    var detailTime = $('detail-time');
    var detailElevation = $('detail-elevation');
    var detailHighlight = $('detail-highlight');
    var detailHeroesList = $('detail-heroes-list');
    var detailMustSeeList = $('detail-mustsee-list');
    var detailMuseumsList = $('detail-museums-list');
    var detailTabBtns = Array.prototype.slice.call(document.querySelectorAll('.detail-tab'));
    var detailTabPanes = {
      overview: $('tab-overview'),
      heroes: $('tab-heroes'),
      places: $('tab-places')
    };
    var btnCloseDetail = $('btn-close-detail');
    var btnPrevLoc = $('btn-prev-loc');
    var btnNextLoc = $('btn-next-loc');
    var btnZoomToggle = $('btn-zoom-toggle');
    var zoomToggleLabel = $('zoom-toggle-label');
    var btnOpenHistoryFromDetail = $('btn-open-history-from-detail');

    // History A <-> B panel
    var historyPanel = $('history-panel');
    var btnCloseHistory = $('btn-close-history');
    var histSelectA = $('hist-select-a');
    var histSelectB = $('hist-select-b');
    var btnHistSwap = $('btn-hist-swap');
    var famousPairsStrip = $('famous-pairs-strip');
    var histEra = $('hist-era');
    var histBadge = $('hist-badge');
    var histDistance = $('hist-distance');
    var histTitle = $('hist-title');
    var histSummary = $('hist-summary');
    var histPeoples = $('hist-peoples');
    var histMilestones = $('hist-milestones');

    // Tooltip & Hint
    var tooltipEl = $('globe-tooltip');
    var tooltipDot = $('tooltip-dot');
    var tooltipCountry = $('tooltip-country');
    var tooltipName = $('tooltip-name');
    var tooltipDesc = $('tooltip-desc');
    var interactionHint = $('interaction-hint');

    // Bottom Dock
    var btnAutoRotate = $('btn-autorotate');
    var btnHistory = $('btn-history');
    var btnTiles = $('btn-tiles');
    var btnCityLights = $('btn-citylights');
    var btnGrid = $('btn-grid');
    var btnSunMode = $('btn-sunmode');
    var sunModeLabel = $('sunmode-label');
    var btnQuality = $('btn-quality');
    var qualityLabel = $('quality-label');
    var btnReset = $('btn-reset');

    var byIdMap = {};
    WORLD_DATA.forEach(function (loc) { byIdMap[loc.id] = loc; });

    var state = {
      autoRotateEnabled: true,
      tilesEnabled: true,
      cityLightsEnabled: true,
      cityLightsValue: 1,
      gridEnabled: true,
      hdQuality: true, // Default high-fidelity HD Retina up to 2x DPR
      sunModeIndex: 0,
      activeFilter: 'all',
      activeRegion: 'all',
      searchQuery: '',
      hoveredLocation: null,
      selectedLocation: null,
      historyOpen: false,
      historyLocA: byIdMap['athens'] || WORLD_DATA[0],
      historyLocB: byIdMap['tehran'] || WORLD_DATA[1],
      isAerialZoom: false,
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

    function computeTargetPixelRatio() {
      return state.hdQuality ? Math.min(window.devicePixelRatio || 1, 2.0) : 1.0;
    }

    // --- Renderer / Scene / Camera ---
    var renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    var pixelRatio = computeTargetPixelRatio();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    canvasContainer.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });

    var scene = new THREE.Scene();
    scene.background = new THREE.Color('#030712');

    var camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 240);
    var lastNear = 0.05;

    var overviewDistance = function () { return isMobile() ? 7.15 : 6.15; };
    var focusDistance = function (aerial) {
      if (aerial) return isMobile() ? 2.075 : 2.055; // Deep Google Earth aerial satellite zoom (z=11..12)
      return isMobile() ? 3.85 : 3.25;
    };

    camera.position.copy(latLngToVector3(24, 18, 1).normalize()).multiplyScalar(overviewDistance());

    var targetSun = latLngToVector3(20, -45, 1).normalize();
    var currentSun = targetSun.clone();

    // --- Starfield ---
    var starCount = 1200;
    var starGeo = new THREE.BufferGeometry();
    var sPos = new Float32Array(starCount * 3);
    var sCol = new Float32Array(starCount * 3);
    var sSize = new Float32Array(starCount);
    var sPhase = new Float32Array(starCount);
    var starPal = [new THREE.Color('#dbeafe'), new THREE.Color('#f8fafc'), new THREE.Color('#fef3c7'), new THREE.Color('#bae6fd')];
    for (var i = 0; i < starCount; i++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var rad = 52 + Math.random() * 68;
      sPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      sPos[i * 3 + 1] = rad * Math.cos(phi);
      sPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      var pc = starPal[Math.floor(Math.random() * starPal.length)];
      var br = 0.35 + Math.pow(Math.random(), 2.1) * 0.6;
      sCol[i * 3] = pc.r * br;
      sCol[i * 3 + 1] = pc.g * br;
      sCol[i * 3 + 2] = pc.b * br;
      sSize[i] = 1.0 + Math.pow(Math.random(), 3) * 2.2;
      sPhase[i] = Math.random() * Math.PI * 2;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
    var starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: pixelRatio } }
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // --- Globe Group ---
    var globe = new THREE.Group();
    scene.add(globe);

    var maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    var fallback = createFallbackTextures(maxAnisotropy);

    var sharedUniforms = {
      uLights: { value: fallback.lights },
      uSun: { value: currentSun.clone() },
      uCityLights: { value: 1 },
      uCloseLift: { value: 0 }
    };

    var earthMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDay: { value: fallback.day },
        uLights: sharedUniforms.uLights,
        uWater: { value: fallback.water },
        uTopo: { value: fallback.topo },
        uSun: sharedUniforms.uSun,
        uCityLights: sharedUniforms.uCityLights,
        uCloseLift: sharedUniforms.uCloseLift
      }
    });
    var earthMesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 72, 54), earthMat);
    earthMesh.renderOrder = 1;
    globe.add(earthMesh);

    // Quadtree Satellite Image Tile Layer (z = 2..13)
    var tileEngine = createTileEngine(GLOBE_RADIUS, sharedUniforms, maxAnisotropy);
    globe.add(tileEngine.group);

    var cloudsMat = new THREE.ShaderMaterial({
      vertexShader: CLOUDS_VERT, fragmentShader: CLOUDS_FRAG,
      transparent: true, depthWrite: false,
      uniforms: { uClouds: { value: fallback.clouds }, uSun: sharedUniforms.uSun, uOpacity: { value: 0.65 } }
    });
    var clouds = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 54, 40), cloudsMat);
    clouds.renderOrder = 30;
    globe.add(clouds);

    var atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
      side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uSun: sharedUniforms.uSun, uIntensity: { value: 0.85 } }
    });
    var atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.135, 52, 36), atmoMat);
    atmoMesh.renderOrder = 35;
    globe.add(atmoMesh);

    var planetaryGrid = createPlanetaryGrid(GLOBE_RADIUS);
    planetaryGrid.visible = state.gridEnabled;
    planetaryGrid.renderOrder = 26;
    globe.add(planetaryGrid);

    // --- Instanced 217-Marker System (5 GPU draw calls total!) ---
    var markers = createInstancedMarkers(WORLD_DATA, GLOBE_RADIUS);
    globe.add(markers.group);

    function createInstancedMarkers(locations, R) {
      var UP = new THREE.Vector3(0, 1, 0);
      var WHITE = new THREE.Color('#ffffff');
      var AMBER = new THREE.Color('#fbbf24');
      var CYAN = new THREE.Color('#38bdf8');
      var count = locations.length;
      var group = new THREE.Group();
      var entries = [];
      var byId = {};

      var baseStemH = R * 0.036;
      var padGeo = new THREE.CircleGeometry(R * 0.0072, 12);
      padGeo.rotateX(-Math.PI / 2);

      var ringGeo = new THREE.RingGeometry(R * 0.010, R * 0.015, 20);
      ringGeo.rotateX(-Math.PI / 2);

      var stemGeo = new THREE.CylinderGeometry(R * 0.0014, R * 0.0005, baseStemH, 6);
      stemGeo.translate(0, baseStemH * 0.5, 0);

      var coreGeo = new THREE.SphereGeometry(R * 0.0085, 10, 8);

      var padsMesh = new THREE.InstancedMesh(
        padGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, depthWrite: false }), count
      );
      var stemsMesh = new THREE.InstancedMesh(
        stemGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }), count
      );
      var coresMesh = new THREE.InstancedMesh(
        coreGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), count
      );
      var ringsMesh = new THREE.InstancedMesh(
        ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }), count
      );
      padsMesh.renderOrder = 27;
      stemsMesh.renderOrder = 28;
      coresMesh.renderOrder = 29;
      ringsMesh.renderOrder = 27;

      var bloomPositions = new Float32Array(count * 3);
      var bloomNormals = new Float32Array(count * 3);
      var bloomColors = new Float32Array(count * 3);
      var bloomScales = new Float32Array(count);
      var bloomOpacities = new Float32Array(count);

      var dummy = new THREE.Object3D();
      var tmpColor = new THREE.Color();

      locations.forEach(function (loc, idx) {
        var surfacePos = latLngToVector3(loc.lat, loc.lng, R * 1.0018);
        var normal = surfacePos.clone().normalize();
        var quat = new THREE.Quaternion().setFromUnitVectors(UP, normal);
        var baseColor = new THREE.Color(loc.color);
        var tipPos = surfacePos.clone().addScaledVector(normal, baseStemH);

        dummy.position.copy(surfacePos).addScaledVector(normal, 0.001);
        dummy.quaternion.copy(quat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        padsMesh.setMatrixAt(idx, dummy.matrix);
        padsMesh.setColorAt(idx, baseColor);
        stemsMesh.setMatrixAt(idx, dummy.matrix);
        stemsMesh.setColorAt(idx, baseColor);
        coresMesh.setMatrixAt(idx, dummy.matrix);
        coresMesh.setColorAt(idx, tmpColor.copy(baseColor).lerp(WHITE, 0.35));
        ringsMesh.setMatrixAt(idx, dummy.matrix);
        ringsMesh.setColorAt(idx, baseColor);

        bloomPositions[idx * 3] = tipPos.x;
        bloomPositions[idx * 3 + 1] = tipPos.y;
        bloomPositions[idx * 3 + 2] = tipPos.z;
        bloomNormals[idx * 3] = normal.x;
        bloomNormals[idx * 3 + 1] = normal.y;
        bloomNormals[idx * 3 + 2] = normal.z;
        bloomColors[idx * 3] = baseColor.r;
        bloomColors[idx * 3 + 1] = baseColor.g;
        bloomColors[idx * 3 + 2] = baseColor.b;
        bloomScales[idx] = 0.85;
        bloomOpacities[idx] = 0.6;

        var entry = {
          idx: idx, location: loc, surfacePos: surfacePos, normal: normal, quat: quat,
          baseColor: baseColor, currentTipPos: tipPos.clone(), pickCenter: tipPos.clone(),
          phase: (idx * 0.29) % 1, emphasis: 0
        };
        entries.push(entry);
        byId[loc.id] = entry;
      });

      padsMesh.instanceMatrix.needsUpdate = true;
      if (padsMesh.instanceColor) padsMesh.instanceColor.needsUpdate = true;

      var bloomGeo = new THREE.BufferGeometry();
      var posAttr = new THREE.BufferAttribute(bloomPositions, 3);
      var colAttr = new THREE.BufferAttribute(bloomColors, 3);
      var scaleAttr = new THREE.BufferAttribute(bloomScales, 1);
      var opaAttr = new THREE.BufferAttribute(bloomOpacities, 1);
      bloomGeo.setAttribute('position', posAttr);
      bloomGeo.setAttribute('aNormal', new THREE.BufferAttribute(bloomNormals, 3));
      bloomGeo.setAttribute('aColor', colAttr);
      bloomGeo.setAttribute('aScale', scaleAttr);
      bloomGeo.setAttribute('aOpacity', opaAttr);

      var bloomMat = new THREE.ShaderMaterial({
        vertexShader: BLOOM_POINT_VERT, fragmentShader: BLOOM_POINT_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uPixelRatio: { value: pixelRatio }, uZoomScale: { value: 1.0 } }
      });
      var bloomPoints = new THREE.Points(bloomGeo, bloomMat);
      bloomPoints.renderOrder = 29;

      var activeRingMat = new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      var activeRing = new THREE.Mesh(ringGeo, activeRingMat);
      activeRing.visible = false;
      activeRing.renderOrder = 28;

      group.add(padsMesh, stemsMesh, coresMesh, ringsMesh, bloomPoints, activeRing);

      // Dual-sheath Historical Chronicle Arc + Animated Traveling Pulse Orb
      var arcGroup = null;
      var arcCore = null;
      var arcGlow = null;
      var arcCurve = null;
      var arcPulseOrb = null;
      var arcProgress = 1;

      function clearArc() {
        if (!arcGroup) return;
        group.remove(arcGroup);
        arcCore.geometry.dispose();
        arcCore.material.dispose();
        arcGlow.geometry.dispose();
        arcGlow.material.dispose();
        if (arcPulseOrb) {
          arcPulseOrb.geometry.dispose();
          arcPulseOrb.material.dispose();
        }
        arcGroup = null; arcCore = null; arcGlow = null; arcCurve = null; arcPulseOrb = null;
      }

      function showArc(fromLoc, toLoc, isHistoryArc) {
        clearArc();
        if (!fromLoc || !toLoc || fromLoc.id === toLoc.id) return;
        var a = latLngToVector3(fromLoc.lat, fromLoc.lng, 1).normalize();
        var b = latLngToVector3(toLoc.lat, toLoc.lng, 1).normalize();
        var angle = a.angleTo(b);
        if (angle < 0.015) return;

        var axis = new THREE.Vector3().crossVectors(a, b);
        if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0);
        else axis.normalize();

        var lift = R * (0.05 + 0.28 * (angle / Math.PI));
        var q = new THREE.Quaternion();
        var pts = [];
        var segs = 56;
        for (var s = 0; s <= segs; s++) {
          var t = s / segs;
          q.setFromAxisAngle(axis, angle * t);
          pts.push(a.clone().applyQuaternion(q).multiplyScalar(R * 1.004 + Math.sin(Math.PI * t) * lift));
        }

        arcCurve = new THREE.CatmullRomCurve3(pts);
        var coreR = R * (isHistoryArc ? 0.0032 : 0.0022);
        var glowR = R * (isHistoryArc ? 0.011 : 0.0075);
        var coreGeoArc = new THREE.TubeGeometry(arcCurve, segs, coreR, 5, false);
        var glowGeoArc = new THREE.TubeGeometry(arcCurve, segs, glowR, 5, false);

        var arcColor = isHistoryArc ? AMBER.clone() : new THREE.Color(toLoc.color);
        arcCore = new THREE.Mesh(coreGeoArc, new THREE.MeshBasicMaterial({
          color: arcColor.clone().lerp(WHITE, 0.45), transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        arcGlow = new THREE.Mesh(glowGeoArc, new THREE.MeshBasicMaterial({
          color: arcColor, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        arcCore.renderOrder = 32;
        arcGlow.renderOrder = 31;
        coreGeoArc.setDrawRange(0, 0);
        glowGeoArc.setDrawRange(0, 0);

        arcPulseOrb = new THREE.Mesh(
          new THREE.SphereGeometry(R * 0.013, 12, 10),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        arcPulseOrb.renderOrder = 33;

        arcGroup = new THREE.Group();
        arcGroup.add(arcGlow, arcCore, arcPulseOrb);
        arcProgress = 0;
        group.add(arcGroup);
      }

      var tmpPos = new THREE.Vector3();
      var tmpScale = new THREE.Vector3();
      var tmpMat = new THREE.Matrix4();
      var tmpCol = new THREE.Color();

      function update(time, dt, alt, hoveredId, selectedId, histAId, histBId) {
        // Shrink markers proportionally as camera descends to street/city satellite altitude!
        var zScale = THREE.MathUtils.clamp(alt / 2.2, 0.045, 0.92);
        bloomMat.uniforms.uZoomScale.value = THREE.MathUtils.clamp(alt / 2.0, 0.25, 1.0);
        var focusEntry = null;

        for (var i = 0; i < count; i++) {
          var e = entries[i];
          var id = e.location.id;
          var isHistA = id === histAId;
          var isHistB = id === histBId;
          var isSelected = id === selectedId || isHistA || isHistB;
          var isHovered = id === hoveredId;
          var target = isSelected ? 1.0 : isHovered ? 0.65 : 0.0;
          e.emphasis += (target - e.emphasis) * Math.min(1, dt * 10);
          var k = e.emphasis;

          if (id === selectedId || isHistB || (!selectedId && !histBId && isHovered)) focusEntry = e;

          var stemScaleY = (1.0 + k * 0.85) * zScale;
          var stemScaleXZ = (1.0 + k * 0.45) * zScale;
          tmpPos.copy(e.surfacePos);
          tmpScale.set(stemScaleXZ, stemScaleY, stemScaleXZ);
          tmpMat.compose(tmpPos, e.quat, tmpScale);
          stemsMesh.setMatrixAt(i, tmpMat);

          var orbY = baseStemH * stemScaleY;
          e.currentTipPos.copy(e.surfacePos).addScaledVector(e.normal, orbY);
          e.pickCenter.copy(e.surfacePos).addScaledVector(e.normal, orbY * 0.72);

          var pulse = 1.0 + (k > 0.1 ? 0.12 : 0.05) * Math.sin(time * 3.0 + e.phase * 6.28);
          var coreScale = (0.88 + k * 0.68) * pulse * zScale;
          tmpScale.set(coreScale, coreScale, coreScale);
          tmpMat.compose(e.currentTipPos, e.quat, tmpScale);
          coresMesh.setMatrixAt(i, tmpMat);

          var activeColor = isHistA ? CYAN : isHistB ? AMBER : e.baseColor;
          coresMesh.setColorAt(i, tmpCol.copy(activeColor).lerp(WHITE, 0.28 + k * 0.48));

          // Surface pad scales with zoom
          tmpPos.copy(e.surfacePos).addScaledVector(e.normal, 0.001 * zScale);
          tmpScale.set(zScale * (1 + k * 0.4), zScale, zScale * (1 + k * 0.4));
          tmpMat.compose(tmpPos, e.quat, tmpScale);
          padsMesh.setMatrixAt(i, tmpMat);

          // Expanding surface sonar ring (only strong on wonders & emphasized markers to keep Europe clean!)
          var showRing = k > 0.05 || e.location.category !== 'Capital';
          if (showRing) {
            var waveSpeed = isSelected ? 1.35 : 0.65;
            var cyc = (((time * waveSpeed + e.phase) % 1) + 1) % 1;
            var rs = (0.85 + cyc * (1.45 + k * 1.6)) * zScale;
            tmpPos.copy(e.surfacePos).addScaledVector(e.normal, 0.0016 * zScale);
            tmpScale.set(rs, zScale, rs);
            tmpMat.compose(tmpPos, e.quat, tmpScale);
            ringsMesh.setMatrixAt(i, tmpMat);
            ringsMesh.setColorAt(i, tmpCol.copy(activeColor).multiplyScalar((1.0 - cyc) * (0.42 + k * 0.58)));
          } else {
            tmpScale.set(0.0001, 0.0001, 0.0001);
            tmpMat.compose(e.surfacePos, e.quat, tmpScale);
            ringsMesh.setMatrixAt(i, tmpMat);
          }

          bloomPositions[i * 3] = e.currentTipPos.x;
          bloomPositions[i * 3 + 1] = e.currentTipPos.y;
          bloomPositions[i * 3 + 2] = e.currentTipPos.z;
          bloomColors[i * 3] = activeColor.r;
          bloomColors[i * 3 + 1] = activeColor.g;
          bloomColors[i * 3 + 2] = activeColor.b;
          bloomScales[i] = (0.72 + k * 0.95) * pulse;
          bloomOpacities[i] = 0.52 + k * 0.48;
        }

        padsMesh.instanceMatrix.needsUpdate = true;
        stemsMesh.instanceMatrix.needsUpdate = true;
        coresMesh.instanceMatrix.needsUpdate = true;
        if (coresMesh.instanceColor) coresMesh.instanceColor.needsUpdate = true;
        ringsMesh.instanceMatrix.needsUpdate = true;
        if (ringsMesh.instanceColor) ringsMesh.instanceColor.needsUpdate = true;
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        scaleAttr.needsUpdate = true;
        opaAttr.needsUpdate = true;

        if (focusEntry && focusEntry.emphasis > 0.05) {
          var cyc2 = (((time * 1.4 + focusEntry.phase + 0.5) % 1) + 1) % 1;
          var rs2 = (1.0 + cyc2 * 3.0) * zScale;
          activeRing.visible = true;
          activeRing.position.copy(focusEntry.surfacePos).addScaledVector(focusEntry.normal, 0.002 * zScale);
          activeRing.quaternion.copy(focusEntry.quat);
          activeRing.scale.set(rs2, zScale, rs2);
          activeRingMat.color.copy(focusEntry.baseColor).lerp(WHITE, 0.4);
          activeRingMat.opacity = (1.0 - cyc2) * 0.85 * focusEntry.emphasis;
        } else {
          activeRing.visible = false;
        }

        if (arcCore && arcGlow && arcCurve) {
          if (arcProgress < 1) {
            arcProgress = Math.min(1, arcProgress + dt * 1.35);
            var eased = 1 - Math.pow(1 - arcProgress, 3);
            var tc = arcCore.geometry.index ? arcCore.geometry.index.count : 0;
            var tg = arcGlow.geometry.index ? arcGlow.geometry.index.count : 0;
            arcCore.geometry.setDrawRange(0, Math.floor((tc * eased) / 3) * 3);
            arcGlow.geometry.setDrawRange(0, Math.floor((tg * eased) / 3) * 3);
          }
          if (arcPulseOrb) {
            var pulseT = (time * 0.28) % 1.0;
            arcPulseOrb.visible = arcProgress >= 0.85;
            if (arcPulseOrb.visible) {
              arcCurve.getPoint(pulseT, arcPulseOrb.position);
              arcPulseOrb.scale.setScalar(THREE.MathUtils.clamp(zScale * 1.1, 0.25, 1.1));
            }
          }
        }
      }

      return {
        group: group, entries: entries, update: update,
        showArc: showArc, clearArc: clearArc, bloomMat: bloomMat,
        get: function (id) { return byId[id] || null; }
      };
    }

    // --- OrbitControls (Google Earth altitude-scaled zoom & drag!) ---
    var controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.85;
    controls.minDistance = 2.018; // Deep street/city aerial satellite view (~57 km altitude!)
    controls.maxDistance = 11.5;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI - 0.08;
    controls.target.set(0, 0, 0);
    controls.update();

    // --- Smooth Spherical Camera Flight ---
    var flight = {
      active: false, elapsed: 0, duration: 1.15,
      startDir: new THREE.Vector3(), targetDir: new THREE.Vector3(),
      startDist: 6, targetDist: 3.3, angle: 0, lift: 0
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
      flight.lift = flight.angle > 0.65 ? Math.min(1.4, (flight.angle / Math.PI) * 1.4) : 0;
      flight.duration = THREE.MathUtils.clamp((duration || 1.1) + flight.angle * 0.16, 0.75, 1.55);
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
      // Exponential-feel distance interpolation when zooming deeply into a city!
      var logStart = Math.log(Math.max(0.01, flight.startDist - GLOBE_RADIUS));
      var logEnd = Math.log(Math.max(0.01, flight.targetDist - GLOBE_RADIUS));
      var alt = Math.exp(THREE.MathUtils.lerp(logStart, logEnd, t));
      var dist = GLOBE_RADIUS + alt + Math.sin(Math.PI * t) * flight.lift;
      camera.position.copy(fDir).multiplyScalar(dist);
      controls.update();
      if (raw >= 1) flight.active = false;
    }

    function framedDirection(loc, aerial) {
      var latOff = isMobile() ? (aerial ? -0.35 : -7.5) : 0;
      return latLngToVector3(THREE.MathUtils.clamp(loc.lat + latOff, -84, 84), loc.lng, 1).normalize();
    }

    // --- Analytical Picking Across All 217 Landmarks ---
    var raycaster = new THREE.Raycaster();
    var ndc = new THREE.Vector2();
    var down = { x: 0, y: 0, time: 0, moved: false };
    var hoverCursor = { x: 0, y: 0, dirty: false, overCanvas: false };
    var camToMarker = new THREE.Vector3();
    var projVec = new THREE.Vector3();

    function dismissHint() {
      if (interactionHint) interactionHint.classList.add('is-faded');
    }

    function isFrontFacing(entry, threshold) {
      camToMarker.copy(camera.position).sub(entry.surfacePos).normalize();
      return entry.normal.dot(camToMarker) > threshold;
    }

    function pickMarker(clientX, clientY, isTouch) {
      var rect = renderer.domElement.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);

      var alt = Math.max(0.015, camera.position.length() - GLOBE_RADIUS);
      var hitRadius = GLOBE_RADIUS * (isTouch ? 0.055 : 0.038) * THREE.MathUtils.clamp(alt / 3.0, 0.05, 1.35);
      var bestDistSq = hitRadius * hitRadius;
      var bestLoc = null;
      var list = markers.entries;

      for (var i = 0; i < list.length; i++) {
        var entry = list[i];
        if (!isFrontFacing(entry, 0.1)) continue;
        var dSq = raycaster.ray.distanceSqToPoint(entry.pickCenter);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestLoc = entry.location;
        }
      }
      return bestLoc;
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
        hoverCursor.x = e.clientX;
        hoverCursor.y = e.clientY;
        hoverCursor.overCanvas = true;
        hoverCursor.dirty = true;
      } else {
        hoverCursor.overCanvas = false;
        hoverCursor.dirty = false;
        if (!e.target.closest || !e.target.closest('.location-item')) {
          state.hoveredLocation = null;
          canvasContainer.classList.remove('is-pointer');
        }
      }
    });

    window.addEventListener('pointerup', function (e) {
      if (!state.isPointerDown) return;
      state.isPointerDown = false;
      state.lastInteractionTime = performance.now();
      canvasContainer.classList.remove('is-dragging');
      var quick = performance.now() - down.time < 450;
      if (!down.moved && quick && e.target === renderer.domElement) {
        var loc = pickMarker(e.clientX, e.clientY, e.pointerType === 'touch');
        if (loc) {
          if (state.historyOpen) {
            setHistoryDestinationB(loc);
          } else if (state.selectedLocation && state.selectedLocation.id === loc.id) {
            toggleAerialZoom();
          } else {
            selectLocation(loc);
          }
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

    // --- Left Atlas List & Mobile Chips ---
    function getFilteredLocations() {
      var q = state.searchQuery.trim().toLowerCase();
      return WORLD_DATA.filter(function (loc) {
        if (state.activeFilter !== 'all' && loc.category !== state.activeFilter) return false;
        if (state.activeRegion !== 'all' && loc.region !== state.activeRegion) return false;
        if (!q) return true;
        return (
          loc.name.toLowerCase().indexOf(q) !== -1 ||
          loc.country.toLowerCase().indexOf(q) !== -1 ||
          loc.culture.toLowerCase().indexOf(q) !== -1 ||
          (loc.heroes && loc.heroes.join(' ').toLowerCase().indexOf(q) !== -1) ||
          (loc.mustSee && loc.mustSee.join(' ').toLowerCase().indexOf(q) !== -1) ||
          (loc.museums && loc.museums.join(' ').toLowerCase().indexOf(q) !== -1)
        );
      });
    }

    function el(tag, className, text) {
      var n = document.createElement(tag);
      if (className) n.className = className;
      if (text !== undefined) n.textContent = text;
      return n;
    }

    function renderList() {
      var list = getFilteredLocations();
      locationsCountEl.textContent = String(list.length);
      locationsListEl.innerHTML = '';

      if (list.length === 0) {
        locationsListEl.appendChild(el('div', 'empty-results', 'No destinations match "' + state.searchQuery + '"'));
      } else {
        var frag = document.createDocumentFragment();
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
          content.appendChild(el('span', 'loc-summary', loc.highlight));
          btn.appendChild(el('span', 'loc-beacon'));
          btn.appendChild(content);

          btn.addEventListener('mouseenter', function () { state.hoveredLocation = loc; });
          btn.addEventListener('mouseleave', function () {
            if (state.hoveredLocation && state.hoveredLocation.id === loc.id) state.hoveredLocation = null;
          });
          btn.addEventListener('click', function () {
            if (state.historyOpen) {
              setHistoryDestinationB(loc);
            } else {
              selectLocation(loc);
            }
            if (state.mobileDrawerOpen) setDrawer(false);
          });
          frag.appendChild(btn);
        });
        locationsListEl.appendChild(frag);
      }

      // Render top 40 filtered items in mobile quick-select chip bar for crisp touch scroll performance
      renderChips(list.slice(0, 45));
    }

    function renderChips(list) {
      mobileChipsEl.innerHTML = '';
      var frag = document.createDocumentFragment();
      list.forEach(function (loc) {
        var chip = el('button', 'mobile-chip');
        chip.type = 'button';
        chip.dataset.id = loc.id;
        chip.style.setProperty('--chip-color', loc.color);
        var sel = !!(state.selectedLocation && state.selectedLocation.id === loc.id);
        chip.classList.toggle('is-selected', sel);
        chip.appendChild(el('span', 'mobile-chip-dot'));
        chip.appendChild(el('span', '', loc.name));
        chip.addEventListener('click', function () {
          if (state.historyOpen) setHistoryDestinationB(loc);
          else selectLocation(loc);
        });
        frag.appendChild(chip);
      });
      mobileChipsEl.appendChild(frag);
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
      });
    }

    // --- Country Profile Details (Culture, Heroes, Must-See & Museums) ---
    function fillBulletList(ul, items, dotClass) {
      ul.innerHTML = '';
      var frag = document.createDocumentFragment();
      (items || []).forEach(function (text) {
        var li = el('li', 'bullet-item');
        li.appendChild(el('span', 'bullet-dot' + (dotClass ? ' ' + dotClass : '')));
        li.appendChild(el('span', '', text));
        frag.appendChild(li);
      });
      ul.appendChild(frag);
    }

    function setDetailTab(tabName) {
      detailTabBtns.forEach(function (b) {
        var active = b.dataset.tab === tabName;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      Object.keys(detailTabPanes).forEach(function (k) {
        detailTabPanes[k].classList.toggle('is-active', k === tabName);
      });
    }

    detailTabBtns.forEach(function (b) {
      b.addEventListener('click', function () { setDetailTab(b.dataset.tab); });
    });

    function fillDetails(loc) {
      detailCategory.textContent = loc.category;
      detailCategory.style.color = loc.color;
      detailCategory.style.borderColor = loc.color + '66';
      detailCategory.style.backgroundColor = loc.color + '22';
      detailCountry.textContent = loc.country;
      detailRegion.textContent = '· ' + loc.region;
      detailName.textContent = loc.name;
      detailShort.textContent = loc.shortDesc;
      detailDescription.textContent = loc.description;
      detailCulture.textContent = loc.culture;
      detailCoords.textContent = formatCoordinates(loc.lat, loc.lng);
      detailTime.textContent = formatLocalTime(loc.utcOffset);
      detailElevation.textContent = loc.elevation;
      detailHighlight.textContent = loc.highlight;

      fillBulletList(detailHeroesList, loc.heroes, '');
      fillBulletList(detailMustSeeList, loc.mustSee, 'is-emerald');
      fillBulletList(detailMuseumsList, loc.museums, 'is-violet');

      zoomToggleLabel.textContent = state.isAerialZoom ? 'Pull Back' : 'Aerial Zoom';
      detailPanel.classList.remove('is-hidden');
    }

    function selectLocation(loc) {
      if (state.historyOpen) closeHistoryPanel(false);
      var prev = state.selectedLocation;
      state.selectedLocation = loc;
      state.isAerialZoom = false;
      dismissHint();
      if (prev && prev.id !== loc.id) markers.showArc(prev, loc, false);
      else if (!prev) markers.clearArc();
      fillDetails(loc);
      syncSelection();
      flyTo(framedDirection(loc, false), focusDistance(false), 1.1);
    }

    function toggleAerialZoom() {
      if (!state.selectedLocation) return;
      state.isAerialZoom = !state.isAerialZoom;
      zoomToggleLabel.textContent = state.isAerialZoom ? 'Pull Back' : 'Aerial Zoom';
      flyTo(framedDirection(state.selectedLocation, state.isAerialZoom), focusDistance(state.isAerialZoom), 1.05);
    }

    function clearSelection(flyOut) {
      if (state.historyOpen) closeHistoryPanel(false);
      var dir = camera.position.clone().normalize();
      state.selectedLocation = null;
      state.isAerialZoom = false;
      markers.clearArc();
      detailPanel.classList.add('is-hidden');
      syncSelection();
      if (flyOut) {
        var lat = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / DEG2RAD, -25, 28);
        var lng = Math.atan2(dir.z, -dir.x) / DEG2RAD - 180;
        flyTo(latLngToVector3(lat, lng, 1).normalize(), overviewDistance(), 1.0);
      }
    }

    function step(delta) {
      var list = getFilteredLocations();
      if (list.length === 0) list = WORLD_DATA;
      if (!state.selectedLocation) { selectLocation(list[0]); return; }
      var idx = list.findIndex(function (l) { return l.id === state.selectedLocation.id; });
      if (idx === -1) { selectLocation(list[0]); return; }
      selectLocation(list[(idx + delta + list.length) % list.length]);
    }

    // --- Google Maps–Style Bilateral Historical Chronicle (A <-> B) ---
    function populateHistorySelectors() {
      var sorted = WORLD_DATA.slice().sort(function (a, b) {
        var cmp = a.country.localeCompare(b.country);
        return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
      });
      var fragA = document.createDocumentFragment();
      var fragB = document.createDocumentFragment();
      sorted.forEach(function (loc) {
        var label = loc.country + ' — ' + loc.name;
        var optA = document.createElement('option');
        optA.value = loc.id;
        optA.textContent = label;
        fragA.appendChild(optA);

        var optB = document.createElement('option');
        optB.value = loc.id;
        optB.textContent = label;
        fragB.appendChild(optB);
      });
      histSelectA.innerHTML = '';
      histSelectB.innerHTML = '';
      histSelectA.appendChild(fragA);
      histSelectB.appendChild(fragB);

      // Famous historical pairs quick strip
      famousPairsStrip.innerHTML = '';
      var pairs = HISTORY_API ? HISTORY_API.FAMOUS_PAIRS : [];
      var pFrag = document.createDocumentFragment();
      pairs.forEach(function (pair) {
        var chip = el('button', 'pair-chip', pair.label);
        chip.type = 'button';
        chip.addEventListener('click', function () {
          var a = byIdMap[pair.a];
          var b = byIdMap[pair.b];
          if (a && b) showHistoricalPair(a, b);
        });
        pFrag.appendChild(chip);
      });
      famousPairsStrip.appendChild(pFrag);
    }

    function frameMidpoint(locA, locB) {
      var vA = latLngToVector3(locA.lat, locA.lng, 1).normalize();
      var vB = latLngToVector3(locB.lat, locB.lng, 1).normalize();
      var angle = vA.angleTo(vB);
      var mid = vA.clone().add(vB);
      if (mid.lengthSq() < 1e-4) mid.copy(vA);
      else mid.normalize();
      var dist = THREE.MathUtils.clamp(2.95 + angle * 1.45, 3.15, isMobile() ? 7.4 : 6.8);
      flyTo(mid, dist, 1.15);
    }

    function showHistoricalPair(locA, locB) {
      if (!locA || !locB) return;
      state.historyLocA = locA;
      state.historyLocB = locB;
      histSelectA.value = locA.id;
      histSelectB.value = locB.id;

      var chronicle = HISTORY_API ? HISTORY_API.getConnection(locA, locB) : null;
      if (chronicle) {
        histEra.textContent = chronicle.era;
        histBadge.textContent = chronicle.badge;
        histDistance.textContent = formatKm(chronicle.distanceKm);
        histTitle.textContent = chronicle.title;
        histSummary.textContent = chronicle.summary;
        histPeoples.textContent = chronicle.peoples;

        histMilestones.innerHTML = '';
        var mFrag = document.createDocumentFragment();
        (chronicle.milestones || []).forEach(function (m) {
          var li = el('li', 'timeline-item');
          li.appendChild(el('span', 'timeline-year', m.year + ':'));
          li.appendChild(document.createTextNode(m.event));
          mFrag.appendChild(li);
        });
        histMilestones.appendChild(mFrag);
      }

      markers.showArc(locA, locB, true);
      frameMidpoint(locA, locB);
    }

    function openHistoryPanel(optLocA, optLocB) {
      dismissHint();
      state.historyOpen = true;
      state.selectedLocation = null;
      state.isAerialZoom = false;
      detailPanel.classList.add('is-hidden');
      historyPanel.classList.remove('is-hidden');
      btnHistory.classList.add('is-active');
      btnHistory.setAttribute('aria-pressed', 'true');
      syncSelection();

      var a = optLocA || state.historyLocA;
      var b = optLocB || state.historyLocB;
      if (a.id === b.id) {
        b = (a.id === 'rome' ? byIdMap['cairo'] : byIdMap['rome']) || WORLD_DATA[0];
      }
      showHistoricalPair(a, b);
    }

    function setHistoryDestinationB(loc) {
      if (!loc) return;
      if (state.historyLocA && state.historyLocA.id === loc.id) return;
      showHistoricalPair(state.historyLocA, loc);
    }

    function closeHistoryPanel(flyOut) {
      state.historyOpen = false;
      historyPanel.classList.add('is-hidden');
      btnHistory.classList.remove('is-active');
      btnHistory.setAttribute('aria-pressed', 'false');
      markers.clearArc();
      if (flyOut) {
        var dir = camera.position.clone().normalize();
        var lat = THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) / DEG2RAD, -25, 28);
        var lng = Math.atan2(dir.z, -dir.x) / DEG2RAD - 180;
        flyTo(latLngToVector3(lat, lng, 1).normalize(), overviewDistance(), 1.0);
      }
    }

    // --- Event Listeners ---
    function setDrawer(open) {
      state.mobileDrawerOpen = open;
      locationsPanel.classList.toggle('is-mobile-open', open);
      btnToggleDrawer.setAttribute('aria-expanded', String(open));
    }

    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value || '';
        renderList();
      });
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

    regionChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        regionChips.forEach(function (c) { c.classList.remove('is-active'); });
        chip.classList.add('is-active');
        state.activeRegion = chip.dataset.region;
        renderList();
      });
    });

    btnToggleDrawer.addEventListener('click', function () { setDrawer(!state.mobileDrawerOpen); });
    btnMobileHistory.addEventListener('click', function () {
      if (state.mobileDrawerOpen) setDrawer(false);
      if (state.historyOpen) closeHistoryPanel(false);
      else openHistoryPanel(state.selectedLocation || state.historyLocA, state.historyLocB);
    });

    btnCloseDetail.addEventListener('click', function () { clearSelection(true); });
    btnPrevLoc.addEventListener('click', function () { step(-1); });
    btnNextLoc.addEventListener('click', function () { step(1); });
    btnZoomToggle.addEventListener('click', toggleAerialZoom);
    btnOpenHistoryFromDetail.addEventListener('click', function () {
      var startLoc = state.selectedLocation || state.historyLocA;
      var partner = (startLoc.id === 'rome' ? byIdMap['cairo'] : startLoc.id === 'athens' ? byIdMap['tehran'] : byIdMap['rome']) || state.historyLocB;
      openHistoryPanel(startLoc, partner);
    });

    btnHistory.addEventListener('click', function () {
      if (state.historyOpen) closeHistoryPanel(false);
      else openHistoryPanel(state.selectedLocation || state.historyLocA, state.historyLocB);
    });
    btnCloseHistory.addEventListener('click', function () { closeHistoryPanel(true); });
    histSelectA.addEventListener('change', function () {
      var a = byIdMap[histSelectA.value];
      if (a) showHistoricalPair(a, state.historyLocB);
    });
    histSelectB.addEventListener('change', function () {
      var b = byIdMap[histSelectB.value];
      if (b) showHistoricalPair(state.historyLocA, b);
    });
    btnHistSwap.addEventListener('click', function () {
      showHistoricalPair(state.historyLocB, state.historyLocA);
    });

    btnAutoRotate.addEventListener('click', function () {
      state.autoRotateEnabled = !state.autoRotateEnabled;
      if (state.autoRotateEnabled && (state.selectedLocation || state.historyOpen)) {
        clearSelection(false);
      }
      btnAutoRotate.classList.toggle('is-active', state.autoRotateEnabled);
      btnAutoRotate.setAttribute('aria-pressed', String(state.autoRotateEnabled));
    });

    btnTiles.addEventListener('click', function () {
      state.tilesEnabled = !state.tilesEnabled;
      tileEngine.setEnabled(state.tilesEnabled);
      btnTiles.classList.toggle('is-active', state.tilesEnabled);
      btnTiles.setAttribute('aria-pressed', String(state.tilesEnabled));
    });

    btnCityLights.addEventListener('click', function () {
      state.cityLightsEnabled = !state.cityLightsEnabled;
      btnCityLights.classList.toggle('is-active', state.cityLightsEnabled);
      btnCityLights.setAttribute('aria-pressed', String(state.cityLightsEnabled));
    });

    btnGrid.addEventListener('click', function () {
      state.gridEnabled = !state.gridEnabled;
      planetaryGrid.visible = state.gridEnabled;
      btnGrid.classList.toggle('is-active', state.gridEnabled);
      btnGrid.setAttribute('aria-pressed', String(state.gridEnabled));
    });

    btnSunMode.addEventListener('click', function () {
      state.sunModeIndex = (state.sunModeIndex + 1) % SUN_MODES.length;
      sunModeLabel.textContent = 'Sun: ' + SUN_MODES[state.sunModeIndex].name;
      btnSunMode.classList.toggle('is-active', state.sunModeIndex !== 0);
    });

    function applyQuality(hd) {
      state.hdQuality = !!hd;
      pixelRatio = computeTargetPixelRatio();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight);
      starMat.uniforms.uPixelRatio.value = pixelRatio;
      markers.bloomMat.uniforms.uPixelRatio.value = pixelRatio;
      tileEngine.setMaxZoom(state.hdQuality ? 13 : 11);
      qualityLabel.textContent = state.hdQuality ? 'Perf: HD' : 'Perf: Eco';
      btnQuality.classList.toggle('is-active', state.hdQuality);
      btnQuality.setAttribute('aria-pressed', String(state.hdQuality));
    }

    btnQuality.addEventListener('click', function () { applyQuality(!state.hdQuality); });

    btnReset.addEventListener('click', function () {
      state.autoRotateEnabled = true;
      btnAutoRotate.classList.add('is-active');
      btnAutoRotate.setAttribute('aria-pressed', 'true');
      clearSelection(true);
    });

    window.addEventListener('keydown', function (e) {
      if (document.activeElement === searchInput || document.activeElement === histSelectA || document.activeElement === histSelectB) {
        if (e.key === 'Escape') { document.activeElement.blur(); }
        return;
      }
      if (e.key === 'Escape') {
        if (state.historyOpen) closeHistoryPanel(true);
        else if (state.selectedLocation) clearSelection(true);
      } else if (e.key === 'ArrowRight' && state.selectedLocation) {
        step(1);
      } else if (e.key === 'ArrowLeft' && state.selectedLocation) {
        step(-1);
      } else if (e.key === ' ' && document.activeElement === document.body) {
        e.preventDefault();
        btnAutoRotate.click();
      }
    });

    // --- HUD Status & Projected Tooltip ---
    function interacting(now) {
      return state.isPointerDown || now - state.lastInteractionTime < IDLE_RESUME_MS;
    }

    var lastStatus = '';
    function updateStatus(now) {
      var cls = '';
      var text;
      var tileZ = state.tilesEnabled ? tileEngine.getActiveMaxZoom() : 0;
      var tileBadge = tileZ >= 4 ? ' · Sat z' + tileZ : '';

      if (state.historyOpen && state.historyLocA && state.historyLocB) {
        cls = 'is-focused';
        text = state.historyLocA.name + ' ↔ ' + state.historyLocB.name;
      } else if (state.selectedLocation) {
        cls = 'is-focused';
        text = state.selectedLocation.name + tileBadge;
      } else if (!state.autoRotateEnabled) {
        text = 'Auto-Spin Off' + tileBadge;
      } else if (interacting(now) || state.hoveredLocation) {
        text = 'Exploring' + tileBadge;
      } else {
        cls = 'is-active';
        text = 'Auto-Rotate' + tileBadge;
      }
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
      var loc = state.hoveredLocation || (state.historyOpen ? null : state.selectedLocation);
      if (!loc) { hideTooltip(); tooltipLocId = null; return; }
      var entry = markers.get(loc.id);
      if (!entry || !isFrontFacing(entry, 0.14)) { hideTooltip(); return; }

      projVec.copy(entry.currentTipPos).project(camera);
      var W = window.innerWidth, H = window.innerHeight;
      var x = (projVec.x * 0.5 + 0.5) * W;
      var y = (-projVec.y * 0.5 + 0.5) * H;
      var mob = isMobile();
      var minX = mob ? 112 : 135;
      var minY = mob ? 168 : 96;
      var maxY = mob ? H * 0.48 : H - 90;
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
      tooltipEl.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%, calc(-100% - 14px))';
      tooltipEl.classList.add('is-visible');
      tooltipEl.setAttribute('aria-hidden', 'false');
    }

    // --- Sun Direction ---
    var WORLD_UP = new THREE.Vector3(0, 1, 0);
    var vRight = new THREE.Vector3();
    var vUp = new THREE.Vector3();
    var vCam = new THREE.Vector3();

    function updateSun(time, dt) {
      var mode = SUN_MODES[state.sunModeIndex].mode;
      vCam.copy(camera.position).normalize();
      vRight.crossVectors(WORLD_UP, vCam);
      if (vRight.lengthSq() < 1e-6) vRight.set(1, 0, 0);
      else vRight.normalize();

      if (mode === 'twilight') {
        targetSun.copy(latLngToVector3(19, -42 + Math.sin(time * 0.04) * 18, 1)).normalize();
      } else if (mode === 'night') {
        targetSun.copy(vCam).multiplyScalar(-0.78).addScaledVector(vRight, 0.58).addScaledVector(WORLD_UP, 0.22).normalize();
      } else {
        vUp.crossVectors(vCam, vRight).normalize();
        targetSun.copy(vCam).multiplyScalar(0.76).addScaledVector(vRight, -0.48).addScaledVector(vUp, 0.36).normalize();
      }
      currentSun.lerp(targetSun, Math.min(1, dt * 3.5)).normalize();
      sharedUniforms.uSun.value.copy(currentSun);
    }

    window.addEventListener('resize', function () {
      var w = window.innerWidth, h = window.innerHeight;
      pixelRatio = computeTargetPixelRatio();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(w, h);
      starMat.uniforms.uPixelRatio.value = pixelRatio;
      markers.bloomMat.uniforms.uPixelRatio.value = pixelRatio;
    });

    populateHistorySelectors();
    renderList();

    // --- Main 60fps Render Loop ---
    var clock = new THREE.Clock();
    var lastTileCheck = 0;
    var slowAccum = 0, slowFrames = 0;

    function frame() {
      requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05);
      var time = clock.elapsedTime;
      var now = performance.now();

      // Gentle auto-FPS guard on older GPUs if HD Retina drops below ~34fps consistently
      if (state.hdQuality && pixelRatio > 1.05) {
        slowAccum += dt;
        slowFrames++;
        if (slowFrames >= 60) {
          if (slowAccum / slowFrames > 0.030) applyQuality(false);
          slowAccum = 0;
          slowFrames = 0;
        }
      }

      if (hoverCursor.dirty && hoverCursor.overCanvas && !state.isPointerDown && !flight.active) {
        hoverCursor.dirty = false;
        var hovered = pickMarker(hoverCursor.x, hoverCursor.y, false);
        state.hoveredLocation = hovered;
        canvasContainer.classList.toggle('is-pointer', !!hovered);
      }

      var shouldSpin =
        state.autoRotateEnabled &&
        !state.historyOpen &&
        !flight.active &&
        !state.selectedLocation &&
        !state.hoveredLocation &&
        !interacting(now);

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
        var curAlt = Math.max(0.015, camera.position.length() - GLOBE_RADIUS);
        // Smooth altitude-proportional rotation speed (Google Earth feel at street zoom!)
        controls.rotateSpeed = THREE.MathUtils.clamp(curAlt * 0.42, 0.004, 0.68);
        controls.zoomSpeed = THREE.MathUtils.clamp(0.45 + curAlt * 0.14, 0.55, 0.95);
        controls.update();
      }

      // Dynamic camera near/far planes for razor-sharp depth buffer from space to city blocks
      var alt = Math.max(0.012, camera.position.length() - GLOBE_RADIUS);
      var desiredNear = THREE.MathUtils.clamp(alt * 0.25, 0.002, 0.25);
      if (Math.abs(desiredNear - lastNear) / lastNear > 0.03) {
        camera.near = desiredNear;
        camera.far = Math.max(24, alt * 35 + 45);
        camera.updateProjectionMatrix();
        lastNear = desiredNear;
      }

      // Close-zoom daylight lift & cloud fade-out so zoomed cities show unobstructed HD satellite imagery
      var closeLift = 1.0 - THREE.MathUtils.smoothstep(alt, 0.14, 0.72);
      sharedUniforms.uCloseLift.value = closeLift;
      cloudsMat.uniforms.uOpacity.value = 0.66 * THREE.MathUtils.smoothstep(alt, 0.16, 0.90);
      clouds.rotation.y = time * 0.008;
      starMat.uniforms.uTime.value = time;

      state.cityLightsValue += ((state.cityLightsEnabled ? 1 : 0) - state.cityLightsValue) * Math.min(1, dt * 6);
      sharedUniforms.uCityLights.value = state.cityLightsValue;

      updateSun(time, dt);

      // Update Quadtree Satellite Tiles every 100ms
      if (now - lastTileCheck >= 100) {
        lastTileCheck = now;
        tileEngine.updateQuadtree(camera, window.innerHeight, now);
      }
      tileEngine.tick(dt);

      markers.update(
        time,
        dt,
        alt,
        state.hoveredLocation ? state.hoveredLocation.id : null,
        state.selectedLocation ? state.selectedLocation.id : null,
        state.historyOpen && state.historyLocA ? state.historyLocA.id : null,
        state.historyOpen && state.historyLocB ? state.historyLocB.id : null
      );

      updateStatus(now);
      updateTooltip();
      renderer.render(scene, camera);

      if (!booted) {
        booted = true;
        clearTimeout(watchdog);
        loadingScreen.classList.add('is-loaded');
        setTimeout(function () {
          streamEmbeddedTexturesAsync(maxAnisotropy, function (key, tex) {
            if (key === 'day') earthMat.uniforms.uDay.value = tex;
            else if (key === 'water') earthMat.uniforms.uWater.value = tex;
            else if (key === 'lights') sharedUniforms.uLights.value = tex;
            else if (key === 'topo') earthMat.uniforms.uTopo.value = tex;
            else if (key === 'clouds') cloudsMat.uniforms.uClouds.value = tex;
          });
        }, 70);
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
