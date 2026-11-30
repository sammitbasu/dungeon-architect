// Three.js view of the simulation. Placeholder art made from primitives; every mesh
// builder lives in one function so it can be swapped for a Blender glTF later.

import * as THREE from 'three';
import { TRAPS, HEROES } from '../core/defs.js';
import { isFloor, isWall, DIRS } from '../core/grid.js';

const COLORS = {
  bg: 0x06070b,
  floor: 0x4a4b52,
  floorAlt: 0x42434a,
  wall: 0x23262f,
  wallTop: 0x4a4e5a,
  accent: 0x2f8cff,
  gold: 0xffc247,
  valid: 0x4dd17a,
  invalid: 0xff4d4d,
  ready: 0x5ad1ff,
};

const WALL_H = 0.5;

export function createView(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  scene.fog = new THREE.Fog(COLORS.bg, 18, 40);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const focus = new THREE.Vector3();
  let zoom = 1;

  scene.add(new THREE.HemisphereLight(0x8aa0d0, 0x101014, 0.9));
  const sun = new THREE.DirectionalLight(0x9fb8ff, 0.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, sun.target);

  let levelGroup = null;
  let grid = null;
  let pickMeshes = [];
  let pickTiles = new Map(); // mesh.uuid -> array of tiles by instance id
  const torches = [];
  const trapViews = new Map();
  const heroViews = new Map();
  const effects = [];
  let chest = null;

  // Hover marker + arrow preview
  const hover = new THREE.Mesh(
    new THREE.RingGeometry(0.36, 0.48, 4, 1),
    new THREE.MeshBasicMaterial({ color: COLORS.valid, transparent: true, opacity: 0.9, depthTest: false })
  );
  hover.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  hover.renderOrder = 10;
  hover.visible = false;
  scene.add(hover);
  const previewGroup = new THREE.Group();
  scene.add(previewGroup);
  const previewMat = new THREE.MeshBasicMaterial({ color: COLORS.invalid, transparent: true, opacity: 0.28, depthTest: false });
  const previewGeo = new THREE.PlaneGeometry(0.9, 0.9);

  function loadLevel(sim) {
    if (levelGroup) {
      scene.remove(levelGroup);
      levelGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
    trapViews.clear();
    heroViews.clear();
    effects.length = 0;
    torches.length = 0;
    grid = sim.grid;
    levelGroup = new THREE.Group();
    scene.add(levelGroup);

    // Floor + walls as instanced boxes
    const floorTiles = [];
    const wallTiles = [];
    for (let y = 0; y < grid.h; y++)
      for (let x = 0; x < grid.w; x++) (isFloor(grid, x, y) ? floorTiles : wallTiles).push({ x, y });

    const floor = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.98, 0.2, 0.98),
      new THREE.MeshStandardMaterial({ roughness: 0.95 }),
      floorTiles.length
    );
    const walls = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, WALL_H, 1),
      new THREE.MeshStandardMaterial({ roughness: 0.9 }),
      wallTiles.length
    );
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    floorTiles.forEach((t, i) => {
      m.makeTranslation(t.x, -0.1, t.y);
      floor.setMatrixAt(i, m);
      c.set((t.x + t.y) % 2 ? COLORS.floor : COLORS.floorAlt).offsetHSL(0, 0, hash(t.x, t.y) * 0.03);
      floor.setColorAt(i, c);
    });
    wallTiles.forEach((t, i) => {
      const edge = DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y));
      const h = edge ? 1 : 0.35;
      m.makeScale(1, h, 1).setPosition(t.x, (WALL_H * h) / 2, t.y);
      walls.setMatrixAt(i, m);
      c.set(edge ? COLORS.wall : 0x15161b).offsetHSL(0, 0, hash(t.y, t.x) * 0.04);
      walls.setColorAt(i, c);
    });
    floor.receiveShadow = true;
    walls.castShadow = true;
    walls.receiveShadow = true;
    levelGroup.add(floor, walls);

    // Neon caps on the walls that touch the floor: keeps the maze readable in the dark.
    const edges = wallTiles.filter((t) => DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y)));
    const caps = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.04, 1),
      new THREE.MeshStandardMaterial({ color: 0x141b30, emissive: 0x1a3a8c, emissiveIntensity: 0.12, roughness: 0.8 }),
      edges.length
    );
    edges.forEach((t, i) => caps.setMatrixAt(i, m.makeTranslation(t.x, WALL_H + 0.02, t.y)));
    levelGroup.add(caps);
    pickMeshes = [walls, floor];
    pickTiles = new Map([
      [floor.uuid, floorTiles],
      [walls.uuid, wallTiles],
    ]);

    // Torches on a spread of wall faces
    const edgeWalls = wallTiles.filter((t) => DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y)));
    edgeWalls
      .filter((t) => (t.x * 3 + t.y * 5) % 7 === 0)
      .slice(0, 8)
      .forEach((t) => {
        const d = DIRS.find((d) => isFloor(grid, t.x + d.x, t.y + d.y));
        const torch = makeTorch();
        torch.position.set(t.x + d.x * 0.55, 0.45, t.y + d.y * 0.55);
        levelGroup.add(torch);
        torches.push(torch);
      });

    // Entrance portal
    const portal = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.06, 8, 24),
      new THREE.MeshStandardMaterial({ color: COLORS.accent, emissive: COLORS.accent, emissiveIntensity: 2 })
    );
    portal.position.set(grid.start.x, 0.45, grid.start.y);
    const portalLight = new THREE.PointLight(COLORS.accent, 4, 4, 2);
    portalLight.position.copy(portal.position);
    levelGroup.add(portal, portalLight);

    // Treasure chest
    chest = makeChest();
    chest.position.set(grid.treasure.x, 0, grid.treasure.y);
    levelGroup.add(chest);

    focus.set((grid.w - 1) / 2, 0, (grid.h - 1) / 2);
    sun.position.set(focus.x - 6, 14, focus.z + 6);
    sun.target.position.copy(focus);
    const r = Math.max(grid.w, grid.h);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -r;
    sun.shadow.camera.right = sun.shadow.camera.top = r;
    sun.shadow.camera.updateProjectionMatrix();
    zoom = 1;
    resize();
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    placeCamera();
  }

  function placeCamera() {
    if (!grid) return;
    // Fit the level on screen, then apply the player's zoom.
    const fitW = grid.w / camera.aspect;
    const dist = Math.max(grid.h * 1.25, fitW * 1.1) * 1.45 * zoom;
    camera.position.set(focus.x, dist * 0.95, focus.z + dist * 0.32);
    camera.lookAt(focus.x, 0, focus.z + 0.2);
  }

  function setZoom(delta) {
    zoom = THREE.MathUtils.clamp(zoom * (delta > 0 ? 1.1 : 0.9), 0.55, 1.4);
    placeCamera();
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pickTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickMeshes, false)[0];
    if (!hit) return null;
    return pickTiles.get(hit.object.uuid)[hit.instanceId] || null;
  }

  function setHover(tile, valid, line) {
    hover.visible = !!tile;
    previewGroup.clear();
    if (!tile) return;
    const top = isWall(grid, tile.x, tile.y) ? WALL_H + 0.02 : 0.02;
    hover.position.set(tile.x, top, tile.y);
    hover.material.color.set(valid ? COLORS.valid : COLORS.invalid);
    for (const t of line || []) {
      const p = new THREE.Mesh(previewGeo, previewMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(t.x, 0.03, t.y);
      p.renderOrder = 9;
      previewGroup.add(p);
    }
  }

  // ---- Sync with sim ----
  function sync(sim, dt) {
    const t = sim.time;
    // traps
    const live = new Set(sim.traps.map((tr) => tr.id));
    for (const [id, v] of trapViews) {
      if (!live.has(id)) {
        levelGroup.remove(v.group);
        trapViews.delete(id);
      }
    }
    for (const tr of sim.traps) {
      let v = trapViews.get(tr.id);
      if (!v) {
        v = makeTrap(tr, grid);
        trapViews.set(tr.id, v);
        levelGroup.add(v.group);
      }
      v.update(tr, sim, t);
    }

    // heroes
    for (const h of sim.heroes) {
      let v = heroViews.get(h.id);
      if (!v) {
        v = makeHero(h);
        heroViews.set(h.id, v);
        levelGroup.add(v.group);
      }
      v.update(h, dt, camera);
      if (v.gone) {
        levelGroup.remove(v.group);
      }
    }
    for (const [id, v] of heroViews) {
      if (!sim.heroes.some((h) => h.id === id)) {
        levelGroup.remove(v.group);
        heroViews.delete(id);
      }
    }

    // ambience
    for (const [i, torch] of torches.entries()) {
      torch.userData.light.intensity = 5 + Math.sin(t * 13 + i * 2.1) * 0.8 + Math.sin(t * 7.3 + i) * 0.6;
      torch.userData.flame.scale.y = 1 + Math.sin(t * 17 + i) * 0.15;
    }
    if (chest) chest.userData.light.intensity = 6 + Math.sin(t * 2) * 1.2;

    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i];
      e.age += dt;
      e.update(e.age);
      if (e.age >= e.life) {
        levelGroup.remove(e.obj);
        effects.splice(i, 1);
      }
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  // ---- Effects ----
  function arrowVolley(trap) {
    const line = trap.line;
    if (!line.length) return;
    const end = line[line.length - 1];
    const len = Math.hypot(end.x - trap.x, end.y - trap.y);
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true });
    for (let i = 0; i < 3; i++) {
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.5), mat);
      bolt.position.set((i - 1) * 0.12, 0.35 + (i % 2) * 0.12, 0);
      g.add(bolt);
    }
    g.position.set(trap.x, 0, trap.y);
    g.lookAt(end.x, 0, end.y);
    levelGroup.add(g);
    const from = new THREE.Vector3(trap.x, 0, trap.y);
    const to = new THREE.Vector3(end.x, 0, end.y);
    effects.push({
      obj: g,
      age: 0,
      life: 0.3,
      update(a) {
        g.position.lerpVectors(from, to, Math.min(1, a / 0.18));
        mat.opacity = 1 - a / 0.3;
      },
    });
    void len;
  }

  function burst(x, y, color, count = 10) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    const parts = [];
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), mat);
      const a = Math.random() * Math.PI * 2;
      const s = 1 + Math.random() * 1.6;
      p.userData.v = new THREE.Vector3(Math.cos(a) * s, 2 + Math.random() * 2, Math.sin(a) * s);
      p.position.set(0, 0.5, 0);
      parts.push(p);
      g.add(p);
    }
    g.position.set(x, 0, y);
    levelGroup.add(g);
    let last = 0;
    effects.push({
      obj: g,
      age: 0,
      life: 0.6,
      update(a) {
        const dt = a - last;
        last = a;
        for (const p of parts) {
          p.userData.v.y -= 9 * dt;
          p.position.addScaledVector(p.userData.v, dt);
        }
        mat.opacity = 1 - a / 0.6;
      },
    });
  }

  function toScreen(x, y, height = 1.4) {
    const v = new THREE.Vector3(x, height, y).project(camera);
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + ((v.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - v.y) / 2) * rect.height,
    };
  }

  window.addEventListener('resize', resize);
  return { loadLevel, sync, render, pickTile, setHover, setZoom, arrowVolley, burst, toScreen, resize };
}

// ---- Mesh builders (placeholder art) ----

function hash(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s) - 0.5;
}

function makeTorch() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.04, 0.3, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2a1a })
  );
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.07, 0.2, 6),
    new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7a1a, emissiveIntensity: 3 })
  );
  flame.position.y = 0.22;
  const light = new THREE.PointLight(0xff9a40, 5, 5, 2);
  light.position.y = 0.3;
  g.add(stick, flame, light);
  g.userData = { flame, light };
  return g;
}

function makeChest() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b3f1f, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc247, metalness: 0.8, roughness: 0.3, emissive: 0x6b4a00 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.4), wood);
  base.position.y = 0.16;
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, 12, 1, false, 0, Math.PI), wood);
  lid.rotation.z = Math.PI / 2;
  lid.rotation.y = Math.PI / 2;
  lid.position.y = 0.32;
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.42), gold);
  band.position.y = 0.24;
  const coins = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.32, 0.08, 10), gold);
  coins.position.set(0, 0.04, 0.32);
  const light = new THREE.PointLight(0xffc247, 6, 4, 2);
  light.position.y = 0.8;
  [base, lid, band, coins].forEach((m) => (m.castShadow = true));
  g.add(base, lid, band, coins, light);
  g.userData = { light };
  return g;
}

function readyGem() {
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.1),
    new THREE.MeshStandardMaterial({ color: COLORS.ready, emissive: COLORS.ready, emissiveIntensity: 2.5 })
  );
  return gem;
}

function makeTrap(trap, grid) {
  const g = new THREE.Group();
  g.position.set(trap.x, 0, trap.y);
  const metal = new THREE.MeshStandardMaterial({ color: 0x8a8f99, metalness: 0.7, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 1 });

  if (trap.type === 'spike') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), dark);
    plate.position.y = 0.015;
    const spikes = new THREE.Group();
    for (const [sx, sz] of [[-0.22, -0.22], [0.22, -0.22], [0, 0], [-0.22, 0.22], [0.22, 0.22]]) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 6), metal);
      s.position.set(sx, 0.2, sz);
      s.castShadow = true;
      spikes.add(s);
    }
    g.add(plate, spikes);
    return {
      group: g,
      update(tr) {
        const up = tr.cd > TRAPS.spike.rearm - 0.5;
        const target = up ? 0.05 : -0.24;
        spikes.position.y += (target - spikes.position.y) * 0.35;
      },
    };
  }

  if (trap.type === 'slime') {
    const goo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.45, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0x5fd35a, emissive: 0x1d6a1a, transparent: true, opacity: 0.8, roughness: 0.2 })
    );
    goo.position.y = 0.02;
    g.add(goo);
    return {
      group: g,
      update(tr, sim, t) {
        goo.scale.setScalar(1 + Math.sin(t * 3 + tr.id) * 0.04);
      },
    };
  }

  if (trap.type === 'arrow') {
    const d = { x: trap.line[0].x - trap.x, y: trap.line[0].y - trap.y };
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.36, 0.06), dark);
    const slot = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.06, 0.02),
      new THREE.MeshStandardMaterial({ color: 0xff5a3a, emissive: 0xff3a1a, emissiveIntensity: 2 })
    );
    slot.position.z = 0.04;
    const face = new THREE.Group();
    face.add(plate, slot);
    face.position.set(d.x * 0.52, 0.27, d.y * 0.52);
    face.lookAt(trap.x + d.x * 2, 0.45, trap.y + d.y * 2);
    face.position.set(d.x * 0.52, 0.27, d.y * 0.52);
    face.rotation.set(0, Math.atan2(d.x, d.y), 0);
    const gem = readyGem();
    gem.position.set(0, WALL_H + 0.35, 0);
    g.add(face, gem);
    return {
      group: g,
      update(tr, sim, t) {
        const ready = sim.phase === 'raid' && tr.cd <= 0;
        gem.visible = ready;
        gem.rotation.y = t * 2;
        gem.position.y = WALL_H + 0.35 + Math.sin(t * 4) * 0.05;
        slot.material.emissiveIntensity = tr.cd > 0 ? 0.3 : 2;
      },
    };
  }

  // pit
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.02, 0.86), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  hole.position.y = 0.005;
  const frame = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.48, 4, 1),
    new THREE.MeshStandardMaterial({ color: 0x7a5a3a, side: THREE.DoubleSide })
  );
  frame.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
  frame.position.y = 0.02;
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9 });
  const pivots = [-1, 1].map((side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.42, 0.02, 0);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.84), doorMat);
    door.position.x = -side * 0.21;
    pivot.add(door);
    pivot.userData.side = side;
    return pivot;
  });
  const gem = readyGem();
  gem.position.y = 0.7;
  g.add(hole, frame, ...pivots, gem);
  return {
    group: g,
    update(tr, sim, t) {
      const open = tr.openT > 0 || (tr.cd > TRAPS.pit.cooldown - 1.2 && sim.phase === 'raid');
      for (const p of pivots) {
        const target = open ? p.userData.side * -1.5 : 0;
        p.rotation.z += (target * -1 - p.rotation.z) * 0.3;
      }
      gem.visible = sim.phase === 'raid' && tr.cd <= 0;
      gem.rotation.y = t * 2;
      gem.position.y = 0.7 + Math.sin(t * 4) * 0.05;
    },
  };
}

function makeHero(h) {
  const def = HEROES[h.type];
  const g = new THREE.Group();
  const body = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.6, emissive: 0x000000 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b48a, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0da, metalness: 0.8, roughness: 0.3 });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.25, 4, 8), cloth);
  torso.position.y = 0.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
  head.position.y = 0.72;
  body.add(torso, head);

  if (h.type === 'knight') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), steel);
    helm.position.y = 0.73;
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.03), steel);
    sword.position.set(0.24, 0.45, 0.05);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), steel);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(-0.2, 0.4, 0.04);
    body.add(helm, sword, shield);
  } else {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 10), cloth);
    hood.position.y = 0.82;
    const dagger = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.02), steel);
    dagger.position.set(0.22, 0.36, 0.08);
    body.add(hood, dagger);
  }
  body.traverse((o) => (o.castShadow = true));

  // HP bar, billboarded
  const bar = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.08), new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.06), new THREE.MeshBasicMaterial({ color: 0xff4d4d, depthTest: false }));
  back.renderOrder = 20;
  fill.renderOrder = 21;
  fill.position.z = 0.001;
  bar.add(back, fill);
  bar.position.y = 1.45;

  body.scale.setScalar(1.35);
  g.add(body, bar);
  g.position.set(h.x, 0, h.y);
  let deadT = 0;
  let walk = 0;
  const view = {
    group: g,
    gone: false,
    update(hero, dt, camera) {
      const dx = hero.x - g.position.x;
      const dz = hero.y - g.position.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.0001) {
        body.rotation.y = Math.atan2(dx, dz);
        walk += dt * 14;
      }
      g.position.set(hero.x, 0, hero.y);
      bar.quaternion.copy(camera.quaternion);
      const pct = Math.max(0, hero.hp / hero.maxHp);
      fill.scale.x = Math.max(0.001, pct);
      fill.position.x = -0.29 * (1 - pct);
      cloth.emissive.setHex(hero.hitFlash > 0 ? 0xff2a2a : hero.pauseT > 0 ? 0x2a4a2a : 0x000000);

      if (hero.state === 'dead') {
        deadT += dt;
        bar.visible = false;
        body.rotation.x = Math.min(Math.PI / 2, deadT * 6);
        body.position.y = -Math.max(0, deadT - 0.6) * 0.6;
        if (deadT > 1.8) view.gone = true;
      } else {
        body.position.y = Math.abs(Math.sin(walk)) * 0.05;
      }
    },
  };
  return view;
}
