// One renderer and post-processing chain for the whole game. A "stage" is whatever is on screen
// (the exterior world, a dungeon level): the engine renders its scene through bloom, ambient
// occlusion, light shafts, anti-aliasing, vignette, film grain and ACES tone mapping.

import * as THREE from 'three';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  SMAAEffect,
  SMAAPreset,
  VignetteEffect,
  NoiseEffect,
  ToneMappingEffect,
  ToneMappingMode,
  GodRaysEffect,
  HueSaturationEffect,
  BrightnessContrastEffect,
  BlendFunction,
  KernelSize,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { QUALITY_PRESETS } from './quality.js';

export function createEngine(canvas, qualityName = 'medium') {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false, // SMAA in the post chain does this
    stencil: false,
    depth: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping; // ToneMappingEffect does it after bloom
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 0 });

  let quality = QUALITY_PRESETS[qualityName] ? qualityName : 'medium';
  let stage = null; // { scene, camera, opts }
  const listeners = new Set();

  function preset() {
    return QUALITY_PRESETS[quality];
  }

  function size() {
    return { w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight };
  }

  // Rebuilds the pass chain for the current stage and quality.
  function build() {
    composer.removeAllPasses();
    if (!stage) return;
    const { scene, camera, opts } = stage;
    const q = preset();
    const { w, h } = size();

    composer.addPass(new RenderPass(scene, camera));

    if (q.ao && opts.ao !== false) {
      const ao = new N8AOPostPass(scene, camera, w, h);
      ao.configuration.aoRadius = opts.aoRadius ?? 2.5;
      ao.configuration.distanceFalloff = opts.aoFalloff ?? 1;
      ao.configuration.intensity = opts.aoIntensity ?? 2.2;
      ao.configuration.gammaCorrection = false;
      ao.setQualityMode(quality === 'ultra' ? 'High' : 'Medium');
      composer.addPass(ao);
    }

    const effects = [];
    if (q.godRays && opts.godRaySource) {
      effects.push(
        new GodRaysEffect(camera, opts.godRaySource, {
          density: 0.92,
          decay: 0.93,
          weight: 0.35,
          exposure: opts.godRayExposure ?? 0.45,
          samples: quality === 'ultra' ? 80 : 50,
          clampMax: 1,
          kernelSize: KernelSize.SMALL,
          blur: true,
        })
      );
    }
    if (q.bloom) {
      effects.push(
        new BloomEffect({
          mipmapBlur: true,
          luminanceThreshold: opts.bloomThreshold ?? 0.75,
          luminanceSmoothing: 0.2,
          intensity: opts.bloomIntensity ?? 1.1,
          radius: opts.bloomRadius ?? 0.75,
        })
      );
    }
    effects.push(new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }));
    // Colour grade: a touch of contrast and desaturation reads as "film", not "game".
    effects.push(new BrightnessContrastEffect({ brightness: opts.brightness ?? 0, contrast: opts.contrast ?? 0.08 }));
    effects.push(new HueSaturationEffect({ saturation: opts.saturation ?? -0.08 }));
    const vignette = new VignetteEffect({ offset: 0.3, darkness: opts.vignette ?? 0.62 });
    effects.push(vignette);
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
    grain.blendMode.opacity.value = opts.grain ?? 0.07;
    effects.push(grain);
    if (q.smaa) effects.push(new SMAAEffect({ preset: SMAAPreset.HIGH }));

    composer.addPass(new EffectPass(camera, ...effects));
    resize();
  }

  function resize() {
    const { w, h } = size();
    const q = preset();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * q.renderScale);
    renderer.setSize(w, h, false);
    composer.setSize(w, h, false);
    if (stage?.camera?.isPerspectiveCamera) {
      stage.camera.aspect = w / h;
      stage.camera.updateProjectionMatrix();
    }
    for (const fn of listeners) fn(w, h);
  }

  // opts: { exposure, bloomThreshold, bloomIntensity, bloomRadius, godRaySource, ao, vignette, grain, contrast, saturation }
  function setStage(scene, camera, opts = {}) {
    stage = { scene, camera, opts };
    renderer.toneMappingExposure = opts.exposure ?? 1;
    renderer.shadowMap.autoUpdate = true;
    build();
  }

  function setQuality(name) {
    if (!QUALITY_PRESETS[name] || name === quality) return;
    quality = name;
    build();
  }

  function render(dt) {
    if (stage) composer.render(dt);
  }

  window.addEventListener('resize', resize);

  return {
    renderer,
    composer,
    setStage,
    setQuality,
    render,
    resize,
    onResize: (fn) => listeners.add(fn),
    get quality() {
      return quality;
    },
    get preset() {
      return preset();
    },
    get stage() {
      return stage;
    },
  };
}

// True when the browser can run the 3D world at all.
export function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}
