// Story beats placed in the world. A beat fires once, when the player walks into its circle (or
// presses interact inside it, for lore stones), and only after the beats it requires.
// beat: { id, at: { x, z, r }, trigger?: 'enter' | 'interact', prompt?, requires?: [ids] }

export function createBeats(beats) {
  const fired = new Set();
  const inside = (b, p) => Math.hypot(p.x - b.at.x, p.z - b.at.z) <= b.at.r;
  const ready = (b) => !fired.has(b.id) && (b.requires || []).every((r) => fired.has(r));

  return {
    fired,
    check(pos, { interact = false } = {}) {
      for (const b of beats) {
        if (!ready(b) || !inside(b, pos)) continue;
        if (b.trigger === 'interact' && !interact) continue;
        return b;
      }
      return null;
    },
    // the interact beat the player is standing at, for the on-screen prompt
    prompt(pos) {
      return beats.find((b) => b.trigger === 'interact' && ready(b) && inside(b, pos)) || null;
    },
    fire(id) {
      fired.add(id);
    },
    // a walk-in beat the player went around and is now well past (the path runs to -z), so the
    // story can still play it, or let it go, instead of waiting at it forever
    passed(pos, margin = 6) {
      return beats.find((b) => b.trigger !== 'interact' && ready(b) && pos.z < b.at.z - b.at.r - margin) || null;
    },
    // the next beat ahead that fires by walking in (Rook waits there)
    nextStop() {
      return beats.find((b) => b.trigger !== 'interact' && ready(b)) || null;
    },
  };
}
