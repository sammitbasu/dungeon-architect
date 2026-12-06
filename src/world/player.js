// The player in the exterior: a cloaked wanderer carrying a lantern (a stand-in until the
// motion-captured Wren arrives), a grounded controller with stamina, and an over-the-shoulder
// camera that never sinks into the hillside.

import * as THREE from 'three';
import { moveVector, staminaStep, newStamina, pushOut, groundAt, walkable, SPEED } from './controls.js';
import { patchMaterial, withHeightFog, worldUniforms } from './shaders.js';

const RADIUS = 0.35;
const EYE = 1.55;

// ---- the figure ----
function cloakGeometry() {
  // profile from hem to collar: [radius, height]
  const prof = [
    [0.44, 0.34],
    [0.4, 0.5],
    [0.33, 0.8],
    [0.28, 1.02],
    [0.27, 1.2],
    [0.25, 1.36],
    [0.19, 1.46],
    [0.11, 1.52],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 40);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x);
    const low = 1 - Math.min(1, Math.max(0, (v.y - 0.34) / 1.0));
    // vertical folds, deeper toward the hem; a little more depth at the back
    const fold = 1 + (Math.sin(a * 7 + v.y * 2) * 0.09 + Math.sin(a * 13 + 1.3) * 0.04 + Math.sin(a * 23) * 0.015) * low * low;
    v.x *= fold;
    v.z *= fold * (v.z > 0 ? 1.1 : 1);
    // a ragged, uneven hem
    if (v.y < 0.36) v.y += Math.sin(a * 5 + 0.7) * 0.05 + Math.sin(a * 11) * 0.025;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function hoodGeometry() {
  const prof = [
    [0.0, 1.88],
    [0.09, 1.86],
    [0.16, 1.78],
    [0.19, 1.66],
    [0.2, 1.54],
    [0.17, 1.45],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 28);
  // the hood juts forward (-z) over the face and droops at the back
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const y = p.getY(i);
    p.setZ(i, z * (z < 0 ? 1.15 : 1.0) - (y > 1.8 ? 0.03 : 0));
  }
  g.computeVertexNormals();
  return g;
}

// A coarse wool weave as a normal map, drawn once.
function weaveNormals(size = 128) {
  const data = new Uint8Array(size * size * 4);
  const h = (x, y) => Math.sin((x / size) * Math.PI * 2 * 24) * Math.sin((y / size) * Math.PI * 2 * 24) * 0.5 + Math.sin(((x + y * 0.3) / size) * Math.PI * 2 * 7) * 0.3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y) - h(x - 1, y);
      const dy = h(x, y + 1) - h(x, y - 1);
      const n = new THREE.Vector3(-dx, -dy, 1).normalize();
      const i = (y * size + x) * 4;
      data[i] = (n.x * 0.5 + 0.5) * 255;
      data[i + 1] = (n.y * 0.5 + 0.5) * 255;
      data[i + 2] = (n.z * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 10);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// A short shoulder mantle over the cloak.
function mantleGeometry() {
  const prof = [
    [0.36, 1.02],
    [0.33, 1.16],
    [0.29, 1.32],
    [0.22, 1.44],
    [0.13, 1.52],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 36);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i);
    const a = Math.atan2(z, x);
    const f = 1 + Math.sin(a * 6) * 0.05 * (1.5 - y);
    p.setXYZ(i, x * f, y < 1.03 ? y + Math.sin(a * 4) * 0.035 : y, z * f * (z > 0 ? 1.12 : 1));
  }
  g.computeVertexNormals();
  return g;
}

// cloth / sheen: linear RGB; lantern: candela of the carried light
export function buildFigure({ name = 'player', cloth = [0.028, 0.03, 0.034], sheen = [0.045, 0.05, 0.06], lantern: lanternPower = 7 } = {}) {
  const group = new THREE.Group();
  group.name = name;

  const wool = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(...cloth),
    roughness: 1,
    sheen: 1,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(...sheen),
    normalMap: weaveNormals(),
    normalScale: new THREE.Vector2(0.3, 0.3),
    side: THREE.DoubleSide,
  });
  const sway = { uSpeed: { value: 0 } };
  patchMaterial(wool, 'cloak', (shader) => {
    shader.uniforms.uSpeed = sway.uSpeed;
    shader.uniforms.uTime = worldUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uSpeed;\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float low = clamp((1.3 - position.y) / 1.0, 0.0, 1.0);
low *= low;
float ang = atan(position.z, position.x);
transformed.z += low * (uSpeed * 0.16 + sin(uTime * 1.7 + ang * 3.0) * 0.012);
transformed.x += low * sin(uTime * 2.3 + position.y * 4.0) * 0.012 * (0.4 + uSpeed);
transformed.y += low * uSpeed * 0.05;`
      );
  });
  const cloak = new THREE.Mesh(cloakGeometry(), wool);
  const hood = new THREE.Mesh(hoodGeometry(), wool);
  const mantle = new THREE.Mesh(mantleGeometry(), wool);
  hood.add(mantle); // moves with the head and shoulders
  // the face is lost in the hood's shadow
  const shade = new THREE.Mesh(
    new THREE.CircleGeometry(0.12, 20),
    new THREE.MeshBasicMaterial({ color: 0x010101 })
  );
  shade.position.set(0, 1.64, -0.226);
  shade.rotation.y = Math.PI;
  shade.scale.set(0.95, 1.2, 1);

  const leather = new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 0.7 });
  const legGeo = new THREE.CylinderGeometry(0.075, 0.06, 0.9, 10);
  legGeo.translate(0, -0.45, 0);
  const bootGeo = new THREE.BoxGeometry(0.11, 0.09, 0.24);
  bootGeo.translate(0, -0.86, -0.04);
  const legs = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.11, 0.92, 0);
    pivot.add(new THREE.Mesh(legGeo, leather), new THREE.Mesh(bootGeo, leather));
    return pivot;
  });

  // The lantern, held low at the right side.
  const lantern = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x0f0f10, roughness: 0.45, metalness: 0.9 });
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.2, 6, 1, true), iron);
  frame.material.side = THREE.DoubleSide;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.07, 6), iron);
  cap.position.y = 0.135;
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 12, 8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 3.3, 1.1) })
  );
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.082, 0.18, 6),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.85, 0.35), transparent: true, opacity: 0.35, depthWrite: false })
  );
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), iron);
  handle.position.y = 0.17;
  const light = new THREE.PointLight(0xffb066, lanternPower, 16, 2);
  lantern.add(frame, cap, glass, flame, handle, light);
  const lanternPivot = new THREE.Group(); // swings from the hand
  lanternPivot.position.set(0.34, 0.98, -0.06);
  lantern.position.y = -0.24;
  lanternPivot.add(lantern);

  group.add(cloak, hood, shade, ...legs, lanternPivot);
  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o !== flame && o !== glass && o !== shade;
      o.receiveShadow = true;
      if (!o.material.isShaderMaterial) withHeightFog(o.material);
    }
  });

  let phase = 0;
  return {
    group,
    light,
    animate(dt, speed, t) {
      const s = Math.min(1, speed / SPEED.sprint);
      phase += dt * (speed > 0.05 ? 2.2 + speed * 1.15 : 0);
      const stride = Math.min(0.62, speed * 0.11);
      legs[0].rotation.x = Math.sin(phase) * stride;
      legs[1].rotation.x = -Math.sin(phase) * stride;
      const bob = Math.abs(Math.sin(phase)) * 0.035 * Math.min(1, speed / 2);
      shade.position.y = 1.64 + bob;
      hood.position.y = bob;
      cloak.position.y = bob;
      cloak.rotation.x = hood.rotation.x = -s * 0.12; // lean into a run
      sway.uSpeed.value += (s - sway.uSpeed.value) * Math.min(1, dt * 4);
      lanternPivot.rotation.x = Math.sin(phase + 0.6) * 0.25 * Math.min(1, speed / 3) + Math.sin(t * 1.3) * 0.03;
      lanternPivot.rotation.z = Math.sin(t * 0.9) * 0.04;
      // the flame breathes
      light.intensity = lanternPower * (0.92 + Math.sin(t * 13) * 0.04 + Math.sin(t * 7.3) * 0.04);
    },
  };
}

// ---- spatial hash for trunk and rock colliders ----
function grid(colliders, cell = 8) {
  const map = new Map();
  for (const c of colliders) {
    const k = `${Math.floor(c.x / cell)},${Math.floor(c.z / cell)}`;
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(c);
  }
  return (x, z) => {
    const out = [];
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const list = map.get(`${cx + i},${cz + j}`);
      if (list) out.push(...list);
    }
    return out;
  };
}

export function createPlayer(world, input) {
  const figure = buildFigure();
  world.scene.add(figure.group);
  const near = grid(world.colliders);
  const camera = world.camera;

  const pos = world.spawn.clone();
  const vel = new THREE.Vector2();
  let facing = 0; // the figure looks down -z
  let yaw = 0;
  let pitch = 0.12;
  let dist = 4.2;
  let camDist = dist;
  let stamina = newStamina();
  let control = false;
  let t = 0;
  let fov = camera.fov;
  const baseFov = camera.fov;
  let turn = null; // a scripted turn toward a point: { from, delta, pitch0, pitch1, face, t, dur }

  const target = new THREE.Vector3();
  const want = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function step(nx, nz) {
    // walls, water and steep ground stop you; slide along them one axis at a time
    const ok = (x, z) => walkable(x, z) && groundAt(x, z) - pos.y < 0.55 + Math.hypot(x - pos.x, z - pos.z) * 0.9;
    if (ok(nx, nz)) return [nx, nz];
    if (ok(nx, pos.z)) return [nx, pos.z];
    if (ok(pos.x, nz)) return [pos.x, nz];
    return [pos.x, pos.z];
  }

  function placeCamera(dt) {
    target.set(pos.x, pos.y + EYE, pos.z);
    const cp = Math.cos(pitch);
    const dir = tmp.set(Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp);
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const shoulder = target.clone().addScaledVector(right, 0.42);
    // pull in when the ground is in the way
    let d = dist;
    for (let i = 1; i <= 10; i++) {
      const s = (dist * i) / 10;
      want.copy(shoulder).addScaledVector(dir, s);
      if (groundAt(want.x, want.z) + 0.35 > want.y) {
        d = Math.max(0.8, s - dist / 10);
        break;
      }
    }
    camDist += (d - camDist) * Math.min(1, dt * (d < camDist ? 14 : 3));
    camera.position.copy(shoulder).addScaledVector(dir, camDist);
    camera.lookAt(shoulder.x, shoulder.y - 0.1, shoulder.z);
  }

  function update(dt) {
    t += dt;
    const look = input.look();
    if (turn) {
      turn.t = Math.min(turn.dur, turn.t + dt);
      const k = turn.t / turn.dur;
      const e = k * k * (3 - 2 * k);
      yaw = turn.from + turn.delta * e;
      pitch = turn.pitch0 + (turn.pitch1 - turn.pitch0) * e;
      let d = turn.face - facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      facing += d * Math.min(1, dt * 8);
      if (turn.t >= turn.dur) turn = null;
    }
    if (control) {
      yaw -= look.dx * 0.0022;
      pitch = Math.min(1.05, Math.max(-0.45, pitch + look.dy * 0.0018));
      dist = Math.min(7, Math.max(2.4, dist + look.wheel * 0.35));
    }
    const keys = control ? input.keys : { forward: false, back: false, left: false, right: false };
    const mv = moveVector(keys, yaw);
    const moving = mv.x !== 0 || mv.z !== 0;
    stamina = staminaStep(stamina, { sprint: control && input.keys.sprint, moving }, dt);
    const sprinting = control && input.keys.sprint && moving && !stamina.exhausted;
    const speed = moving ? (sprinting ? SPEED.sprint : SPEED.walk) : 0;
    const k = 1 - Math.exp(-dt * (moving ? 9 : 12));
    vel.x += (mv.x * speed - vel.x) * k;
    vel.y += (mv.z * speed - vel.y) * k;

    let [nx, nz] = step(pos.x + vel.x * dt, pos.z + vel.y * dt);
    const pushed = pushOut(nx, nz, RADIUS, near(nx, nz));
    if (walkable(pushed.x, pushed.z)) [nx, nz] = [pushed.x, pushed.z];
    const moved = Math.hypot(nx - pos.x, nz - pos.z);
    pos.x = nx;
    pos.z = nz;
    const gy = groundAt(pos.x, pos.z);
    pos.y += (gy - pos.y) * Math.min(1, dt * 18);

    const actual = dt > 0 ? moved / dt : 0;
    if (actual > 0.2) {
      const wantFacing = Math.atan2(-vel.x, -vel.y);
      let d = wantFacing - facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      facing += d * Math.min(1, dt * 10);
    }
    figure.group.position.copy(pos);
    figure.group.rotation.y = facing;
    figure.animate(dt, actual, t);

    const wantFov = baseFov + (sprinting ? 6 : 0);
    fov += (wantFov - fov) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    placeCamera(dt);
  }

  return {
    object: figure.group,
    position: pos,
    get stamina() {
      return stamina;
    },
    get speed() {
      return Math.hypot(vel.x, vel.y);
    },
    get yaw() {
      return yaw;
    },
    update,
    // Movement and look; the input itself stays live so scenes can still read E and clicks.
    setControl(on) {
      control = on;
    },
    get control() {
      return control;
    },
    // Turn to face a point over a moment, when a scene begins. The camera swings a little
    // further (aside) so the point sits beside you in the frame rather than behind you.
    faceTo(p, { dur = 0.9, pitch: toPitch = 0.2, aside = 0.24 } = {}) {
      const want = Math.atan2(-(p.x - pos.x), -(p.z - pos.z));
      let delta = want + aside - yaw;
      delta = Math.atan2(Math.sin(delta), Math.cos(delta));
      turn = { from: yaw, delta, pitch0: pitch, pitch1: toPitch, face: want, t: 0, dur };
    },
    // put the player somewhere, facing a point
    place(p, lookAt) {
      pos.copy(p);
      pos.y = groundAt(p.x, p.z);
      if (lookAt) {
        yaw = Math.atan2(-(lookAt.x - p.x), -(lookAt.z - p.z));
        facing = yaw;
        turn = null;
      }
      camDist = dist;
    },
    dispose() {
      world.scene.remove(figure.group);
    },
  };
}
