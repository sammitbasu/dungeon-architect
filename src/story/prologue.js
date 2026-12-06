// Runs the Prologue in the exterior world: beats fire as you walk, Rook leads and waits, lore
// stones add Codex entries, the reveal and the gate are staged with the camera, and the fall
// ends in the binding on black. Calls onDone({ flags, name, codex }) when the Heart has you.

import * as THREE from 'three';
import { createBeats } from './beats.js';
import { createDialogue } from './dialogue.js';
import { PROLOGUE_BEATS, BINDING, LORE } from '../data/prologue-script.js';
import { createProps } from '../world/props.js';
import { groundAt } from '../world/controls.js';
import { pathX, pathHeight, GATE, ZONES } from '../world/terrain.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function createPrologue({ world, player, input, ui, name = '', onDone, onPause }) {
  const props = createProps(world);
  const { rook, relic, camp } = props;
  const beats = createBeats(PROLOGUE_BEATS);
  const flags = { mercy: 0, dread: 0 };
  const codex = [];
  const camera = world.camera;

  let busy = false; // a scene is playing
  let bark = null; // { lines, i, t, dur }
  let shot = null; // camera move: { from, to, fromLook, toLook, t, dur }
  let shake = 0;
  let paused = false;
  let done = false;
  let expectUnlock = false;
  let time = 0;
  const waiters = [];

  ui.setName(name);
  ui.clear();

  // ---- small async helpers, resolved from update() ----
  const waitUntil = (test) => new Promise((resolve) => waiters.push({ test, resolve }));
  const wait = (s) => {
    const until = time + s;
    return waitUntil(() => time >= until);
  };
  const pressed = () => input.take('interact') || input.take('click');
  const advance = () =>
    waitUntil(() => {
      if (!pressed()) return false;
      if (ui.typing) {
        ui.finishTyping();
        return false;
      }
      return true;
    });

  function releaseCursor() {
    if (input.locked) {
      expectUnlock = true;
      document.exitPointerLock();
    }
  }

  // ---- camera shots ----
  function cut(pos, look) {
    shot = { from: pos.clone(), to: pos.clone(), fromLook: look.clone(), toLook: look.clone(), t: 1, dur: 1 };
  }
  function move(pos, look, dur) {
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    shot = { from: camera.position.clone(), to: pos.clone(), fromLook: camera.position.clone().addScaledVector(fwd, 20), toLook: look.clone(), t: 0, dur };
    return waitUntil(() => shot && shot.t >= shot.dur);
  }
  const look = new THREE.Vector3();
  function runShot(dt) {
    if (!shot) return;
    shot.t = Math.min(shot.dur, shot.t + dt);
    const k = ease(shot.t / shot.dur);
    camera.position.lerpVectors(shot.from, shot.to, k);
    look.lerpVectors(shot.fromLook, shot.toLook, k);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake = Math.max(0, shake - dt * 0.6);
    }
    camera.lookAt(look);
  }

  // ---- lines ----
  async function playLines(lines, cues = {}) {
    const d = createDialogue(lines, flags);
    while (!d.done) {
      const line = d.current;
      if (line.before && cues[line.before]) {
        ui.hideLine();
        await cues[line.before](); // what the line describes happens first
      }
      ui.say(line, line.choices || line.input ? '' : 'E  ·  continue');
      if (line.input === 'name') {
        await waitUntil(() => !ui.typing);
        releaseCursor();
        name = await ui.askName(name || 'Wren');
        ui.setName(name);
        d.next();
        continue;
      }
      if (line.choices) {
        await waitUntil(() => !ui.typing);
        releaseCursor();
        const k = await new Promise((resolve) =>
          ui.choices(line.choices, (i) => {
            input.requestLock(); // the click is a user gesture: take the mouse back
            resolve(i);
          })
        );
        d.choose(k);
        continue;
      }
      await advance();
      if (line.cue && cues[line.cue]) await cues[line.cue]();
      d.next();
    }
    ui.hideLine();
  }

  // ---- scenes ----
  async function scene(beat) {
    busy = true;
    bark = null;
    ui.prompt(null);
    player.setControl(false);
    if (beat.cinematic === 'reveal') await revealShot();
    if (beat.cinematic === 'gate') {
      ui.objective(null);
      await gateSetup();
    }
    else rook.faceTo(player.position);
    // Turn to what the scene is about, and Rook steps in beside it, so both are in frame.
    const focus = beat.lore ? props.stones[beat.lore]?.group.position : beat.id === 'camp' ? camp.position : null;
    if (focus) {
      player.faceTo(focus);
      const back = new THREE.Vector3(player.position.x - focus.x, 0, player.position.z - focus.z).normalize();
      const side = beat.id === 'camp' ? 1.9 : -1.6;
      rook.moveTo(focus.x + back.x * 2.4 - back.z * side, focus.z + back.z * 2.4 + back.x * side);
    }

    const cues = {
      'rook-takes': async () => {
        rook.moveTo(GATE.x + 0.4, GATE.z - 6.8);
        await waitUntil(() => rook.arrived);
        await wait(0.6);
        rook.group.add(relic.stone); // into Rook's hands
        relic.stone.position.set(0.3, 1.05, -0.25);
        relic.light.intensity = 4;
        rook.faceTo(player.position);
        await wait(0.5);
      },
      dark: async () => {
        world.setPower(0);
        relic.light.visible = false;
        relic.stone.visible = false;
        shake = 0.05;
        await wait(1.4);
      },
      'rook-runs': async () => {
        rook.moveTo(GATE.x + 3.4, GATE.z + 12, true); // out past your shoulder
        await wait(1.2);
        rook.moveTo(pathX(-372) + 1.5, -372, true);
      },
      fall: async () => {
        shake = 0.35;
        const p = camera.position.clone();
        move(p.clone().add(new THREE.Vector3(0, -3.5, 0)), new THREE.Vector3(GATE.x, p.y - 7, GATE.z - 4), 1.1);
        await ui.fade(true, 900);
        rook.group.visible = false;
      },
    };

    await playLines(beat.lines, cues);

    if (beat.lore) {
      codex.push(beat.lore);
      props.stones[beat.lore]?.spend();
      ui.notice(`Codex  ·  ${LORE[beat.lore].title}`);
    }
    if (beat.id === 'camp' && flags.dread > 0) camp.purse.visible = false;
    if (beat.objective) ui.objective(beat.objective);

    if (beat.id === 'gate') {
      await binding();
      return;
    }
    shot = null;
    busy = false;
    player.setControl(true);
  }

  async function revealShot() {
    const z = ZONES.ridge - 3;
    const from = new THREE.Vector3(pathX(z) - 2.5, pathHeight(z) + 3.2, z + 6);
    const to = new THREE.Vector3(pathX(z) - 1, pathHeight(z) + 8, z - 4); // high over the lip, looking down the gorge
    cut(camera.position.clone(), camera.position.clone().add(new THREE.Vector3(0, 0, -10)));
    await move(from, new THREE.Vector3(GATE.x + 6, 30, GATE.z - 40), 1.6);
    move(to, new THREE.Vector3(GATE.x + 6, 50, GATE.z - 50), 9);
  }

  // Just inside the doors, from behind: the two of you dark against the lit back wall, the
  // Lodestone on its plinth between. The floodlight outside would bleach you, so it dims.
  async function gateSetup() {
    await ui.fade(true, 500);
    world.monolith.setGateLight(0.05);
    world.setPower(0.45); // the back wall glows, but not enough to drown the room in bloom
    player.place(new THREE.Vector3(GATE.x - 1.1, 0, GATE.z - 2.6), { x: GATE.x, z: GATE.z - 8 });
    player.update(0);
    rook.place(GATE.x + 1.3, GATE.z - 2.2);
    rook.faceTo({ x: GATE.x, z: GATE.z - 8 });
    const y = groundAt(GATE.x, GATE.z - 2);
    cut(new THREE.Vector3(GATE.x + 0.1, y + 1.75, GATE.z + 4.2), new THREE.Vector3(GATE.x, y + 1.1, GATE.z - 8)); // the plinth between you
    await ui.fade(false, 700);
  }

  async function binding() {
    ui.objective(null);
    await wait(1.2);
    await playLines(BINDING);
    await wait(0.6);
    await ui.actCard('Act I', 'The Waking Stone');
    finish();
  }

  function finish() {
    if (done) return;
    done = true;
    busy = true;
    for (const off of unhook) off();
    ui.clear();
    ui.fade(false, 1400); // the dungeon fades in from the black
    props.dispose();
    world.setPower(1);
    world.monolith.setGateLight(1);
    player.setControl(false);
    onDone?.({ flags, name: name || 'Wren', codex });
  }

  // ---- Rook leads, and waits at the next stop ----
  function leadRook() {
    const stop = beats.nextStop();
    const pz = player.position.z;
    let lead = pz - 4.5;
    if (stop) lead = Math.max(lead, stop.at.z - 2);
    const behind = rook.position.z - pz; // negative: Rook is ahead
    if (behind < -14) lead = rook.position.z; // you lag: Rook waits for you
    lead = Math.max(lead, GATE.z + 6);
    rook.moveTo(pathX(lead) + 1.4, lead, rook.position.z - lead > 9);
    rook.faceTo(player.position);
  }

  // ---- start: wake on the forest floor ----
  player.place(world.spawn, { x: pathX(-30), z: -30 });
  rook.place(pathX(-3) + 1.6, -3);
  rook.faceTo(player.position);
  world.setPower(1);
  // The wake beat is ours to play: mark it fired and hold the trigger checks while the
  // screen fades in, so it can't also fire from where you stand.
  busy = true;
  player.setControl(false);
  beats.fire('wake');
  (async () => {
    await ui.fade(true, 10);
    await wait(0.4);
    ui.fade(false, 2600);
    await wait(1.2);
    await scene(PROLOGUE_BEATS.find((b) => b.id === 'wake'));
  })();

  const unhook = [
    input.on('unlock', () => {
      if (expectUnlock) {
        expectUnlock = false;
        return;
      }
      if (!done && !paused) pause();
    }),
    input.on('escape', () => {
      if (!done && !paused && !input.locked) pause();
    }),
  ];

  function pause() {
    paused = true;
    onPause?.();
  }

  return {
    get done() {
      return done;
    },
    get paused() {
      return paused;
    },
    resume() {
      paused = false;
      input.requestLock();
    },
    skip() {
      paused = false;
      name = name || 'Wren';
      finish();
    },
    // leave without finishing (quit to menu)
    abort() {
      if (done) return;
      done = true;
      for (const off of unhook) off();
      ui.clear();
      ui.fade(false, 10);
      props.dispose();
      world.setPower(1);
      world.monolith.setGateLight(1);
      player.setControl(false);
    },
    update(dt) {
      if (paused || done) return;
      time += dt;
      ui.tick(dt);
      for (let i = waiters.length - 1; i >= 0; i--) {
        if (waiters[i].test()) waiters.splice(i, 1)[0].resolve();
      }
      if (!busy) {
        let b = beats.check(player.position, { interact: input.take('interact') });
        if (!b) {
          // went around a beat's circle: an optional one is simply missed, the rest still play
          const missed = beats.passed(player.position);
          if (missed?.optional) beats.fire(missed.id);
          else b = missed;
        }
        if (b) {
          beats.fire(b.id);
          if (b.kind === 'bark') {
            bark = { lines: b.lines, i: 0, t: 0 };
            if (b.objective) ui.objective(b.objective);
          } else scene(b);
        }
        const p = beats.prompt(player.position);
        ui.prompt(busy ? null : p?.prompt || null);
        leadRook();
      }
      input.take('click');
      // walking conversation
      if (bark && !busy) {
        const line = bark.lines[bark.i];
        if (bark.t === 0) ui.say(line);
        bark.t += dt;
        if (bark.t > 1.6 + line.text.length * 0.055) {
          bark.i++;
          bark.t = 0;
          if (bark.i >= bark.lines.length) {
            bark = null;
            ui.hideLine();
          }
        }
      }
      if (!shot) player.update(dt);
      else {
        runShot(dt);
        input.look(); // the mouse doesn't steer during a shot
      }
      if (busy) input.take('interact'); // no presses carried into the next line
      props.update(dt, time);
      const s = player.stamina;
      ui.stamina(s.value, !busy && s.value < 99.5);
    },
  };
}
