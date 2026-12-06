import { describe, it, expect } from 'vitest';
import { createDialogue, fillName } from '../src/story/dialogue.js';
import { createBeats } from '../src/story/beats.js';
import { storySummary } from '../src/story/save.js';
import { PROLOGUE_BEATS } from '../src/data/prologue-script.js';

describe('dialogue', () => {
  it('advances line by line and ends', () => {
    const d = createDialogue([{ who: 'Rook', text: 'a' }, { who: 'Rook', text: 'b' }]);
    expect(d.current.text).toBe('a');
    d.next();
    expect(d.current.text).toBe('b');
    d.next();
    expect(d.done).toBe(true);
    expect(d.current).toBe(null);
  });

  it('waits on a choice; choosing sets its flags and plays its reply', () => {
    const flags = { mercy: 0, dread: 0 };
    const d = createDialogue(
      [
        { text: 'A purse.', choices: [{ text: 'Take it', set: { dread: 1 }, then: [{ who: 'Rook', text: 'Ha.' }] }, { text: 'Leave it', set: { mercy: 1 } }] },
        { who: 'Rook', text: 'Onward.' },
      ],
      flags
    );
    d.next(); // ignored: a choice is pending
    expect(d.current.text).toBe('A purse.');
    d.choose(0);
    expect(flags.dread).toBe(1);
    expect(d.current.text).toBe('Ha.');
    d.next();
    expect(d.current.text).toBe('Onward.');
  });

  it('fills the player name', () => {
    expect(fillName('Up, {name}.', 'Ash')).toBe('Up, Ash.');
    expect(fillName('Up, {name}.', '')).toBe('Up, Wren.');
  });
});

describe('beats', () => {
  const beats = [
    { id: 'a', at: { x: 0, z: -10, r: 4 } },
    { id: 'stone', at: { x: 5, z: -20, r: 3 }, trigger: 'interact', prompt: 'Read the stone' },
    { id: 'reveal', at: { x: 0, z: -40, r: 5 } },
    { id: 'gate', at: { x: 0, z: -60, r: 5 }, requires: ['reveal'] },
  ];

  it('fires a beat once when the player enters its radius', () => {
    const b = createBeats(beats);
    expect(b.check({ x: 0, z: 0 })).toBe(null);
    expect(b.check({ x: 1, z: -9 })?.id).toBe('a');
    b.fire('a');
    expect(b.check({ x: 1, z: -9 })).toBe(null);
  });

  it('interact beats need the key, and offer a prompt in range', () => {
    const b = createBeats(beats);
    expect(b.check({ x: 5, z: -20 })).toBe(null);
    expect(b.prompt({ x: 5, z: -20 })?.prompt).toBe('Read the stone');
    expect(b.check({ x: 5, z: -20 }, { interact: true })?.id).toBe('stone');
  });

  it('the gate only fires after the reveal', () => {
    const b = createBeats(beats);
    expect(b.check({ x: 0, z: -60 })).toBe(null);
    b.fire('reveal');
    expect(b.check({ x: 0, z: -60 })?.id).toBe('gate');
  });

  it('reports a walk-in beat the player went around, once they are well past it', () => {
    const b = createBeats(beats);
    expect(b.passed({ x: 12, z: -12 })).toBe(null); // beside it, not past
    expect(b.passed({ x: 12, z: -21 })?.id).toBe('a'); // past its far edge (-14) by 6+
    b.fire('a');
    // the stone is optional reading: walking past it is never reported
    expect(b.passed({ x: 12, z: -40 })).toBe(null);
    expect(b.passed({ x: 12, z: -52 })?.id).toBe('reveal');
  });
});

describe('the prologue script', () => {
  it('has the beats the story needs, each with lines', () => {
    const ids = PROLOGUE_BEATS.map((b) => b.id);
    for (const id of ['wake', 'camp', 'reveal', 'gate']) expect(ids).toContain(id);
    for (const b of PROLOGUE_BEATS) expect(b.lines.length).toBeGreaterThan(0);
    expect(PROLOGUE_BEATS.find((b) => b.id === 'gate').requires).toContain('reveal');
  });

  it('every choice moves Mercy or Dread', () => {
    for (const b of PROLOGUE_BEATS) {
      for (const l of b.lines) for (const c of l.choices || []) expect(c.set && (c.set.mercy || c.set.dread)).toBeTruthy();
    }
  });
});

describe('story save summary', () => {
  it('describes where a save stands for the Continue button', () => {
    expect(storySummary(null)).toBe(null);
    expect(storySummary({ prologueDone: false })).toEqual({ chapter: 'Prologue', levelName: 'The Ashwood' });
    expect(storySummary({ prologueDone: true, level: 0, levelName: 'The First Hall' }).chapter).toBe('Act I');
  });
});
