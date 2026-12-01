import * as THREE from 'three';

const PLANET_CDN = 'https://cdn.jsdelivr.net/npm/three@0.169.0/examples/textures/planets';
const GLOBE_CDN = 'https://cdn.jsdelivr.net/npm/three-globe@2.31.1/example/img';

/**
 * Simplified continental coastline polygons in [lng, lat] degrees
 * Used to paint an instant, geographically aligned fallback texture on frame 0
 * while high-resolution 2048px NASA textures stream in seamlessly.
 */
const CONTINENT_POLYGONS = [
  // North America
  [[-168, 65], [-140, 70], [-110, 73], [-80, 70], [-62, 58], [-55, 48], [-70, 42], [-81, 25], [-97, 26], [-90, 18], [-79, 9], [-85, 11], [-105, 20], [-117, 32], [-124, 48], [-145, 60]],
  // Greenland
  [[-52, 60], [-42, 60], [-20, 70], [-18, 81], [-55, 82], [-70, 76]],
  // South America
  [[-79, 9], [-62, 10], [-50, 0], [-35, -6], [-39, -18], [-48, -28], [-65, -42], [-68, -54], [-75, -50], [-71, -30], [-70, -18], [-81, -5]],
  // Europe
  [[-10, 36], [-9, 43], [-4, 48], [5, 53], [10, 58], [18, 69], [32, 70], [45, 66], [55, 60], [42, 45], [28, 41], [23, 37], [15, 38], [3, 42], [-5, 36]],
  // UK & Ireland
  [[-6, 50], [2, 51], [-2, 58], [-7, 57]],
  // Africa
  [[-17, 15], [-13, 28], [-5, 35], [10, 37], [32, 31], [43, 12], [51, 11], [40, -10], [35, -24], [27, -33], [18, -34], [12, -17], [9, 4], [-8, 5]],
  // Madagascar
  [[44, -25], [47, -25], [50, -13], [46, -15]],
  // Asia & Middle East
  [[32, 31], [36, 37], [42, 42], [55, 60], [75, 72], [115, 73], [140, 70], [170, 66], [160, 55], [142, 50], [132, 42], [122, 38], [121, 23], [108, 16], [104, 1], [98, 16], [88, 22], [78, 8], [68, 23], [58, 25], [55, 22], [44, 13], [35, 28]],
  // Japan
  [[130, 31], [136, 34], [141, 41], [145, 44], [140, 43], [135, 36]],
  // Indonesia / Borneo / Java
  [[96, 5], [106, -6], [116, -8], [120, -2], [116, 6], [109, 2]],
  // Papua New Guinea
  [[132, -3], [148, -8], [150, -6], [141, -2]],
  // Australia
  [[114, -22], [115, -34], [131, -32], [138, -35], [147, -38], [153, -28], [145, -15], [142, -11], [136, -12], [129, -14], [122, -18]],
  // New Zealand
  [[166, -46], [174, -41], [178, -37], [172, -43]],
  // Antarctica
  [[-180, -89], [-180, -72], [-120, -73], [-62, -64], [-55, -74], [0, -70], [70, -68], [140, -66], [170, -72], [180, -75], [180, -89]]
];

// Major global night-light clusters [lng, lat, radius, intensity]
const NIGHT_CLUSTERS = [
  [-74, 40.7, 9, 1.0], [-87.6, 41.8, 8, 0.85], [-118.2, 34, 7, 0.9], [-122.4, 37.7, 6, 0.8],
  [-79.4, 43.6, 6, 0.75], [-99.1, 19.4, 6, 0.85], [-46.6, -23.5, 7, 0.9], [-43.2, -22.9, 6, 0.85],
  [-58.4, -34.6, 6, 0.8], [-0.1, 51.5, 8, 0.95], [2.35, 48.85, 9, 1.0], [12.5, 41.9, 7, 0.85],
  [8.7, 50.1, 9, 0.9], [-3.7, 40.4, 6, 0.8], [37.6, 55.7, 8, 0.9], [31.2, 30.0, 7, 0.95],
  [55.3, 25.2, 6, 0.9], [72.8, 19.0, 8, 0.95], [77.2, 28.6, 10, 1.0], [88.3, 22.5, 8, 0.85],
  [103.8, 1.35, 5, 0.9], [100.5, 13.7, 6, 0.85], [114.1, 22.3, 8, 0.95], [121.5, 31.2, 10, 1.0],
  [116.4, 39.9, 9, 0.95], [127.0, 37.5, 7, 0.95], [139.7, 35.7, 9, 1.0], [135.5, 34.7, 7, 0.9],
  [151.2, -33.8, 5, 0.8], [144.9, -37.8, 5, 0.75], [18.4, -33.9, 4, 0.7], [28.0, -26.2, 5, 0.75]
];

function lngLatToCanvas(lng, lat, width, height) {
  const x = ((lng + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

/**
 * Generates instant fallback CanvasTextures so the globe looks sharp on frame 0
 * and remains 100% functional even offline.
 */
function createProceduralFallbacks(maxAnisotropy) {
  const W = 1024;
  const H = 512;

  // 1. Day Albedo + Specular Water Mask
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = W;
  dayCanvas.height = H;
  const dCtx = dayCanvas.getContext('2d');

  // Deep ocean gradient by latitude
  const oceanGrad = dCtx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, '#dce8f2');
  oceanGrad.addColorStop(0.07, '#0d2b4e');
  oceanGrad.addColorStop(0.5, '#061c38');
  oceanGrad.addColorStop(0.92, '#0d2b4e');
  oceanGrad.addColorStop(1.0, '#e6eef5');
  dCtx.fillStyle = oceanGrad;
  dCtx.fillRect(0, 0, W, H);

  // Specular canvas (white = ocean, black = land)
  const specCanvas = document.createElement('canvas');
  specCanvas.width = W;
  specCanvas.height = H;
  const sCtx = specCanvas.getContext('2d');
  sCtx.fillStyle = '#d8d8d8';
  sCtx.fillRect(0, 0, W, H);

  // Land gradient by latitude (ice -> boreal -> desert -> tropical -> temperate -> ice)
  const landGrad = dCtx.createLinearGradient(0, 0, 0, H);
  landGrad.addColorStop(0.0, '#eef4f8');
  landGrad.addColorStop(0.14, '#496348');
  landGrad.addColorStop(0.28, '#3f6a3e');
  landGrad.addColorStop(0.37, '#9c8658');
  landGrad.addColorStop(0.5, '#2b592d');
  landGrad.addColorStop(0.65, '#6b7847');
  landGrad.addColorStop(0.86, '#56644f');
  landGrad.addColorStop(0.92, '#eef4f8');
  landGrad.addColorStop(1.0, '#f4f8fb');

  dCtx.save();
  dCtx.fillStyle = landGrad;
  dCtx.strokeStyle = 'rgba(26, 78, 110, 0.55)';
  dCtx.lineWidth = 2.0;
  sCtx.fillStyle = '#080808';

  for (const poly of CONTINENT_POLYGONS) {
    dCtx.beginPath();
    sCtx.beginPath();
    poly.forEach(([lng, lat], idx) => {
      const [x, y] = lngLatToCanvas(lng, lat, W, H);
      if (idx === 0) {
        dCtx.moveTo(x, y);
        sCtx.moveTo(x, y);
      } else {
        dCtx.lineTo(x, y);
        sCtx.lineTo(x, y);
      }
    });
    dCtx.closePath();
    dCtx.fill();
    dCtx.stroke();

    sCtx.closePath();
    sCtx.fill();
  }
  dCtx.restore();

  // 2. Night City Lights Canvas
  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = W;
  nightCanvas.height = H;
  const nCtx = nightCanvas.getContext('2d');
  nCtx.fillStyle = '#000000';
  nCtx.fillRect(0, 0, W, H);

  for (const [lng, lat, rad, intensity] of NIGHT_CLUSTERS) {
    const [cx, cy] = lngLatToCanvas(lng, lat, W, H);
    const r = rad * 2.2;
    const g = nCtx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(255, 224, 150, ${intensity})`);
    g.addColorStop(0.35, `rgba(255, 180, 75, ${intensity * 0.55})`);
    g.addColorStop(1, 'rgba(255, 140, 30, 0)');
    nCtx.fillStyle = g;
    nCtx.beginPath();
    nCtx.arc(cx, cy, r, 0, Math.PI * 2);
    nCtx.fill();
  }

  // 3. Neutral Normal Map Canvas
  const normCanvas = document.createElement('canvas');
  normCanvas.width = 64;
  normCanvas.height = 32;
  const nmCtx = normCanvas.getContext('2d');
  nmCtx.fillStyle = 'rgb(128, 128, 255)';
  nmCtx.fillRect(0, 0, 64, 32);

  // 4. Soft Clouds Canvas
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = W;
  cloudCanvas.height = H;
  const cCtx = cloudCanvas.getContext('2d');
  cCtx.clearRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    const x = ((i * 173.3) % 1) * W;
    const latBand = Math.sin(i * 12.9898) * 0.78;
    const y = (0.5 + latBand * 0.42) * H;
    const rx = 25 + ((i * 39.7) % 75);
    const ry = 6 + ((i * 17.1) % 16);
    const grad = cCtx.createRadialGradient(x, y, 0, x, y, rx);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    cCtx.save();
    cCtx.translate(x, y);
    cCtx.scale(1, ry / rx);
    cCtx.fillStyle = grad;
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  const configure = (tex, isSRGB) => {
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    dayMap: configure(new THREE.CanvasTexture(dayCanvas), true),
    nightMap: configure(new THREE.CanvasTexture(nightCanvas), true),
    specularMap: configure(new THREE.CanvasTexture(specCanvas), false),
    normalMap: configure(new THREE.CanvasTexture(normCanvas), false),
    cloudsMap: configure(new THREE.CanvasTexture(cloudCanvas), false)
  };
}

/**
 * Loads a texture with automatic mirror fallback if primary URL fails.
 */
function loadWithFallback(loader, urls, isSRGB, maxAnisotropy) {
  return new Promise((resolve) => {
    let idx = 0;
    const tryNext = () => {
      if (idx >= urls.length) {
        resolve(null);
        return;
      }
      const url = urls[idx++];
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.anisotropy = maxAnisotropy;
          resolve(tex);
        },
        undefined,
        () => tryNext()
      );
    };
    tryNext();
  });
}

/**
 * Returns instant fallback textures immediately and upgrades GPU uniforms seamlessly
 * as 2048px NASA Blue Marble, Black Marble City Lights, Normal, Specular, and Cloud maps finish loading.
 */
export function loadEarthTextures(renderer, onHighResReady) {
  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const fallbacks = createProceduralFallbacks(maxAnisotropy);

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');

  Promise.all([
    loadWithFallback(
      loader,
      [`${PLANET_CDN}/earth_atmos_2048.jpg`, `${GLOBE_CDN}/earth-blue-marble.jpg`],
      true,
      maxAnisotropy
    ),
    loadWithFallback(
      loader,
      [`${PLANET_CDN}/earth_lights_2048.png`, `${GLOBE_CDN}/earth-night.jpg`],
      true,
      maxAnisotropy
    ),
    loadWithFallback(
      loader,
      [`${PLANET_CDN}/earth_specular_2048.jpg`, `${GLOBE_CDN}/earth-water.png`],
      false,
      maxAnisotropy
    ),
    loadWithFallback(
      loader,
      [`${PLANET_CDN}/earth_normal_2048.jpg`],
      false,
      maxAnisotropy
    ),
    loadWithFallback(
      loader,
      [`${PLANET_CDN}/earth_clouds_1024.png`],
      false,
      maxAnisotropy
    )
  ]).then(([day, night, spec, normal, clouds]) => {
    onHighResReady({
      dayMap: day || fallbacks.dayMap,
      nightMap: night || fallbacks.nightMap,
      specularMap: spec || fallbacks.specularMap,
      normalMap: normal || fallbacks.normalMap,
      cloudsMap: clouds || fallbacks.cloudsMap
    });
  });

  return fallbacks;
}
