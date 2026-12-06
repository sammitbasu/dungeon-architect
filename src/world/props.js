// Story props in the exterior: the standing stones with their carved runes, the abandoned camp
// and its dying fire, the Lodestone on its plinth inside the gate, and Rook.

import * as THREE from 'three';
import { partsOf } from './assets.js';
import { buildFigure } from './player.js';
import { groundAt } from './controls.js';
import { terrainHeight, pathX, LANDMARKS, GATE, rng } from './terrain.js';
import { withHeightFog, worldUniforms } from './shaders.js';

function meshFrom(parts, scale = 1) {
  const g = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p.geometry, p.material);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

// Runes cut into a stone, drawn once.
function runeTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  const r = rng(seed);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.lineWidth = 5;
  for (let row = 0; row < 6; row++) {
    const y = 26 + row * 38;
    let x = 22;
    while (x < 106) {
      g.beginPath();
      g.moveTo(x, y);
      const kind = Math.floor(r() * 4);
      if (kind === 0) g.lineTo(x, y + 26);
      if (kind === 1) {
        g.lineTo(x + 10, y + 13);
        g.lineTo(x, y + 26);
      }
      if (kind === 2) {
        g.moveTo(x, y + 26);
        g.lineTo(x + 7, y);
        g.lineTo(x + 14, y + 26);
      }
      if (kind === 3) {
        g.lineTo(x + 12, y + 26);
        g.moveTo(x + 12, y);
        g.lineTo(x, y + 26);
      }
      g.stroke();
      x += 18 + r() * 6;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createStone(models, def, index) {
  const g = new THREE.Group();
  const x = pathX(def.z) + def.dx;
  const z = def.z;
  const rock = meshFrom(partsOf(models.rocks, 'rock_moss_set_01_rock04'));
  rock.scale.set(1.1, 2.6, 0.9);
  g.add(rock);
  const box = new THREE.Box3().setFromObject(rock);
  // runes on the face toward the path
  const glow = new THREE.MeshBasicMaterial({
    map: runeTexture(index * 7 + 3),
    color: new THREE.Color(0.35, 1.4, 1.7),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.1), glow);
  const toPath = Math.sign(-def.dx);
  rune.position.set(toPath * (box.max.x + 0.02), (box.max.y + box.min.y) * 0.55, 0);
  rune.rotation.y = toPath * Math.PI * 0.5;
  g.add(rune);
  const light = new THREE.PointLight(0x7fe3ff, 2.5, 7, 2);
  light.position.set(toPath * 1.4, 1.4, 0);
  g.add(light);
  g.position.set(x, terrainHeight(x, z) - 0.2, z);
  g.rotation.y = (index - 1) * 0.15;
  return {
    group: g,
    // read: the runes dim to embers
    spend() {
      glow.color.setRGB(0.12, 0.35, 0.42);
      light.intensity = 0.6;
    },
    pulse(t) {
      if (light.intensity > 1) light.intensity = 2.5 + Math.sin(t * 1.6 + index) * 0.6;
    },
  };
}

function createCamp(models) {
  const g = new THREE.Group();
  const def = LANDMARKS.camp;
  const cx = pathX(def.z) + def.dx;
  const cz = def.z;
  g.position.set(cx, terrainHeight(cx, cz), cz);
  const r = rng(29);
  const stoneParts = partsOf(models.rocks, 'rock_moss_set_02_rock09');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = meshFrom(stoneParts, 0.16 + r() * 0.06);
    s.position.set(Math.cos(a) * 0.72, -0.05, Math.sin(a) * 0.72);
    s.rotation.y = r() * 6;
    g.add(s);
  }
  const logParts = partsOf(models.rocks, 'dead_tree_trunk');
  for (let i = 0; i < 3; i++) {
    const log = meshFrom(logParts, 0.13);
    log.rotation.y = (i / 3) * Math.PI * 2 + 0.3;
    log.position.y = 0.05;
    g.add(log);
  }
  // a fallen log to sit on
  const seat = meshFrom(logParts, 0.32);
  seat.position.set(-1.9, 0, 1.2);
  seat.rotation.y = 0.5;
  g.add(seat);
  // bedroll and the purse
  const cloth = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(0.09, 0.025, 0.02), roughness: 1, sheen: 1, sheenColor: new THREE.Color(0.2, 0.08, 0.06) });
  const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.5, 6, 16), cloth);
  roll.scale.set(1, 1, 0.32);
  roll.rotation.set(Math.PI / 2, 0, 1.1);
  roll.position.set(1.6, 0.1, 1.0);
  roll.castShadow = roll.receiveShadow = true;
  g.add(roll);
  // a low canvas tent behind the fire, open at both ends: a triangular prism on its side
  const tentGeo = new THREE.CylinderGeometry(0.9, 0.9, 2.3, 3, 1, true);
  tentGeo.rotateX(-Math.PI / 2); // ridge up, running along z
  tentGeo.translate(0, 0.45, 0);
  const canvas = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.15, 0.12, 0.085), roughness: 1, side: THREE.DoubleSide });
  const tent = new THREE.Mesh(tentGeo, canvas);
  tent.position.set(1.5, 0, -2.1);
  tent.rotation.y = 0.65;
  tent.castShadow = tent.receiveShadow = true;
  g.add(tent);
  // the purse, open, a few coins spilled where the firelight finds them
  const purse = new THREE.Group();
  const leather = new THREE.MeshStandardMaterial({ color: 0x2a1a0e, roughness: 0.6 });
  const bag = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), leather);
  bag.scale.set(1, 0.8, 1);
  bag.castShadow = true;
  purse.add(bag);
  const gold = new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 0.72, 0.32), metalness: 1, roughness: 0.28 });
  const coinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.006, 16);
  for (let i = 0; i < 6; i++) {
    const coin = new THREE.Mesh(coinGeo, gold);
    const a = -0.9 + i * 0.32 + r() * 0.2;
    const d = 0.15 + r() * 0.16;
    coin.position.set(Math.cos(a) * d, -0.075 + i * 0.002, Math.sin(a) * d);
    coin.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.3);
    purse.add(coin);
  }
  purse.position.set(1.1, 0.08, 0.35);
  g.add(purse);

  // a bed of grey ash, embers glowing through it, and a low guttering light
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.62, 24), new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: 1 }));
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.03;
  ash.receiveShadow = true;
  g.add(ash);
  const embers = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ map: emberTexture(), color: new THREE.Color(2.6, 0.75, 0.16), transparent: true, depthWrite: false })
  );
  embers.rotation.x = -Math.PI / 2;
  embers.position.y = 0.045;
  g.add(embers);
  const fire = new THREE.PointLight(0xff6a2a, 22, 18, 2);
  fire.position.y = 0.7;
  g.add(fire);
  const sparks = sparkPoints(40);
  sparks.position.y = 0.1;
  g.add(sparks);

  return {
    group: g,
    purse,
    position: new THREE.Vector3(cx, g.position.y, cz),
    update(t) {
      fire.intensity = 22 * (0.75 + Math.sin(t * 9) * 0.1 + Math.sin(t * 23.7) * 0.08 + Math.random() * 0.07);
    },
  };
}

// Embers: hot specks thick at the centre, thinning out into the ash.
function emberTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const r = rng(71);
  const glow = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  glow.addColorStop(0, 'rgba(255,255,255,0.9)');
  glow.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = glow;
  x.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.pow(r(), 0.7) * 56;
    x.fillStyle = `rgba(255,255,255,${(0.9 - d / 70).toFixed(2)})`;
    x.beginPath();
    x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0.8 + r() * 2.2, 0, Math.PI * 2);
    x.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sparks drifting up from the embers.
function sparkPoints(count) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos.set([(Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const p = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: worldUniforms.uTime },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vA;
        void main() {
          float life = fract(uTime * (0.25 + aSeed * 0.3) + aSeed);
          vec3 p = position;
          p.y += life * 2.2;
          p.x += sin(uTime * 2.0 + aSeed * 20.0) * 0.15 * life;
          vA = (1.0 - life) * step(0.35, fract(aSeed * 7.3));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 40.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          gl_FragColor = vec4(vec3(4.0, 1.5, 0.4) * smoothstep(0.5, 0.0, d) * vA, 1.0);
        }
      `,
    })
  );
  p.frustumCulled = false;
  return p;
}

// The Lodestone: a heart-sized stone pulsing on a black glass plinth inside the gate.
function createRelic() {
  const g = new THREE.Group();
  const z = GATE.z - 8; // in the recess, before the block the back wall stands on
  g.position.set(GATE.x, groundAt(GATE.x, z), z);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.08, metalness: 0.2, clearcoat: 1 });
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.05, 0.9), glass);
  plinth.position.y = 0.525;
  plinth.castShadow = plinth.receiveShadow = true;
  const stoneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 3.6, 4.4) });
  const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), stoneMat);
  stone.position.y = 1.32;
  const light = new THREE.PointLight(0x7fe3ff, 25, 12, 2);
  light.position.y = 1.4;
  g.add(plinth, stone, light);
  return {
    group: g,
    stone,
    light,
    update(t) {
      // a slow heartbeat: two beats, a rest
      const beat = Math.max(0, Math.sin(t * 5.2)) ** 8 + Math.max(0, Math.sin(t * 5.2 - 0.9)) ** 8 * 0.6;
      const k = 0.65 + beat * 0.6;
      stone.scale.setScalar(1 + beat * 0.08);
      stoneMat.color.setRGB(1.2 * k, 3.6 * k, 4.4 * k);
      light.intensity = 25 * k;
      stone.rotation.y = t * 0.3;
    },
  };
}

// Rook walks the path ahead of you, waits at story stops, and has places to be.
function createRook() {
  const fig = buildFigure({ name: 'rook', cloth: [0.05, 0.033, 0.022], sheen: [0.14, 0.09, 0.06], lantern: 4 });
  const pos = new THREE.Vector3();
  const target = new THREE.Vector3();
  let speed = 0;
  let maxSpeed = 3.2;
  let facing = 0;
  let face = null; // a point to turn toward when standing
  let t = 0;
  return {
    group: fig.group,
    position: pos,
    place(x, z) {
      pos.set(x, groundAt(x, z), z);
      target.copy(pos);
      fig.group.position.copy(pos);
    },
    moveTo(x, z, run = false) {
      target.set(x, 0, z);
      maxSpeed = run ? 6.4 : 3.1;
    },
    faceTo(p) {
      face = p ? { x: p.x, z: p.z } : null;
    },
    get arrived() {
      return Math.hypot(target.x - pos.x, target.z - pos.z) < 0.3;
    },
    update(dt) {
      t += dt;
      const dx = target.x - pos.x;
      const dz = target.z - pos.z;
      const d = Math.hypot(dx, dz);
      const want = d > 0.25 ? Math.min(maxSpeed, d * 2.5) : 0;
      speed += (want - speed) * Math.min(1, dt * 6);
      if (d > 0.01 && speed > 0.01) {
        const step = Math.min(d, speed * dt);
        pos.x += (dx / d) * step;
        pos.z += (dz / d) * step;
        facing = turn(facing, Math.atan2(-dx, -dz), dt * 8);
      } else if (face) {
        facing = turn(facing, Math.atan2(-(face.x - pos.x), -(face.z - pos.z)), dt * 4);
      }
      pos.y += (groundAt(pos.x, pos.z) - pos.y) * Math.min(1, dt * 15);
      fig.group.position.copy(pos);
      fig.group.rotation.y = facing;
      fig.animate(dt, speed, t);
    },
  };
}

function turn(from, to, k) {
  let d = to - from;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return from + d * Math.min(1, k);
}

export function createProps(world) {
  const { models } = world.assets;
  const group = new THREE.Group();
  group.name = 'story-props';
  const stones = Object.fromEntries(LANDMARKS.stones.map((def, i) => [def.id, createStone(models, def, i)]));
  for (const s of Object.values(stones)) group.add(s.group);
  const camp = createCamp(models);
  group.add(camp.group);
  const relic = createRelic();
  group.add(relic.group);
  const rook = createRook();
  group.add(rook.group);
  group.traverse((o) => {
    const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of mats) if (!m.isShaderMaterial && m.fog !== false) withHeightFog(m);
  });
  world.scene.add(group);
  return {
    group,
    stones,
    camp,
    relic,
    rook,
    update(dt, t) {
      for (const s of Object.values(stones)) s.pulse(t);
      camp.update(t);
      relic.update(t);
      rook.update(dt);
    },
    dispose() {
      world.scene.remove(group);
    },
  };
}
