// Audio hooks. The jam forbids AI-generated content, so no sounds ship with the code:
// drop human-made files into public/audio/ (see README there) and they play automatically.
// Missing files are ignored silently.

const cache = new Map();
let music = null;
let musicName = null;
let unlocked = false;

function load(name) {
  if (cache.has(name)) return cache.get(name);
  const a = new Audio(`./audio/${name}.ogg`);
  a.preload = 'auto';
  const entry = { audio: a, ok: true };
  a.addEventListener('error', () => (entry.ok = false));
  cache.set(name, entry);
  return entry;
}

export function unlockAudio() {
  unlocked = true;
  if (musicName && music) music.play().catch(() => {});
}

export function sfx(name, volume = 0.7) {
  if (!unlocked) return;
  const e = load(name);
  if (!e.ok) return;
  const a = e.audio.cloneNode();
  a.volume = volume;
  a.play().catch(() => {});
}

export function playMusic(name) {
  if (musicName === name) return;
  if (music) music.pause();
  musicName = name;
  const e = load(name);
  music = e.audio;
  music.loop = true;
  music.volume = 0.45;
  if (unlocked && e.ok) music.play().catch(() => {});
}
