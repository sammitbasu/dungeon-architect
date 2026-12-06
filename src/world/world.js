// The exterior world: the Ashwood, the ridge, the gorge and the Monolith, under a moonlit night.
// createWorld builds everything from loaded assets; activate() puts it on the engine's stage.

import * as THREE from 'three';
import { createGround } from './ground.js';
import { createForest } from './forest.js';
import { createGorge } from './gorge.js';
import { createMonolith } from './monolith.js';
import { createSky } from './sky.js';
import { withHeightFog, worldUniforms } from './shaders.js';
import { terrainHeight, pathX, pathHeight, START, GATE, ZONES } from './terrain.js';

export { loadWorldAssets } from './assets.js';

const FOG_COLOR = new THREE.Color(0.02, 0.03, 0.04);

export function createWorld(engine, assets) {
  const preset = engine.preset;
  const scene = new THREE.Scene();
  scene.name = 'world';
  scene.fog = new THREE.FogExp2(FOG_COLOR.clone(), 0.0024);

  // Image-based light from the night sky; the visible sky is the dome below.
  const pmrem = new THREE.PMREMGenerator(engine.renderer);
  scene.environment = pmrem.fromEquirectangular(assets.textures.sky).texture;
  scene.environmentIntensity = 0.32;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.2, 3400);

  // ---- Light ----
  const moonDir = worldUniforms.uMoonDir.value;
  const moon = new THREE.DirectionalLight(new THREE.Color(0.62, 0.72, 0.95), 1.25);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(preset.shadowMap);
  const S = 72;
  Object.assign(moon.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 700 });
  moon.shadow.bias = -0.0003;
  moon.shadow.normalBias = 0.5;
  scene.add(moon, moon.target);
  scene.add(new THREE.HemisphereLight(new THREE.Color(0.07, 0.1, 0.15), new THREE.Color(0.02, 0.022, 0.018), 0.45));

  // ---- Pieces ----
  const sky = createSky({ fogColor: FOG_COLOR });
  scene.add(sky.group);
  const ground = createGround(assets.textures, { detail: preset.treeDensity >= 0.85 ? 1 : 0.8 });
  scene.add(ground);
  const forest = createForest(assets, preset);
  scene.add(forest.group);
  const gorge = createGorge(assets, preset, { pixelRatio: engine.renderer.getPixelRatio(), envMap: assets.textures.sky });
  scene.add(gorge.group);
  const monolith = createMonolith(assets);
  scene.add(monolith.group);
  const fireflies = createFireflies(preset.grassDensity >= 0.8 ? 420 : 240);
  scene.add(fireflies.points);

  // Every lit or basic material gets the height fog.
  scene.traverse((o) => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) if (!m.isShaderMaterial && m.fog !== false) withHeightFog(m);
  });

  // ---- Shadows follow the camera, snapped to texels so they don't crawl ----
  const lightRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), moonDir).normalize();
  const lightUp = new THREE.Vector3().crossVectors(moonDir, lightRight).normalize();
  const focus = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  function placeShadow() {
    camera.getWorldDirection(fwd);
    focus.copy(camera.position).addScaledVector(fwd.setY(0).normalize(), S * 0.55);
    const texel = (2 * S) / preset.shadowMap;
    const a = Math.round(focus.dot(lightRight) / texel) * texel;
    const b = Math.round(focus.dot(lightUp) / texel) * texel;
    const c = focus.dot(moonDir);
    focus.copy(lightRight).multiplyScalar(a).addScaledVector(lightUp, b).addScaledVector(moonDir, c);
    moon.target.position.copy(focus);
    moon.position.copy(focus).addScaledVector(moonDir, 350);
    moon.target.updateMatrixWorld();
  }

  // ---- Title camera: on the ridge, the gorge and the Monolith ahead ----
  // Hovering just past the lip of the ravine, rock outcrops either side, the gorge below.
  const titleFrom = new THREE.Vector3(-4, pathHeight(ZONES.descentStart) + 12.5, ZONES.descentStart + 2);
  const titleAt = new THREE.Vector3(GATE.x + 6, 40, GATE.z - 50);
  let mode = 'title';
  let time = 0;

  function titleCamera(t) {
    const sway = Math.sin(t * 0.05);
    camera.position.set(titleFrom.x + sway * 3, titleFrom.y + Math.sin(t * 0.08) * 0.4, titleFrom.z + Math.cos(t * 0.05) * 2);
    camera.lookAt(titleAt.x + sway * 4, titleAt.y + Math.sin(t * 0.07) * 2, titleAt.z);
  }

  function update(dt) {
    time += dt;
    worldUniforms.uTime.value = time;
    if (mode === 'title') titleCamera(time);
    camera.updateMatrixWorld();
    placeShadow();
    sky.follow(camera.position);
    forest.update(camera.position);
    gorge.update(camera.position);
    monolith.update(time, dt);
    fireflies.update(camera.position);
  }

  const spawn = new THREE.Vector3(START.x, terrainHeight(START.x, START.z), START.z);

  function activate() {
    engine.setStage(scene, camera, {
      exposure: 1.05,
      bloomThreshold: 0.72,
      bloomIntensity: 1.25,
      bloomRadius: 0.82,
      godRaySource: sky.moon,
      godRayExposure: 0.34,
      aoRadius: 1.6,
      aoFalloff: 1,
      aoIntensity: 2.4,
      vignette: 0.58,
      grain: 0.06,
      contrast: 0.1,
      saturation: -0.06,
    });
  }

  update(0);
  forest.update(camera.position, true);

  return {
    scene,
    camera,
    update,
    activate,
    spawn,
    gate: monolith.gate,
    heart: monolith.heart,
    colliders: forest.colliders,
    counts: forest.counts,
    monolith,
    assets,
    setPower: (k) => monolith.setPower(k),
    setMode(m) {
      mode = m;
    },
    get mode() {
      return mode;
    },
  };
}

// Warm motes drifting in the forest around the camera.
function createFireflies(count) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([Math.random() * 90 - 45, Math.random() * 5 + 0.3, Math.random() * 90 - 45], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = { uTime: worldUniforms.uTime, uCenter: { value: new THREE.Vector3() }, uScale: { value: window.innerHeight * 0.5 } };
  const points = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform vec3 uCenter;
        uniform float uScale;
        varying float vGlow;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * (0.2 + aSeed * 0.3) + aSeed * 30.0) * 2.0;
          p.z += cos(uTime * (0.15 + aSeed * 0.25) + aSeed * 17.0) * 2.0;
          p.y += sin(uTime * 0.5 + aSeed * 9.0) * 0.6;
          // wrap the swarm around the camera
          p.xz = uCenter.xz + mod(p.xz - uCenter.xz + 45.0, 90.0) - 45.0;
          p.y += uCenter.y;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float blink = smoothstep(0.55, 1.0, sin(uTime * (0.8 + aSeed) + aSeed * 50.0));
          vGlow = blink;
          gl_PointSize = uScale * 0.09 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vGlow;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vec3(3.2, 2.1, 0.8) * a * a * vGlow, 1.0);
        }
      `,
    })
  );
  points.frustumCulled = false;
  points.name = 'fireflies';
  return {
    points,
    update(cam) {
      // only in the forest, near the ground
      const g = terrainHeight(cam.x, cam.z);
      uniforms.uCenter.value.set(cam.x, g, cam.z);
      points.visible = cam.z > ZONES.descentStart;
    },
  };
}
