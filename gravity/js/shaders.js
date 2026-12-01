import * as THREE from 'three';

/**
 * Custom Earth surface shader combining:
 * - Day albedo + tangent-space normal relief
 * - Ocean specular solar glint via specular water mask
 * - Smooth day/night terminator with warm Rayleigh twilight band
 * - Soft ambient night illumination + toggleable night-side city lights
 * - Inner Fresnel atmospheric limb scattering
 */
export function createEarthMaterial(textures, sunDirection) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDayMap: { value: textures.dayMap },
      uNightMap: { value: textures.nightMap },
      uSpecularMap: { value: textures.specularMap },
      uNormalMap: { value: textures.normalMap },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uCityLights: { value: 1.0 },
      uNormalScale: { value: 0.85 }
    },
    vertexShader: /* glsl */ `
      attribute vec4 tangent;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vWorldPosition;

      void main() {
        vUv = uv;
        mat3 normalMat = mat3(modelMatrix);
        vNormal = normalize(normalMat * normal);
        vTangent = normalize(normalMat * tangent.xyz);
        vBitangent = normalize(cross(vNormal, vTangent) * tangent.w);

        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform sampler2D uSpecularMap;
      uniform sampler2D uNormalMap;
      uniform vec3 uSunDirection;
      uniform float uCityLights;
      uniform float uNormalScale;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      varying vec3 vWorldPosition;

      void main() {
        vec3 geoNormal = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        vec3 sunDir = normalize(uSunDirection);

        // Tangent-space normal perturbation for crisp mountain & coastal relief
        vec3 mapN = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
        mapN.xy *= uNormalScale;
        vec3 N = normalize(vTangent * mapN.x + vBitangent * mapN.y + geoNormal * mapN.z);

        // Planetary day/night factor along smooth spherical normal
        float sunDot = dot(geoNormal, sunDir);
        float dayFactor = smoothstep(-0.18, 0.26, sunDot);
        float detailNdotL = max(dot(N, sunDir), 0.0);

        vec3 dayAlbedo = texture2D(uDayMap, vUv).rgb;
        float waterMask = texture2D(uSpecularMap, vUv).r;

        // Crisp sunlit continents + rich sapphire ocean boost
        vec3 oceanTint = mix(dayAlbedo, dayAlbedo * vec3(0.88, 1.02, 1.18), waterMask * 0.45);
        vec3 dayColor = oceanTint * (0.14 + 0.72 * pow(detailNdotL, 0.88));

        // Subtle solar glint on ocean surface
        vec3 halfVec = normalize(sunDir + viewDir);
        float spec = pow(max(dot(N, halfVec), 0.0), 48.0) * waterMask * smoothstep(-0.04, 0.25, sunDot);
        dayColor += vec3(0.38, 0.50, 0.64) * spec * 0.52;

        // Soft ambient night-side illumination so continents stay gently legible
        vec3 nightAmbient = oceanTint * vec3(0.065, 0.105, 0.185) + vec3(0.006, 0.011, 0.024);

        // Combine day & night base hemispheres
        vec3 color = mix(nightAmbient, dayColor, dayFactor);

        // Warm golden-amber Rayleigh scattering band along solar terminator
        float twilightBand = exp(-pow((sunDot + 0.02) * 6.2, 2.0));
        color += vec3(0.45, 0.19, 0.06) * twilightBand * 0.22 * (0.4 + 0.6 * detailNdotL);

        // Optional night-side city lights (fades smoothly into twilight/night)
        float nightMask = 1.0 - smoothstep(-0.20, 0.07, sunDot);
        vec3 rawLights = texture2D(uNightMap, vUv).rgb;
        float lum = dot(rawLights, vec3(0.299, 0.587, 0.114));
        vec3 warmCity = pow(rawLights, vec3(1.18)) * vec3(1.32, 0.88, 0.42);
        // Subtle extra boost on dense megacity cores for gentle bloom
        warmCity += vec3(0.55, 0.36, 0.12) * smoothstep(0.55, 0.98, lum);
        color += warmCity * nightMask * uCityLights * (1.0 - waterMask * 0.55);

        // Subtle inner Fresnel atmospheric haze near globe horizon
        float fresnel = pow(1.0 - max(dot(geoNormal, viewDir), 0.0), 3.3);
        float sunRim = smoothstep(-0.45, 0.55, sunDot);
        vec3 atmosphereTint = mix(vec3(0.05, 0.13, 0.30), vec3(0.22, 0.56, 0.96), sunRim);
        color += atmosphereTint * fresnel * 0.44;

        gl_FragColor = vec4(color, 1.0);
      }
    `
  });
}

/**
 * High-altitude cloud layer shader that illuminates cleanly on the day side,
 * catches sunset warmth at the terminator, and stays whisper-transparent at night
 * so city lights shine clearly through.
 */
export function createCloudsMaterial(cloudsMap, sunDirection) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uCloudsMap: { value: cloudsMap },
      uSunDirection: { value: sunDirection.clone().normalize() },
      uOpacity: { value: 0.44 }
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uCloudsMap;
      uniform vec3 uSunDirection;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vec4 tex = texture2D(uCloudsMap, vUv);
        // Support both RGB luminance cloud maps and alpha-channel PNG cloud maps
        float density = max(tex.r, tex.a) * (tex.a > 0.01 ? tex.a : 1.0);
        if (density < 0.015) discard;

        vec3 N = normalize(vNormal);
        float sunDot = dot(N, normalize(uSunDirection));
        float day = smoothstep(-0.22, 0.28, sunDot);
        float sunset = exp(-pow((sunDot + 0.03) * 5.8, 2.0));

        vec3 dayCloud = vec3(0.84, 0.90, 0.96);
        vec3 nightCloud = vec3(0.05, 0.08, 0.15);
        vec3 sunsetCloud = vec3(0.85, 0.45, 0.22);

        vec3 col = mix(nightCloud, dayCloud, day) + sunsetCloud * sunset * 0.32;
        float alpha = density * uOpacity * mix(0.22, 1.0, day);

        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

/**
 * Subtle outer atmospheric halo rendered on a BackSide sphere.
 * Falls off smoothly to zero at the outer boundary for a natural orbital horizon glow.
 */
export function createAtmosphereMaterial(sunDirection) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSunDirection: { value: sunDirection.clone().normalize() },
      uIntensity: { value: 0.72 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldPosition;

      void main() {
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDirection;
      uniform float uIntensity;

      varying vec3 vNormal;
      varying vec3 vWorldPosition;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorldPosition);
        // On BackSide faces, dot(N, viewDir) is 0 at outer silhouette and negative toward Earth's limb
        float rim = clamp(-dot(N, viewDir) * 1.68, 0.0, 1.0);
        float falloff = pow(rim, 2.8);

        float sunFactor = smoothstep(-0.55, 0.65, dot(N, normalize(uSunDirection)));
        vec3 dayGlow = vec3(0.18, 0.54, 0.98);
        vec3 nightGlow = vec3(0.04, 0.11, 0.28);
        vec3 haloColor = mix(nightGlow, dayGlow, sunFactor);

        gl_FragColor = vec4(haloColor * falloff * uIntensity, falloff * uIntensity);
      }
    `
  });
}

/**
 * Builds a subtle, multi-hued 3D deep-space starfield with gentle twinkle.
 */
export function createStarfield(count = 2400) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  const palette = [
    new THREE.Color('#dbeafe'), // cool blue-white
    new THREE.Color('#f8fafc'), // crisp white
    new THREE.Color('#fef3c7'), // warm solar white
    new THREE.Color('#bae6fd')  // faint cyan
  ];

  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const radius = 52 + Math.random() * 68;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const baseCol = palette[Math.floor(Math.random() * palette.length)];
    const brightness = 0.28 + Math.pow(Math.random(), 2.2) * 0.55;
    colors[i * 3] = baseCol.r * brightness;
    colors[i * 3 + 1] = baseCol.g * brightness;
    colors[i * 3 + 2] = baseCol.b * brightness;

    sizes[i] = 0.9 + Math.pow(Math.random(), 3.0) * 2.4;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 color;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = color;
        vTwinkle = 0.78 + 0.22 * sin(uTime * 1.3 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (55.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(vColor * vTwinkle, alpha);
      }
    `
  });

  return new THREE.Points(geometry, material);
}
