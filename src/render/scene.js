// Three.js view of the simulation: textured stone dungeon, entrance gate, route preview,
// traps, hero models and effects. Each mesh builder lives in one function.

import * as THREE from 'three';
import { TRAPS, HEROES } from '../core/defs.js';
import { cloneHero } from './models.js';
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

// engine: the shared renderer + post-processing chain (src/engine/engine.js).
export function createView(engine) {
  const canvas = engine.renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COLORS.bg);
  scene.fog = new THREE.Fog(COLORS.bg, 18, 40);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  const focus = new THREE.Vector3();
  let zoom = 1;

  // Camera views. 'side' turns the walls to glass so nothing hides behind them.
  let viewMode = 'angled';
  const camTarget = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const lookNow = new THREE.Vector3();
  let glass = 0; // 0 = stone walls, 1 = glass walls (eased)
  let wallMat = null;
  let capMat = null;
  let pane = null;

  scene.add(new THREE.HemisphereLight(0x8aa0d0, 0x1a1410, 0.75));
  const sun = new THREE.DirectionalLight(0xffe0bd, 0.55);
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
  let entrance = null;
  let route = null;
  let routeKey = '';
  let dust = null;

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

    // Floor: one textured stone slab per tile, each turned a random quarter so the pattern doesn't repeat.
    const floor = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.985, 0.2, 0.985),
      new THREE.MeshStandardMaterial({
        map: texture('medieval_blocks_03_diff_1k.jpg', true),
        normalMap: texture('medieval_blocks_03_nor_gl_1k.jpg'),
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.92,
      }),
      floorTiles.length
    );
    wallMat = new THREE.MeshStandardMaterial({
      map: texture('stone_brick_wall_001_diff_1k.jpg', true),
      normalMap: texture('stone_brick_wall_001_nor_gl_1k.jpg'),
      roughness: 0.88,
      transparent: true,
      opacity: 1,
    });
    const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, WALL_H, 1), wallMat, wallTiles.length);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    floorTiles.forEach((t, i) => {
      q.setFromAxisAngle(up, Math.floor((hash(t.x, t.y) + 0.5) * 4) * (Math.PI / 2));
      m.compose(new THREE.Vector3(t.x, -0.1, t.y), q, one);
      floor.setMatrixAt(i, m);
      c.set(0xc9bba6).offsetHSL(0, 0, hash(t.y * 3, t.x) * 0.08);
      floor.setColorAt(i, c);
    });
    wallTiles.forEach((t, i) => {
      const edge = DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y));
      const h = edge ? 1 : 0.4;
      m.makeScale(1, h, 1).setPosition(t.x, (WALL_H * h) / 2, t.y);
      walls.setMatrixAt(i, m);
      c.set(edge ? 0x9ea3b0 : 0x3a3c46).offsetHSL(0, 0, hash(t.y, t.x) * 0.06);
      walls.setColorAt(i, c);
    });

    // Rough ground around the dungeon so it sits in the world instead of floating in the dark.
    const groundTex = texLoader.load('./textures/medieval_blocks_03_diff_1k.jpg');
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set((grid.w + 40) / 3, (grid.h + 40) / 3);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(grid.w + 40, grid.h + 40),
      new THREE.MeshStandardMaterial({ map: groundTex, color: 0x2c2a30, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((grid.w - 1) / 2, -0.205, (grid.h - 1) / 2);
    ground.receiveShadow = true;
    levelGroup.add(ground);
    floor.receiveShadow = true;
    walls.castShadow = true;
    walls.receiveShadow = true;
    levelGroup.add(floor, walls);

    // Neon caps on the walls that touch the floor: keeps the maze readable in the dark.
    const edges = wallTiles.filter((t) => DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y)));
    capMat = new THREE.MeshStandardMaterial({
      map: texture('stone_brick_wall_001_diff_1k.jpg', true),
      normalMap: texture('stone_brick_wall_001_nor_gl_1k.jpg'),
      color: 0x6f7584,
      emissive: 0x1a3a8c,
      emissiveIntensity: 0.05,
      roughness: 0.85,
      transparent: true,
    });
    const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 1), capMat, edges.length);
    edges.forEach((t, i) => caps.setMatrixAt(i, m.makeTranslation(t.x, WALL_H + 0.02, t.y)));
    levelGroup.add(caps);

    // Glass pane along the front of the dungeon, seen in the side view (the "ant farm" glass).
    pane = new THREE.Group();
    const paneW = grid.w;
    const paneH = 1.6;
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(paneW, paneH),
      new THREE.MeshStandardMaterial({ color: 0x9fd4ff, transparent: true, opacity: 0, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide })
    );
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(paneW, paneH)),
      new THREE.LineBasicMaterial({ color: COLORS.ready, transparent: true, opacity: 0 })
    );
    pane.add(sheet, frame);
    pane.position.set(focus.x, paneH / 2 - 0.1, grid.h - 0.5);
    pane.visible = false;
    pane.userData = { sheet, frame };
    levelGroup.add(pane);
    pickMeshes = [walls, floor];
    pickTiles = new Map([
      [floor.uuid, floorTiles],
      [walls.uuid, wallTiles],
    ]);

    // Torches on a spread of wall faces
    const edgeWalls = wallTiles.filter((t) => DIRS.some((d) => isFloor(grid, t.x + d.x, t.y + d.y)));
    edgeWalls
      .filter((t) => (t.x * 3 + t.y * 5) % 6 === 0)
      .slice(0, 12)
      .forEach((t) => {
        const d = DIRS.find((d) => isFloor(grid, t.x + d.x, t.y + d.y));
        const torch = makeTorch();
        torch.position.set(t.x + d.x * 0.55, 0.45, t.y + d.y * 0.55);
        levelGroup.add(torch);
        torches.push(torch);
      });

    // Entrance: stone gate, glowing portal, a beam of light and a label, facing into the dungeon.
    const inward = DIRS.find((d) => isFloor(grid, grid.start.x + d.x, grid.start.y + d.y)) || DIRS[0];
    entrance = makeEntrance(inward);
    entrance.position.set(grid.start.x, 0, grid.start.y);
    levelGroup.add(entrance);

    // Treasure chest, with its own label
    chest = makeChest();
    chest.position.set(grid.treasure.x, 0, grid.treasure.y);
    const goldLabel = makeLabel('Your Treasure', '#e9cf94');
    goldLabel.position.set(0, 1.35, 0);
    chest.add(goldLabel);
    levelGroup.add(chest);

    // The road the next hero will take, drawn as glowing chevrons (build phase only).
    routeKey = '';
    route = makeRoute(levelGroup);

    // Dust drifting through the torchlight
    dust = makeDust(grid);
    levelGroup.add(dust);

    focus.set((grid.w - 1) / 2, 0, (grid.h - 1) / 2);
    pane.position.x = focus.x;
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
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    placeCamera();
  }

  // Work out where the camera should be for the current view; snap = jump there now.
  function placeCamera(snap = true) {
    if (!grid) return;
    // Fit the level on screen, then apply the player's zoom.
    const fitW = grid.w / camera.aspect;
    const dist = Math.max(grid.h * 1.25, fitW * 1.1) * 1.45 * zoom;
    if (viewMode === 'top') {
      camTarget.set(focus.x, dist * 1.02, focus.z + 0.35);
      lookTarget.set(focus.x, 0, focus.z + 0.3);
    } else if (viewMode === 'side') {
      // Low, from the front: the dungeon reads like a cross-section behind glass.
      const d = Math.max(grid.h * 1.7, fitW * 1.3) * 1.24 * zoom;
      camTarget.set(focus.x, d * 0.42, focus.z + d * 0.92);
      lookTarget.set(focus.x, 0.3, focus.z + 0.6);
    } else {
      camTarget.set(focus.x, dist * 0.95, focus.z + dist * 0.32);
      lookTarget.set(focus.x, 0, focus.z + 0.2);
    }
    // Fog follows the framing: a tall, narrow window pulls the camera back, and fixed fog
    // distances would swallow the whole level.
    const span = camTarget.distanceTo(lookTarget);
    scene.fog.near = span * 0.85;
    scene.fog.far = span * 1.95;
    if (snap) {
      camera.position.copy(camTarget);
      lookNow.copy(lookTarget);
      camera.lookAt(lookNow);
      glass = viewMode === 'side' ? 1 : 0;
      applyGlass();
    }
  }

  function setZoom(delta) {
    zoom = THREE.MathUtils.clamp(zoom * (delta > 0 ? 1.1 : 0.9), 0.55, 1.4);
    placeCamera(false);
  }

  const VIEWS = ['top', 'angled', 'side'];
  function setView(mode, snap = false) {
    if (!VIEWS.includes(mode)) return;
    viewMode = mode;
    placeCamera(snap);
  }
  function cycleView() {
    setView(VIEWS[(VIEWS.indexOf(viewMode) + 1) % VIEWS.length]);
    return viewMode;
  }

  // Ease the camera toward its target and fade the walls between stone and glass.
  function updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 7);
    camera.position.lerp(camTarget, k);
    lookNow.lerp(lookTarget, k);
    camera.lookAt(lookNow);
    const want = viewMode === 'side' ? 1 : 0;
    if (Math.abs(glass - want) > 0.001) {
      glass += (want - glass) * k;
      applyGlass();
    }
  }

  function applyGlass() {
    if (!wallMat) return;
    wallMat.opacity = 1 - glass * 0.82;
    wallMat.depthWrite = glass < 0.5;
    wallMat.metalness = glass * 0.3;
    wallMat.roughness = 0.9 - glass * 0.75;
    // glass tops: mostly see-through with a soft blue glow, so they never hide the floor
    capMat.opacity = 1 - glass * 0.78;
    capMat.depthWrite = glass < 0.5;
    capMat.emissiveIntensity = 0.05 + glass * 0.45;
    capMat.emissive.setHex(glass > 0.5 ? 0x3aa8ff : 0x1a3a8c);
    if (pane) {
      pane.visible = glass > 0.02;
      const { sheet, frame } = pane.userData;
      sheet.material.opacity = glass * 0.06;
      frame.material.opacity = glass * 0.6;
    }
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  // Tile under the pointer. `accept(tile)` lets the caller prefer a usable tile further along
  // the ray (e.g. a floor tile seen through a glass wall); otherwise the nearest tile wins.
  function pickTile(clientX, clientY, accept) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const tiles = raycaster
      .intersectObjects(pickMeshes, false)
      .map((hit) => pickTiles.get(hit.object.uuid)[hit.instanceId])
      .filter(Boolean)
      .slice(0, 6);
    if (!tiles.length) return null;
    // Only look through walls when they're glass; solid walls block what's behind them.
    if (accept && glass > 0.5) return tiles.find(accept) || tiles[0];
    return tiles[0];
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
    updateCamera(dt);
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
    if (chest && chest.userData.light.isLight) chest.userData.light.intensity = 6 + Math.sin(t * 2) * 1.2;
    const now = performance.now() / 1000; // animates even while the game is paused in build
    if (entrance) entrance.userData.animate(now);
    if (dust) dust.userData.animate(dt);

    // Predicted hero route: rebuild when traps or memory change, show only while building.
    if (route) {
      const key = sim.phase + '|' + sim.traps.map((tr) => `${tr.id}${sim.memory.has(tr.id) ? '!' : ''}`).join(',');
      if (key !== routeKey) {
        routeKey = key;
        route.userData.setPath(sim.phase === 'build' ? [grid.start, ...sim.previewPath()] : []);
      }
      route.userData.animate(now);
    }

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

  // Put the dungeon on screen through the shared post-processing chain.
  function activate() {
    engine.setStage(scene, camera, { exposure: 1.1, bloomThreshold: 0.62, bloomIntensity: 0.9, aoRadius: 0.6, aoFalloff: 0.4 });
    resize();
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

  engine.onResize(() => {
    if (engine.stage?.scene === scene) resize();
  });
  return {
    loadLevel,
    sync,
    activate,
    pickTile,
    setHover,
    setZoom,
    setView,
    cycleView,
    getView: () => viewMode,
    arrowVolley,
    burst,
    toScreen,
    resize,
    scene,
  };
}

// ---- Textures (Poly Haven, CC0 — see README credits) ----
const texLoader = new THREE.TextureLoader();
const texCache = {};
function texture(file, srgb = false) {
  if (!texCache[file]) {
    const t = texLoader.load(`./textures/${file}`);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texCache[file] = t;
  }
  return texCache[file];
}

// Text that always faces the camera and draws on top (entrance / treasure labels).
function makeLabel(text, color) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '600 26px Cinzel, serif';
  const spaced = text.toUpperCase().split('').join(String.fromCharCode(8202)); // hair-space tracking
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(spaced).width) + 64;
  c.width = w;
  c.height = 64;
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = 'rgba(8, 9, 12, 0.96)'; // near-opaque, so route chevrons don't show through the words
    ctx.fillRect(2, 8, c.width - 4, c.height - 16);
    ctx.strokeStyle = 'rgba(201, 162, 90, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(2.5, 8.5, c.width - 5, c.height - 17);
    // corner ticks, as on the interface panels
    ctx.strokeStyle = '#c9a25a';
    ctx.lineWidth = 3;
    for (const [x, y, dx, dy] of [[2, 8, 1, 1], [c.width - 2, 8, -1, 1], [2, c.height - 8, 1, -1], [c.width - 2, c.height - 8, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x, y + dy * 12);
      ctx.lineTo(x, y);
      ctx.lineTo(x + dx * 12, y);
      ctx.stroke();
    }
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spaced, c.width / 2, c.height / 2 + 1);
    tex.needsUpdate = true;
  };
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  draw();
  document.fonts?.ready.then(draw); // redraw once Cinzel has loaded
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set((w / 64) * 0.42, 0.42, 1);
  sprite.renderOrder = 30;
  return sprite;
}

// The heroes' way in: stone gate, swirling portal, light beam, ground rings and a label.
function makeEntrance(dir) {
  const g = new THREE.Group();
  const stone = new THREE.MeshStandardMaterial({
    map: texture('stone_brick_wall_001_diff_1k.jpg', true),
    normalMap: texture('stone_brick_wall_001_nor_gl_1k.jpg'),
    color: 0xb8bdc8,
    roughness: 0.85,
  });
  const gate = new THREE.Group();
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.22), stone);
    pillar.position.set(side * 0.44, 0.55, 0);
    pillar.castShadow = true;
    gate.add(pillar);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.16, 0.26), stone);
  lintel.position.y = 1.15;
  lintel.castShadow = true;
  const portal = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 1.02),
    new THREE.MeshBasicMaterial({ color: 0x3fa0ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  portal.position.y = 0.53;
  const swirl = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.3, 24, 1, 0, Math.PI * 1.4),
    new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  swirl.position.set(0, 0.55, 0.01);
  gate.add(lintel, portal, swirl);
  // the gate faces into the dungeon: its opening is across the inward direction
  gate.rotation.y = Math.atan2(dir.x, dir.y);
  gate.position.set(-dir.x * 0.32, 0, -dir.y * 0.32);


  const rings = [0, 1, 2].map((i) => {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.36, 0.44, 32),
      new THREE.MeshBasicMaterial({ color: 0x5ad1ff, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.02 + i * 0.001;
    return r;
  });
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.46, 32),
    new THREE.MeshBasicMaterial({ color: 0x0b2a55, transparent: true, opacity: 0.75, depthWrite: false })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.012;

  const light = new THREE.PointLight(0x3f9bff, 7, 5, 2);
  light.position.y = 0.9;
  const label = makeLabel('Heroes Enter', '#8fdcea');
  label.position.y = 1.75;

  g.add(gate, disc, ...rings, light, label);
  g.userData.animate = (t) => {
    swirl.rotation.z = -t * 2.4;
    portal.material.opacity = 0.42 + Math.sin(t * 3) * 0.12;
    light.intensity = 6 + Math.sin(t * 3) * 1.5;
    rings.forEach((r, i) => {
      const p = (t * 0.6 + i / 3) % 1;
      r.scale.setScalar(0.6 + p * 1.1);
      r.material.opacity = 0.7 * (1 - p);
    });
    label.position.y = 1.75 + Math.sin(t * 2) * 0.05;
  };
  return g;
}

// Glowing chevrons along the predicted route. A pulse runs from the entrance to the treasure.
function makeRoute(parent) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.16, -0.12);
  shape.lineTo(0, 0.08);
  shape.lineTo(0.16, -0.12);
  shape.lineTo(0.16, -0.02);
  shape.lineTo(0, 0.18);
  shape.lineTo(-0.16, -0.02);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2); // lie flat, pointing toward -z
  const max = 600;
  const mesh = new THREE.InstancedMesh(
    geo,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
    max
  );
  mesh.count = 0;
  mesh.renderOrder = 5;
  parent.add(mesh);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  const c = new THREE.Color();
  let n = 0;
  mesh.userData.setPath = (path) => {
    n = Math.min(max, Math.max(0, path.length - 1));
    for (let i = 0; i < n; i++) {
      const a = path[i];
      const b = path[i + 1];
      q.setFromAxisAngle(up, Math.atan2(-(b.x - a.x), -(b.y - a.y)));
      m.compose(new THREE.Vector3((a.x + b.x) / 2, 0.025, (a.y + b.y) / 2), q, one);
      mesh.setMatrixAt(i, m);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.userData.animate = (t) => {
    if (!n) return;
    const head = (t * 6) % (n + 6);
    for (let i = 0; i < n; i++) {
      const glow = Math.max(0, 1 - Math.abs(i - head) / 3);
      c.setRGB(0.25 + glow * 0.75, 0.55 + glow * 0.45, 1);
      mesh.setColorAt(i, c);
    }
    mesh.instanceColor.needsUpdate = true;
  };
  return mesh;
}

function makeDust(grid) {
  const count = 160;
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.random() * grid.w - 0.5;
    pos[i * 3 + 1] = Math.random() * 2;
    pos[i * 3 + 2] = Math.random() * grid.h - 0.5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.04, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  pts.userData.animate = (dt) => {
    for (let i = 0; i < count; i++) {
      pos[i * 3 + 1] += dt * 0.08;
      pos[i * 3] += Math.sin(pos[i * 3 + 1] * 3 + i) * dt * 0.05;
      if (pos[i * 3 + 1] > 2) pos[i * 3 + 1] = 0;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return pts;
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

function makeChest(withLight = true) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b3f1f, roughness: 0.8 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc247, metalness: 0.8, roughness: 0.3, emissive: 0x6b4a00 });
  const light = withLight ? new THREE.PointLight(0xffc247, 6, 4, 2) : new THREE.Object3D();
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
  light.position.y = 0.8;
  [base, lid, band, coins].forEach((m) => (m.castShadow = true));
  g.add(base, lid, band, coins, light);
  g.userData = { light, gold };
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
    // Irregular puddle of acid with a few bubbles that swell and pop.
    const gooMat = new THREE.MeshStandardMaterial({ color: 0x3f9e3a, emissive: 0x0f4a10, emissiveIntensity: 0.8, transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.1 });
    const blobs = [
      [0, 0, 0.34],
      [0.16, 0.12, 0.2],
      [-0.17, 0.1, 0.18],
      [0.05, -0.2, 0.17],
    ].map(([x, z, r]) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.035, 18), gooMat);
      b.position.set(x, 0.018, z);
      return b;
    });
    const bubbleMat = new THREE.MeshStandardMaterial({ color: 0x9cf58f, emissive: 0x2f8a2a, transparent: true, opacity: 0.85, roughness: 0.1 });
    const bubbles = [0, 1, 2].map((i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), bubbleMat);
      b.position.set(Math.cos(i * 2.1) * 0.16, 0.04, Math.sin(i * 2.1) * 0.16);
      return b;
    });
    g.add(...blobs, ...bubbles);
    return {
      group: g,
      update(tr, sim, t) {
        bubbles.forEach((b, i) => {
          const p = (t * 0.7 + i / 3 + tr.id * 0.13) % 1;
          b.scale.setScalar(0.3 + p * 1.1);
          b.visible = p < 0.92;
        });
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

  if (trap.type === 'blade') {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.12, 10), dark);
    hub.position.y = 0.06;
    const spinner = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.12), metal);
      arm.rotation.y = (i * Math.PI) / 3;
      arm.castShadow = true;
      spinner.add(arm);
    }
    spinner.position.y = 0.2;
    const reach = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.45, 32),
      new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    reach.rotation.x = -Math.PI / 2;
    reach.position.y = 0.03;
    const gem = readyGem();
    gem.position.y = 0.75;
    g.add(hub, spinner, reach, gem);
    let speed = 0;
    return {
      group: g,
      update(tr, sim, t) {
        const firing = sim.phase === 'raid' && tr.cd > TRAPS.blade.cooldown - 0.6;
        speed += ((firing ? 28 : 0.6) - speed) * 0.2;
        spinner.rotation.y += speed * 0.016;
        reach.material.opacity = firing ? 0.5 : 0;
        gem.visible = sim.phase === 'raid' && tr.cd <= 0;
        gem.rotation.y = t * 2;
        gem.position.y = 0.75 + Math.sin(t * 4) * 0.05;
      },
    };
  }

  if (trap.type === 'decoy') {
    const fake = makeChest(false);
    fake.scale.setScalar(0.75);
    g.add(fake);
    return {
      group: g,
      update(tr, sim, t) {
        const learned = sim.memory.has(tr.id);
        fake.position.y = learned ? 0 : Math.abs(Math.sin(t * 2.4)) * 0.04;
        fake.userData.gold.emissiveIntensity = learned ? 0 : 0.6 + Math.sin(t * 3) * 0.3;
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
  const model = cloneHero(h.type);
  const body = model ? model.root : primitiveHero(h.type, def);
  const flashMats = model ? model.materials : body.userData.flashMats;

  let walkAction = null;
  if (model) {
    const clip = model.clips.walk || model.clips.idle;
    if (clip) {
      walkAction = model.mixer.clipAction(clip);
      walkAction.play();
    }
  }

  // HP bar, billboarded
  const bar = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.08), new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.06), new THREE.MeshBasicMaterial({ color: 0xff4d4d, depthTest: false }));
  back.renderOrder = 20;
  fill.renderOrder = 21;
  fill.position.z = 0.001;
  bar.add(back, fill);
  bar.position.y = 1.45;

  // Class ring under the feet so heroes read at a glance
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.34, 24),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.8 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;

  g.add(body, bar, ring);
  g.position.set(h.x, 0, h.y);
  let deadT = 0;
  let walk = 0;
  let died = false;
  const view = {
    group: g,
    gone: false,
    update(hero, dt, camera) {
      const dx = hero.x - g.position.x;
      const dz = hero.y - g.position.z;
      const moving = Math.abs(dx) + Math.abs(dz) > 0.0001;
      if (moving) {
        body.rotation.y = Math.atan2(dx, dz);
        walk += dt * 14;
      }
      g.position.set(hero.x, 0, hero.y);
      bar.quaternion.copy(camera.quaternion);
      const pct = Math.max(0, hero.hp / hero.maxHp);
      fill.scale.x = Math.max(0.001, pct);
      fill.position.x = -0.29 * (1 - pct);
      const flash = hero.hitFlash > 0 ? 0xff2a2a : hero.healFlash > 0 ? 0x2aff6a : hero.pauseT > 0 ? 0x2a4a2a : 0x000000;
      for (const m of flashMats) m.emissive.setHex(flash);
      if (def.floats && hero.state === 'walk') body.position.y = 0.12 + Math.sin(walk * 0.3) * 0.04;

      if (model) {
        if (walkAction) walkAction.timeScale = moving ? 1 : 0.2;
        model.mixer.update(dt);
      }

      if (hero.state === 'dead') {
        deadT += dt;
        bar.visible = false;
        ring.visible = false;
        if (model && model.clips.death) {
          if (!died) {
            died = true;
            walkAction?.stop();
            const a = model.mixer.clipAction(model.clips.death);
            a.setLoop(THREE.LoopOnce, 1);
            a.clampWhenFinished = true;
            a.play();
          }
          if (deadT > 1.2) body.position.y = -(deadT - 1.2) * 0.6;
        } else {
          body.rotation.x = Math.min(Math.PI / 2, deadT * 6);
          body.position.y = -Math.max(0, deadT - 0.6) * 0.6;
        }
        if (deadT > 2.2) view.gone = true;
      } else if (!model && !def.floats) {
        body.position.y = Math.abs(Math.sin(walk)) * 0.05;
      }
    },
  };
  return view;
}

// Built-in stand-in models, one silhouette per class.
function primitiveHero(type, def) {
  const body = new THREE.Group();
  const cloth = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.6, emissive: 0x000000 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0b48a, roughness: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d0da, metalness: 0.8, roughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.9 });

  const robe = type === 'mage' || type === 'cleric';
  const torso = robe
    ? new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.62, 12), cloth)
    : new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.25, 4, 8), cloth);
  torso.position.y = robe ? 0.31 : 0.38;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), skin);
  head.position.y = 0.72;
  body.add(torso, head);

  if (type === 'knight') {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.8), steel);
    helm.position.y = 0.73;
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.2), new THREE.MeshStandardMaterial({ color: 0xc83a3a }));
    plume.position.set(0, 0.88, -0.02);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.03), steel);
    sword.position.set(0.24, 0.45, 0.05);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), steel);
    shield.rotation.z = Math.PI / 2;
    shield.position.set(-0.2, 0.4, 0.04);
    body.add(helm, plume, sword, shield);
  } else if (type === 'rogue') {
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.3, 10), cloth);
    hood.position.y = 0.82;
    const daggers = [0.22, -0.22].map((x) => {
      const d = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.02), steel);
      d.position.set(x, 0.36, 0.08);
      return d;
    });
    body.add(hood, ...daggers);
  } else if (type === 'mage') {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 12), cloth);
    hat.position.y = 0.95;
    hat.rotation.z = 0.15;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 16), cloth);
    brim.position.y = 0.78;
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6), wood);
    staff.position.set(0.25, 0.45, 0.05);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xb9a6ff, emissive: 0x7a5cff, emissiveIntensity: 3 })
    );
    orb.position.set(0.25, 0.94, 0.05);
    body.add(hat, brim, staff, orb);
  } else if (type === 'cleric') {
    const mitre = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.28, 4),
      new THREE.MeshStandardMaterial({ color: 0xffd76a, metalness: 0.5, roughness: 0.4 })
    );
    mitre.position.y = 0.9;
    const mace = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), wood);
    mace.position.set(0.24, 0.4, 0.05);
    const maceHead = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07), steel);
    maceHead.position.set(0.24, 0.66, 0.05);
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.015, 6, 24),
      new THREE.MeshStandardMaterial({ color: 0xfff2b0, emissive: 0xffe27a, emissiveIntensity: 2 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 1.08;
    body.add(mitre, mace, maceHead, halo);
  }
  body.traverse((o) => (o.castShadow = true));
  body.scale.setScalar(1.35);
  body.userData.flashMats = [cloth];
  return body;
}
