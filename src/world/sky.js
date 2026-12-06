// Night sky: a dome with a misty horizon that matches the fog, stars, thin moonlit cloud and the
// moon itself. The moon disc is a separate mesh so it can be the light-shaft source.

import * as THREE from 'three';
import { worldUniforms } from './shaders.js';

export function createSky({ radius = 2600, fogColor }) {
  const group = new THREE.Group();
  group.name = 'sky';

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: worldUniforms.uTime,
        uMoonDir: worldUniforms.uMoonDir,
        uMoonGlow: worldUniforms.uMoonGlow,
        uHFog: worldUniforms.uHFog,
        uHorizon: { value: fogColor.clone() },
        uZenith: { value: new THREE.Color(0.004, 0.007, 0.016) },
        uMoonColor: { value: new THREE.Color(0.75, 0.82, 0.95) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww; // always at the far plane
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uMoonDir, uHorizon, uZenith, uMoonColor, uMoonGlow;
        uniform vec4 uHFog;
        varying vec3 vDir;
        float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float n3(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += n3(p) * a; p = p * 2.02 + 3.1; a *= 0.5; } return s; }
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(smoothstep(-0.02, 0.55, d.y), 0.55));
          // the same moon glow the fog carries, so far hills melt into the sky
          float mg = max(dot(d, uMoonDir), 0.0);
          col += uMoonGlow * (pow(mg, 6.0) * 0.6 + pow(mg, 48.0) * 1.4) * uHFog.w * (1.0 - smoothstep(0.0, 0.45, d.y));
          // stars, thinned near the horizon mist
          vec3 sp = d * 320.0;
          vec3 cell = floor(sp);
          float r = h31(cell);
          vec3 c = fract(sp) - 0.5;
          float star = smoothstep(0.08, 0.0, length(c)) * step(0.985, r);
          float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 4.0) + r * 40.0);
          col += vec3(0.85, 0.9, 1.0) * star * tw * (r - 0.985) * 260.0 * smoothstep(0.03, 0.3, d.y) * 0.02;
          // thin cloud, lit from the moon side
          float cl = fbm3(vec3(d.xz / max(d.y + 0.12, 0.05) * 1.6, uTime * 0.01));
          float cloud = smoothstep(0.48, 0.8, cl) * smoothstep(0.0, 0.25, d.y);
          float m = max(dot(d, uMoonDir), 0.0);
          vec3 cloudCol = mix(uHorizon * 1.3, uMoonColor * 0.12, pow(m, 6.0));
          col = mix(col, cloudCol, cloud * 0.75);
          // moon halo (the disc is its own mesh)
          col += uMoonColor * (pow(m, 900.0) * 0.6 + pow(m, 90.0) * 0.08 + pow(m, 12.0) * 0.03) * (1.0 - cloud * 0.5);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
    })
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  group.add(dome);

  // Moon disc: bright enough to bloom, flagged transparent for the light-shaft pass.
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(radius * 0.022, 48),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.4, 3.8), transparent: true, depthWrite: false, fog: false })
  );
  moon.name = 'moon';
  moon.frustumCulled = false;
  group.add(moon);

  // The group only ever translates, so the disc can face the centre once.
  moon.position.copy(worldUniforms.uMoonDir.value).multiplyScalar(radius * 0.9);
  moon.lookAt(0, 0, 0);

  return {
    group,
    moon,
    // keep the dome centred on the camera
    follow(camPos) {
      group.position.copy(camPos);
    },
  };
}
