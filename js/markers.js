import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Converts geographic (lat, lng) in degrees into 3D Cartesian coordinates
 * aligned 1:1 with Three.js SphereGeometry equirectangular UV mapping.
 */
export function latLngToVector3(lat, lng, radius) {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lng + 180) * DEG2RAD;

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return new THREE.Vector3(x, y, z);
}

/**
 * Creates a soft radial glow texture for additive marker coronas.
 */
function createGlowSpriteTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds all 3D glowing location markers and an animated geodesic arc system.
 */
export function createMarkersSystem(locations, globeRadius) {
  const group = new THREE.Group();
  const hitTargets = [];
  const markerEntries = new Map();

  const glowTexture = createGlowSpriteTexture();

  // Shared geometries for crisp performance
  const baseDiscGeo = new THREE.CircleGeometry(globeRadius * 0.011, 24);
  baseDiscGeo.rotateX(-Math.PI / 2);

  const pulseRingGeo = new THREE.RingGeometry(globeRadius * 0.014, globeRadius * 0.021, 36);
  pulseRingGeo.rotateX(-Math.PI / 2);

  const stemHeight = globeRadius * 0.055;
  const stemGeo = new THREE.CylinderGeometry(globeRadius * 0.0022, globeRadius * 0.0008, stemHeight, 8);
  stemGeo.translate(0, stemHeight * 0.5, 0);

  const coreGeo = new THREE.SphereGeometry(globeRadius * 0.0135, 20, 20);
  // Generous invisible touch/mouse hit volume
  const hitGeo = new THREE.SphereGeometry(globeRadius * 0.068, 12, 12);

  locations.forEach((loc, index) => {
    const surfacePos = latLngToVector3(loc.lat, loc.lng, globeRadius * 1.003);
    const normal = surfacePos.clone().normalize();

    const anchor = new THREE.Group();
    anchor.position.copy(surfacePos);
    anchor.quaternion.setFromUnitVectors(UP_AXIS, normal);

    const baseColor = new THREE.Color(loc.color);

    // 1. Surface pad
    const padMat = new THREE.MeshBasicMaterial({
      color: baseColor.clone().multiplyScalar(1.5),
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const padMesh = new THREE.Mesh(baseDiscGeo, padMat);
    padMesh.position.y = 0.002;
    anchor.add(padMesh);

    // 2. Primary expanding surface pulse ring
    const ringMat = new THREE.MeshBasicMaterial({
      color: baseColor.clone().multiplyScalar(1.8),
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMesh = new THREE.Mesh(pulseRingGeo, ringMat);
    ringMesh.position.y = 0.003;
    anchor.add(ringMesh);

    // 3. Secondary harmonic ring (prominent when hovered or selected)
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff').lerp(baseColor, 0.5).multiplyScalar(2.0),
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring2Mesh = new THREE.Mesh(pulseRingGeo, ring2Mat);
    ring2Mesh.position.y = 0.004;
    anchor.add(ring2Mesh);

    // 4. Vertical light stem
    const stemMat = new THREE.MeshBasicMaterial({
      color: baseColor.clone().multiplyScalar(1.4),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    anchor.add(stemMesh);

    // 5. HDR Glowing Beacon Orb (triggers gentle UnrealBloomPass)
    const coreMat = new THREE.MeshBasicMaterial({
      color: baseColor.clone().lerp(new THREE.Color('#ffffff'), 0.28).multiplyScalar(2.15)
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = stemHeight;
    anchor.add(coreMesh);

    // 6. Soft additive corona sprite around orb
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: baseColor,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const haloSprite = new THREE.Sprite(spriteMat);
    haloSprite.position.y = stemHeight;
    const baseHaloScale = globeRadius * 0.095;
    haloSprite.scale.set(baseHaloScale, baseHaloScale, 1);
    anchor.add(haloSprite);

    // 7. Invisible touch-friendly hit sphere
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = stemHeight * 0.65;
    hitMesh.userData = { locationId: loc.id, location: loc };
    anchor.add(hitMesh);
    hitTargets.push(hitMesh);

    group.add(anchor);

    markerEntries.set(loc.id, {
      location: loc,
      anchor,
      normal,
      surfacePos,
      baseColor,
      stemHeight,
      baseHaloScale,
      padMat,
      ringMesh,
      ringMat,
      ring2Mesh,
      ring2Mat,
      stemMesh,
      stemMat,
      coreMesh,
      coreMat,
      haloSprite,
      spriteMat,
      hitMesh,
      phase: index * 0.72,
      emphasis: 0 // smoothly damped [0..1] for hover/selected state
    });
  });

  // Geodesic flight arc between previously selected and newly selected marker
  let activeArcMesh = null;
  let arcProgress = 1;

  function showConnectionArc(fromLoc, toLoc) {
    if (activeArcMesh) {
      group.remove(activeArcMesh);
      activeArcMesh.geometry.dispose();
      activeArcMesh.material.dispose();
      activeArcMesh = null;
    }
    if (!fromLoc || !toLoc || fromLoc.id === toLoc.id) return;

    const start = latLngToVector3(fromLoc.lat, fromLoc.lng, globeRadius * 1.006);
    const end = latLngToVector3(toLoc.lat, toLoc.lng, globeRadius * 1.006);
    const angle = start.angleTo(end);
    if (angle < 0.02) return;

    const segments = 72;
    const points = [];
    const peakLift = globeRadius * (0.06 + 0.24 * (angle / Math.PI));

    const unitStart = start.clone().normalize();
    const unitEnd = end.clone().normalize();
    const q = new THREE.Quaternion();
    const axis = new THREE.Vector3().crossVectors(unitStart, unitEnd);
    if (axis.lengthSq() < 1e-6) {
      axis.set(0, 1, 0);
    } else {
      axis.normalize();
    }

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      q.setFromAxisAngle(axis, angle * t);
      const dir = unitStart.clone().applyQuaternion(q);
      const altitude = globeRadius * 1.006 + Math.sin(Math.PI * t) * peakLift;
      points.push(dir.multiplyScalar(altitude));
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tubeGeo = new THREE.TubeGeometry(curve, segments, globeRadius * 0.0026, 6, false);
    const arcColor = new THREE.Color(toLoc.color).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(1.9);
    const tubeMat = new THREE.MeshBasicMaterial({
      color: arcColor,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    activeArcMesh = new THREE.Mesh(tubeGeo, tubeMat);
    tubeGeo.setDrawRange(0, 0);
    arcProgress = 0;
    group.add(activeArcMesh);
  }

  function clearConnectionArc() {
    if (activeArcMesh) {
      group.remove(activeArcMesh);
      activeArcMesh.geometry.dispose();
      activeArcMesh.material.dispose();
      activeArcMesh = null;
    }
  }

  /**
   * Per-frame animation for glowing pulses, hover/selected scaling, and arc drawing.
   */
  function update(elapsedTime, deltaTime, hoveredId, selectedId) {
    for (const [id, entry] of markerEntries.entries()) {
      const isSelected = id === selectedId;
      const isHovered = id === hoveredId;
      const targetEmphasis = isSelected ? 1.0 : isHovered ? 0.6 : 0.0;
      entry.emphasis += (targetEmphasis - entry.emphasis) * Math.min(1, deltaTime * 10);

      const e = entry.emphasis;

      // Primary ripple wave
      const waveSpeed = isSelected ? 1.55 : 0.85;
      const cycle = ((elapsedTime * waveSpeed + entry.phase) % 1 + 1) % 1;
      const ringScale = 1.0 + cycle * (1.55 + e * 1.45);
      entry.ringMesh.scale.set(ringScale, 1, ringScale);
      entry.ringMat.opacity = (1.0 - cycle) * (0.58 + e * 0.36);

      // Secondary harmonic wave when hovered or selected
      if (e > 0.02) {
        const cycle2 = ((elapsedTime * waveSpeed + entry.phase + 0.5) % 1 + 1) % 1;
        const ring2Scale = 1.0 + cycle2 * (2.1 + e * 1.2);
        entry.ring2Mesh.scale.set(ring2Scale, 1, ring2Scale);
        entry.ring2Mat.opacity = (1.0 - cycle2) * 0.75 * e;
      } else {
        entry.ring2Mat.opacity = 0;
      }

      // Elevate stem & boost beacon glow when hovered/selected
      const stemScaleY = 1.0 + e * 0.52;
      entry.stemMesh.scale.set(1 + e * 0.35, stemScaleY, 1 + e * 0.35);
      entry.stemMat.opacity = 0.62 + e * 0.34;

      const orbY = entry.stemHeight * stemScaleY;
      entry.coreMesh.position.y = orbY;
      const orbPulse = 1.0 + 0.08 * Math.sin(elapsedTime * 3.2 + entry.phase);
      const orbScale = (1.0 + e * 0.42) * orbPulse;
      entry.coreMesh.scale.setScalar(orbScale);

      const hdrBoost = 2.05 + e * 1.35;
      entry.coreMat.color
        .copy(entry.baseColor)
        .lerp(new THREE.Color('#ffffff'), 0.25 + e * 0.35)
        .multiplyScalar(hdrBoost);

      entry.haloSprite.position.y = orbY;
      const spriteSize = entry.baseHaloScale * (1.0 + e * 0.65) * orbPulse;
      entry.haloSprite.scale.set(spriteSize, spriteSize, 1);
      entry.spriteMat.opacity = 0.55 + e * 0.35;
    }

    // Animate geodesic arc draw-in
    if (activeArcMesh && arcProgress < 1) {
      arcProgress = Math.min(1, arcProgress + deltaTime * 1.45);
      const eased = 1 - Math.pow(1 - arcProgress, 3);
      const totalIndices = activeArcMesh.geometry.index.count;
      const visibleCount = Math.floor((totalIndices * eased) / 3) * 3;
      activeArcMesh.geometry.setDrawRange(0, visibleCount);
    }
  }

  /**
   * Returns world-space position of a marker's glowing tip (for 3D -> 2D tooltip projection).
   */
  function getMarkerTipWorldPosition(locationId, targetVec = new THREE.Vector3()) {
    const entry = markerEntries.get(locationId);
    if (!entry) return null;
    entry.coreMesh.getWorldPosition(targetVec);
    return targetVec;
  }

  function getMarkerEntry(locationId) {
    return markerEntries.get(locationId) || null;
  }

  return {
    group,
    hitTargets,
    update,
    showConnectionArc,
    clearConnectionArc,
    getMarkerTipWorldPosition,
    getMarkerEntry
  };
}
