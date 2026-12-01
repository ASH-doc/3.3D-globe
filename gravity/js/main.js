import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { FEATURED_LOCATIONS, formatCoordinates, formatLocalTime } from './locations.js';
import { loadEarthTextures } from './textures.js';
import {
  createEarthMaterial,
  createCloudsMaterial,
  createAtmosphereMaterial,
  createStarfield
} from './shaders.js';
import { createMarkersSystem, latLngToVector3 } from './markers.js';

// --- Scene Constants ---
const GLOBE_RADIUS = 2.0;
const AUTO_ROTATE_SPEED_RAD = 0.085; // radians per second when active
const IDLE_RESUME_MS = 2200;

// --- DOM Elements ---
const canvasContainer = document.getElementById('canvas-container');
const loadingScreen = document.getElementById('loading-screen');
const loaderSubtitle = document.getElementById('loader-subtitle');

const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');

const locationsPanel = document.getElementById('locations-panel');
const locationsListEl = document.getElementById('locations-list');
const locationsCountEl = document.getElementById('locations-count');
const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
const mobileChipsEl = document.getElementById('mobile-chips');
const btnToggleDrawer = document.getElementById('btn-toggle-drawer');

const detailPanel = document.getElementById('detail-panel');
const detailCategory = document.getElementById('detail-category');
const detailCountry = document.getElementById('detail-country');
const detailName = document.getElementById('detail-name');
const detailShort = document.getElementById('detail-short');
const detailDescription = document.getElementById('detail-description');
const detailCoords = document.getElementById('detail-coords');
const detailTime = document.getElementById('detail-time');
const detailElevation = document.getElementById('detail-elevation');
const detailHighlight = document.getElementById('detail-highlight');
const btnCloseDetail = document.getElementById('btn-close-detail');
const btnPrevLoc = document.getElementById('btn-prev-loc');
const btnNextLoc = document.getElementById('btn-next-loc');
const btnZoomToggle = document.getElementById('btn-zoom-toggle');
const zoomToggleLabel = document.getElementById('zoom-toggle-label');

const tooltipEl = document.getElementById('globe-tooltip');
const tooltipDot = document.getElementById('tooltip-dot');
const tooltipCountry = document.getElementById('tooltip-country');
const tooltipName = document.getElementById('tooltip-name');
const tooltipDesc = document.getElementById('tooltip-desc');
const interactionHint = document.getElementById('interaction-hint');

const btnAutoRotate = document.getElementById('btn-autorotate');
const btnCityLights = document.getElementById('btn-citylights');
const btnSunMode = document.getElementById('btn-sunmode');
const sunModeLabel = document.getElementById('sunmode-label');
const btnReset = document.getElementById('btn-reset');

// --- Application State ---
const state = {
  autoRotateEnabled: true,
  cityLightsEnabled: true,
  cityLightsValue: 1.0,
  sunModeIndex: 0, // 0: Twilight, 1: Night Showcase, 2: Bright Day
  activeFilter: 'all',
  hoveredLocation: null,
  selectedLocation: null,
  isCloseZoom: false,
  isPointerDown: false,
  lastInteractionTime: -Infinity,
  currentSpinSpeed: AUTO_ROTATE_SPEED_RAD,
  mobileDrawerOpen: false
};

const SUN_MODES = [
  { name: 'Twilight', mode: 'twilight' },
  { name: 'Night Glow', mode: 'night' },
  { name: 'Daylight', mode: 'day' }
];

// --- Renderer, Scene, Camera ---
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
canvasContainer.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#030712');

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  240
);

function getOverviewDistance() {
  return window.innerWidth <= 768 ? 7.15 : 6.15;
}

function getFocusDistance(closer = false) {
  if (closer) {
    return window.innerWidth <= 768 ? 3.35 : 2.98;
  }
  return window.innerWidth <= 768 ? 4.35 : 3.78;
}

// Initial orbital vantage overlooking Atlantic, Europe, Africa & Americas twilight
const initialDir = latLngToVector3(22, 14, 1).normalize();
camera.position.copy(initialDir).multiplyScalar(getOverviewDistance());

// Soft scene lights (for subtle standard fill)
const ambientLight = new THREE.AmbientLight('#8bb8ff', 0.45);
scene.add(ambientLight);

// Initial Sun Direction: dramatic diagonal solar terminator showcasing both sunlit Earth & night city lights
const targetSunDirection = latLngToVector3(20, -48, 1).normalize();
const currentSunDirection = targetSunDirection.clone();

// --- Starfield ---
const starfield = createStarfield(2500);
scene.add(starfield);

// --- Globe Assembly ---
const globeGroup = new THREE.Group();
scene.add(globeGroup);

const initialTextures = loadEarthTextures(renderer, (highRes) => {
  earthMaterial.uniforms.uDayMap.value = highRes.dayMap;
  earthMaterial.uniforms.uNightMap.value = highRes.nightMap;
  earthMaterial.uniforms.uSpecularMap.value = highRes.specularMap;
  earthMaterial.uniforms.uNormalMap.value = highRes.normalMap;
  cloudsMaterial.uniforms.uCloudsMap.value = highRes.cloudsMap;
  earthMaterial.needsUpdate = true;
  cloudsMaterial.needsUpdate = true;
});

const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 96);
earthGeo.computeTangents();
const earthMaterial = createEarthMaterial(initialTextures, currentSunDirection);
const earthMesh = new THREE.Mesh(earthGeo, earthMaterial);
globeGroup.add(earthMesh);

const cloudsGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.012, 72, 72);
const cloudsMaterial = createCloudsMaterial(initialTextures.cloudsMap, currentSunDirection);
const cloudsMesh = new THREE.Mesh(cloudsGeo, cloudsMaterial);
globeGroup.add(cloudsMesh);

const atmosphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.135, 64, 64);
const atmosphereMaterial = createAtmosphereMaterial(currentSunDirection);
const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMaterial);
globeGroup.add(atmosphereMesh);

// --- Glowing 3D Markers ---
const markers = createMarkersSystem(FEATURED_LOCATIONS, GLOBE_RADIUS);
globeGroup.add(markers.group);

// --- Post-Processing (Gentle Bloom on Markers) ---
const composer = new EffectComposer(renderer);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.52, // gentle strength
  0.46, // smooth radius
  0.86  // high luminance threshold so only HDR markers & bright city cores bloom
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// --- Touch-Friendly Orbit Controls ---
const controls = new OrbitControls(camera, renderer.domElement);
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

// Adjust drag sensitivity nicely as user zooms closer
function syncControlsSpeedWithZoom() {
  const dist = camera.position.length();
  const zoomRatio = THREE.MathUtils.clamp((dist - 2.4) / 4.5, 0.28, 1.0);
  controls.rotateSpeed = 0.64 * zoomRatio;
}

// --- Smooth Spherical Camera Flight Engine ---
const flight = {
  active: false,
  elapsed: 0,
  duration: 1.15,
  startDir: new THREE.Vector3(),
  targetDir: new THREE.Vector3(),
  startDist: 6.15,
  targetDist: 3.78,
  arcAngle: 0,
  arcLift: 0
};

function flushControlsInertia() {
  const prevDamping = controls.enableDamping;
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = prevDamping;
}

function startCameraFlight(targetUnitDir, targetDistance, durationSec = 1.15) {
  flushControlsInertia();

  flight.startDir.copy(camera.position).normalize();
  flight.targetDir.copy(targetUnitDir).normalize();
  flight.startDist = camera.position.length();
  flight.targetDist = targetDistance;
  flight.arcAngle = flight.startDir.angleTo(flight.targetDir);
  flight.arcLift = flight.arcAngle > 0.75 ? Math.min(1.35, (flight.arcAngle / Math.PI) * 1.4) : 0;
  flight.duration = THREE.MathUtils.clamp(durationSec + flight.arcAngle * 0.18, 0.85, 1.65);
  flight.elapsed = 0;
  flight.active = true;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

const _flightAxis = new THREE.Vector3();
const _flightQuat = new THREE.Quaternion();
const _flightDir = new THREE.Vector3();

function updateCameraFlight(dt) {
  if (!flight.active) return;

  flight.elapsed += dt;
  const rawT = Math.min(1, flight.elapsed / flight.duration);
  const t = easeInOutCubic(rawT);

  if (flight.arcAngle < 1e-4) {
    _flightDir.copy(flight.targetDir);
  } else {
    _flightAxis.crossVectors(flight.startDir, flight.targetDir);
    if (_flightAxis.lengthSq() < 1e-6) {
      // Nearly antipodal fallback axis
      _flightAxis.set(0, 1, 0);
      if (Math.abs(flight.startDir.y) > 0.9) _flightAxis.set(1, 0, 0);
      _flightAxis.crossVectors(flight.startDir, _flightAxis).normalize();
    } else {
      _flightAxis.normalize();
    }
    _flightQuat.setFromAxisAngle(_flightAxis, flight.arcAngle * t);
    _flightDir.copy(flight.startDir).applyQuaternion(_flightQuat).normalize();
  }

  const baseDist = THREE.MathUtils.lerp(flight.startDist, flight.targetDist, t);
  const altitudeBump = Math.sin(Math.PI * t) * flight.arcLift;
  camera.position.copy(_flightDir).multiplyScalar(baseDist + altitudeBump);
  controls.update();

  if (rawT >= 1) {
    flight.active = false;
  }
}

// Compute camera direction that frames a location cleanly (shifts slightly on mobile for bottom sheet)
function computeFramedDirectionForLocation(loc) {
  let latOffset = 0;
  if (window.innerWidth <= 768) {
    // Shift camera slightly south in latitude so the marker sits slightly higher above the mobile bottom card
    latOffset = -7.5;
  }
  const framedLat = THREE.MathUtils.clamp(loc.lat + latOffset, -80, 80);
  return latLngToVector3(framedLat, loc.lng, 1).normalize();
}

// --- Raycasting & Pointer / Touch Handling ---
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(-999, -999);
const pointerDownPos = { x: 0, y: 0, time: 0, moved: false };
const _tempVec = new THREE.Vector3();
const _camToMarker = new THREE.Vector3();

function dismissHintOnce() {
  if (interactionHint && !interactionHint.classList.contains('is-faded')) {
    interactionHint.classList.add('is-faded');
  }
}

function pickFrontFacingMarker(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObjects(markers.hitTargets, false);
  if (hits.length === 0) return null;

  for (const hit of hits) {
    const loc = hit.object.userData.location;
    const entry = markers.getMarkerEntry(loc.id);
    if (!entry) continue;

    // Occlusion check: ensure marker is on the visible front hemisphere of the globe
    _camToMarker.copy(camera.position).sub(entry.surfacePos).normalize();
    if (entry.normal.dot(_camToMarker) > 0.1) {
      return loc;
    }
  }
  return null;
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  state.isPointerDown = true;
  state.lastInteractionTime = performance.now();
  flight.active = false; // Immediately yield control to user drag/touch
  pointerDownPos.x = e.clientX;
  pointerDownPos.y = e.clientY;
  pointerDownPos.time = performance.now();
  pointerDownPos.moved = false;
  canvasContainer.classList.add('is-dragging');
  dismissHintOnce();

  if (state.mobileDrawerOpen) {
    setMobileDrawer(false);
  }
});

window.addEventListener('pointermove', (e) => {
  if (state.isPointerDown) {
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy > 36) {
      pointerDownPos.moved = true;
    }
    state.lastInteractionTime = performance.now();
  }

  // Hover detection for mouse/pen pointers when not dragging
  if (e.pointerType !== 'touch' && !state.isPointerDown) {
    const targetEl = e.target;
    if (targetEl === renderer.domElement) {
      const hovered = pickFrontFacingMarker(e.clientX, e.clientY);
      state.hoveredLocation = hovered;
      canvasContainer.classList.toggle('is-pointer', Boolean(hovered));
    } else {
      state.hoveredLocation = null;
      canvasContainer.classList.remove('is-pointer');
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (!state.isPointerDown) return;
  state.isPointerDown = false;
  state.lastInteractionTime = performance.now();
  canvasContainer.classList.remove('is-dragging');

  const elapsed = performance.now() - pointerDownPos.time;
  if (!pointerDownPos.moved && elapsed < 420 && e.target === renderer.domElement) {
    const clickedLoc = pickFrontFacingMarker(e.clientX, e.clientY);
    if (clickedLoc) {
      if (state.selectedLocation && state.selectedLocation.id === clickedLoc.id) {
        // Clicking an already-focused marker toggles a closer orbital inspection
        toggleCloserZoom();
      } else {
        selectLocation(clickedLoc);
      }
    }
  }
});

window.addEventListener('pointercancel', () => {
  state.isPointerDown = false;
  canvasContainer.classList.remove('is-dragging');
});

renderer.domElement.addEventListener(
  'wheel',
  () => {
    flight.active = false;
    state.lastInteractionTime = performance.now();
    dismissHintOnce();
  },
  { passive: true }
);

// --- Featured Locations UI & Selection ---
function getFilteredLocations() {
  if (state.activeFilter === 'all') return FEATURED_LOCATIONS;
  return FEATURED_LOCATIONS.filter((loc) => loc.category === state.activeFilter);
}

function renderLocationsList() {
  const filtered = getFilteredLocations();
  locationsCountEl.textContent = String(filtered.length);
  locationsListEl.innerHTML = '';

  filtered.forEach((loc) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'location-item';
    btn.dataset.id = loc.id;
    btn.setAttribute('role', 'option');
    const isSel = state.selectedLocation?.id === loc.id;
    btn.classList.toggle('is-selected', isSel);
    btn.setAttribute('aria-selected', String(isSel));
    btn.style.setProperty('--item-color', loc.color);

    btn.innerHTML = `
      <span class="loc-beacon" aria-hidden="true"></span>
      <span class="loc-content">
        <span class="loc-top">
          <span class="loc-name">${loc.name}</span>
          <span class="loc-country">${loc.country}</span>
        </span>
        <span class="loc-summary">${loc.shortDesc}</span>
      </span>
    `;

    btn.addEventListener('mouseenter', () => {
      state.hoveredLocation = loc;
    });
    btn.addEventListener('mouseleave', () => {
      if (state.hoveredLocation?.id === loc.id) {
        state.hoveredLocation = null;
      }
    });
    btn.addEventListener('click', () => {
      selectLocation(loc);
      if (state.mobileDrawerOpen) {
        setMobileDrawer(false);
      }
    });

    locationsListEl.appendChild(btn);
  });

  renderMobileChips();
}

function renderMobileChips() {
  mobileChipsEl.innerHTML = '';
  FEATURED_LOCATIONS.forEach((loc) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'mobile-chip';
    chip.dataset.id = loc.id;
    chip.classList.toggle('is-selected', state.selectedLocation?.id === loc.id);
    chip.style.setProperty('--chip-color', loc.color);
    chip.innerHTML = `
      <span class="mobile-chip-dot" aria-hidden="true"></span>
      <span>${loc.name}</span>
    `;
    chip.addEventListener('click', () => {
      selectLocation(loc);
    });
    mobileChipsEl.appendChild(chip);
  });
}

function syncSelectedHighlightsInDOM() {
  const selectedId = state.selectedLocation?.id || null;

  locationsListEl.querySelectorAll('.location-item').forEach((el) => {
    const active = el.dataset.id === selectedId;
    el.classList.toggle('is-selected', active);
    el.setAttribute('aria-selected', String(active));
    if (active) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  });

  mobileChipsEl.querySelectorAll('.mobile-chip').forEach((el) => {
    const active = el.dataset.id === selectedId;
    el.classList.toggle('is-selected', active);
    if (active) {
      el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }
  });
}

function populateDetailPanel(loc) {
  detailCategory.textContent = loc.category;
  detailCategory.style.color = loc.color;
  detailCategory.style.borderColor = `${loc.color}66`;
  detailCategory.style.backgroundColor = `${loc.color}22`;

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

function selectLocation(loc, { closer = false } = {}) {
  const previous = state.selectedLocation;
  state.selectedLocation = loc;
  state.isCloseZoom = closer;
  dismissHintOnce();

  if (previous && previous.id !== loc.id) {
    markers.showConnectionArc(previous, loc);
  } else if (!previous) {
    markers.clearConnectionArc();
  }

  populateDetailPanel(loc);
  syncSelectedHighlightsInDOM();

  const targetDir = computeFramedDirectionForLocation(loc);
  startCameraFlight(targetDir, getFocusDistance(closer), 1.15);

  // If the user is in Twilight mode and the selected city happens to be deep on the dark side,
  // subtly keep its night city lights glowing while ensuring markers & ambient terrain shine cleanly.
  updateOrbitStatusBadge();
}

function toggleCloserZoom() {
  if (!state.selectedLocation) return;
  state.isCloseZoom = !state.isCloseZoom;
  zoomToggleLabel.textContent = state.isCloseZoom ? 'Standard Orbit' : 'Closer Look';
  const targetDir = computeFramedDirectionForLocation(state.selectedLocation);
  startCameraFlight(targetDir, getFocusDistance(state.isCloseZoom), 0.85);
}

function clearSelectionAndResetView() {
  const currentDir = camera.position.clone().normalize();
  state.selectedLocation = null;
  state.isCloseZoom = false;
  markers.clearConnectionArc();
  detailPanel.classList.add('is-hidden');
  syncSelectedHighlightsInDOM();

  // Smoothly pull back to panoramic overview altitude while preserving current longitude
  const overviewLat = THREE.MathUtils.clamp(Math.asin(currentDir.y) * (180 / Math.PI), -25, 28);
  const lng = Math.atan2(-currentDir.z, currentDir.x) * (180 / Math.PI);
  const overviewDir = latLngToVector3(overviewLat, lng, 1).normalize();
  startCameraFlight(overviewDir, getOverviewDistance(), 1.05);
  updateOrbitStatusBadge();
}

function stepLocation(delta) {
  const list = FEATURED_LOCATIONS;
  if (!state.selectedLocation) {
    selectLocation(list[0]);
    return;
  }
  const idx = list.findIndex((item) => item.id === state.selectedLocation.id);
  const nextIdx = (idx + delta + list.length) % list.length;
  selectLocation(list[nextIdx]);
}

// --- Filter Tabs ---
filterTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    filterTabs.forEach((t) => {
      t.classList.remove('is-active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('is-active');
    tab.setAttribute('aria-selected', 'true');
    state.activeFilter = tab.dataset.filter;
    renderLocationsList();
  });
});

// --- Mobile Drawer Toggle ---
function setMobileDrawer(open) {
  state.mobileDrawerOpen = open;
  locationsPanel.classList.toggle('is-mobile-open', open);
  btnToggleDrawer.setAttribute('aria-expanded', String(open));
}

btnToggleDrawer.addEventListener('click', () => {
  setMobileDrawer(!state.mobileDrawerOpen);
});

// --- Bottom Dock & Detail Panel Controls ---
btnCloseDetail.addEventListener('click', () => {
  clearSelectionAndResetView();
});

btnPrevLoc.addEventListener('click', () => stepLocation(-1));
btnNextLoc.addEventListener('click', () => stepLocation(1));
btnZoomToggle.addEventListener('click', () => toggleCloserZoom());

btnAutoRotate.addEventListener('click', () => {
  state.autoRotateEnabled = !state.autoRotateEnabled;
  // If user explicitly activates Auto-Spin while locked on a location, release focus lock gently so it spins
  if (state.autoRotateEnabled && state.selectedLocation) {
    state.selectedLocation = null;
    state.isCloseZoom = false;
    markers.clearConnectionArc();
    detailPanel.classList.add('is-hidden');
    syncSelectedHighlightsInDOM();
  }
  btnAutoRotate.classList.toggle('is-active', state.autoRotateEnabled);
  btnAutoRotate.setAttribute('aria-pressed', String(state.autoRotateEnabled));
  updateOrbitStatusBadge();
});

btnCityLights.addEventListener('click', () => {
  state.cityLightsEnabled = !state.cityLightsEnabled;
  btnCityLights.classList.toggle('is-active', state.cityLightsEnabled);
  btnCityLights.setAttribute('aria-pressed', String(state.cityLightsEnabled));
});

btnSunMode.addEventListener('click', () => {
  state.sunModeIndex = (state.sunModeIndex + 1) % SUN_MODES.length;
  const current = SUN_MODES[state.sunModeIndex];
  sunModeLabel.textContent = `Sun: ${current.name}`;
  btnSunMode.classList.toggle('is-active', state.sunModeIndex !== 0);
});

btnReset.addEventListener('click', () => {
  state.autoRotateEnabled = true;
  btnAutoRotate.classList.add('is-active');
  btnAutoRotate.setAttribute('aria-pressed', 'true');
  clearSelectionAndResetView();
});

// Keyboard shortcuts for accessibility & smooth touring
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.selectedLocation) {
    clearSelectionAndResetView();
  } else if (e.key === 'ArrowRight' && state.selectedLocation) {
    stepLocation(1);
  } else if (e.key === 'ArrowLeft' && state.selectedLocation) {
    stepLocation(-1);
  } else if (e.key === ' ' && document.activeElement === document.body) {
    e.preventDefault();
    btnAutoRotate.click();
  }
});

// --- Status Badge & Tooltip Projection ---
function isUserRecentlyInteracting(now) {
  return state.isPointerDown || now - state.lastInteractionTime < IDLE_RESUME_MS;
}

function updateOrbitStatusBadge(now = performance.now()) {
  statusDot.classList.remove('is-active', 'is-focused');

  if (state.selectedLocation) {
    statusDot.classList.add('is-focused');
    statusText.textContent = `Focused · ${state.selectedLocation.name}`;
  } else if (!state.autoRotateEnabled) {
    statusText.textContent = 'Auto-Spin Off';
  } else if (isUserRecentlyInteracting(now) || state.hoveredLocation) {
    statusText.textContent = 'Paused · Interacting';
  } else {
    statusDot.classList.add('is-active');
    statusText.textContent = 'Auto-Rotate';
  }
}

const _projVec = new THREE.Vector3();
let lastTooltipLocId = null;

function updateFloatingTooltip() {
  // Show tooltip for hovered marker, or for selected marker (on desktop or when unobstructed)
  const isMobile = window.innerWidth <= 768;
  const activeLoc = state.hoveredLocation || (!isMobile ? state.selectedLocation : null);

  if (!activeLoc) {
    tooltipEl.classList.remove('is-visible');
    tooltipEl.setAttribute('aria-hidden', 'true');
    lastTooltipLocId = null;
    return;
  }

  const entry = markers.getMarkerEntry(activeLoc.id);
  if (!entry) return;

  // Hide tooltip if marker rotated behind the horizon
  _camToMarker.copy(camera.position).sub(entry.surfacePos).normalize();
  if (entry.normal.dot(_camToMarker) <= 0.14) {
    tooltipEl.classList.remove('is-visible');
    tooltipEl.setAttribute('aria-hidden', 'true');
    return;
  }

  const tipWorld = markers.getMarkerTipWorldPosition(activeLoc.id, _projVec);
  if (!tipWorld) return;

  tipWorld.project(camera);
  const screenX = (tipWorld.x * 0.5 + 0.5) * window.innerWidth;
  const screenY = (-tipWorld.y * 0.5 + 0.5) * window.innerHeight;

  // Keep tooltip safely inside viewport margins
  const clampedX = THREE.MathUtils.clamp(screenX, 135, window.innerWidth - 135);
  const clampedY = THREE.MathUtils.clamp(screenY, 92, window.innerHeight - 90);

  if (lastTooltipLocId !== activeLoc.id) {
    tooltipDot.style.backgroundColor = activeLoc.color;
    tooltipDot.style.boxShadow = `0 0 8px ${activeLoc.color}`;
    tooltipCountry.textContent = activeLoc.country;
    tooltipName.textContent = activeLoc.name;
    tooltipDesc.textContent = activeLoc.shortDesc;
    lastTooltipLocId = activeLoc.id;
  }

  const isLocked = state.selectedLocation?.id === activeLoc.id;
  tooltipEl.classList.toggle('is-locked', isLocked);
  tooltipEl.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-50%, calc(-100% - 16px))`;
  tooltipEl.classList.add('is-visible');
  tooltipEl.setAttribute('aria-hidden', 'false');
}

// --- Solar Illumination Mode Update ---
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camForward = new THREE.Vector3();

function updateSunDirection(elapsed, dt) {
  const mode = SUN_MODES[state.sunModeIndex].mode;
  const camNorm = camera.position.clone().normalize();

  if (mode === 'twilight') {
    // Slowly drifting orbital sun so continents naturally cross sunrise, day, twilight & glowing night city lights
    const sunLng = -42 + Math.sin(elapsed * 0.04) * 18;
    targetSunDirection.copy(latLngToVector3(19, sunLng, 1)).normalize();
  } else if (mode === 'night') {
    // Place sun largely behind the globe relative to camera so visible hemisphere showcases night-side city lights & twilight crescent
    _camForward.copy(camNorm).negate();
    _camRight.crossVectors(new THREE.Vector3(0, 1, 0), camNorm).normalize();
    targetSunDirection
      .copy(_camForward)
      .multiplyScalar(0.78)
      .addScaledVector(_camRight, 0.58)
      .addScaledVector(new THREE.Vector3(0, 1, 0), 0.22)
      .normalize();
  } else if (mode === 'day') {
    // Sun angled warmly from camera's upper-left so focused terrain & oceans shine in crisp daylight
    _camRight.crossVectors(new THREE.Vector3(0, 1, 0), camNorm).normalize();
    _camUp.crossVectors(camNorm, _camRight).normalize();
    targetSunDirection
      .copy(camNorm)
      .multiplyScalar(0.76)
      .addScaledVector(_camRight, -0.48)
      .addScaledVector(_camUp, 0.36)
      .normalize();
  }

  currentSunDirection.lerp(targetSunDirection, Math.min(1, dt * 3.5)).normalize();
  earthMaterial.uniforms.uSunDirection.value.copy(currentSunDirection);
  cloudsMaterial.uniforms.uSunDirection.value.copy(currentSunDirection);
  atmosphereMaterial.uniforms.uSunDirection.value.copy(currentSunDirection);
}

// --- Responsive Viewport Resize ---
function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio || 1, 2);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();

  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);

  starfield.material.uniforms.uPixelRatio.value = pr;
}

window.addEventListener('resize', handleResize);

// --- Initialization & Main Render Loop ---
renderLocationsList();

// Smoothly dismiss loading screen once initial frame renders
requestAnimationFrame(() => {
  if (loaderSubtitle) {
    loaderSubtitle.textContent = 'Orbital telemetry online';
  }
  setTimeout(() => {
    loadingScreen.classList.add('is-loaded');
  }, 240);
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  const now = performance.now();

  // 1. Smooth Auto-Rotate (pauses while dragging, zooming, hovering a marker, or focused on a marker)
  const shouldSpin =
    state.autoRotateEnabled &&
    !flight.active &&
    !state.selectedLocation &&
    !state.hoveredLocation &&
    !isUserRecentlyInteracting(now);

  const targetSpin = shouldSpin ? AUTO_ROTATE_SPEED_RAD : 0.0;
  state.currentSpinSpeed += (targetSpin - state.currentSpinSpeed) * Math.min(1, dt * 4.5);

  if (!flight.active && Math.abs(state.currentSpinSpeed) > 0.0002) {
    // Rotate camera smoothly around planetary polar Y-axis (eastward Earth spin)
    const angle = -state.currentSpinSpeed * dt;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const x = camera.position.x;
    const z = camera.position.z;
    camera.position.x = x * cosA - z * sinA;
    camera.position.z = x * sinA + z * cosA;
  }

  // 2. Camera Flight or OrbitControls Damping
  if (flight.active) {
    updateCameraFlight(dt);
  } else {
    syncControlsSpeedWithZoom();
    controls.update();
  }

  // 3. Subtle Atmospheric Cloud Drift & Starfield Twinkle
  cloudsMesh.rotation.y = elapsed * 0.009;
  starfield.material.uniforms.uTime.value = elapsed;

  // 4. Smoothly animate optional Night-Side City Lights uniform
  const targetLights = state.cityLightsEnabled ? 1.0 : 0.0;
  state.cityLightsValue += (targetLights - state.cityLightsValue) * Math.min(1, dt * 6.0);
  earthMaterial.uniforms.uCityLights.value = state.cityLightsValue;

  // 5. Update Solar Direction & Marker Animations
  updateSunDirection(elapsed, dt);
  markers.update(
    elapsed,
    dt,
    state.hoveredLocation?.id || null,
    state.selectedLocation?.id || null
  );

  // 6. Sync HUD Status & 3D Projected Tooltip
  updateOrbitStatusBadge(now);
  updateFloatingTooltip();

  // 7. Render with Gentle Bloom Post-Processing
  composer.render();
}

animate();
