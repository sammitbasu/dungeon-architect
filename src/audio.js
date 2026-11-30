// Audio slots. The jam forbids AI-generated content, so no sounds ship with the code:
// the musician's files go in public/audio/ (see README there) as .ogg or .mp3 and play automatically.
// Missing files are skipped silently.

import { getSettings } from './settings.js';

const EXTS = ['ogg', 'mp3'];
const cache = new Map(); // name -> { url|null, pending:Promise }
let music = null;
let musicName = null;
let unlocked = false;

function resolve(name) {
  if (cache.has(name)) return cache.get(name);
  const entry = { url: null };
  entry.pending = (async () => {
    for (const ext of EXTS) {
      const url = `./audio/${name}.${ext}`;
      try {
        const res = await fetch(url, { method: 'HEAD' });
        const type = res.headers.get('content-type') || '';
        if (res.ok && type.startsWith('audio')) {
          entry.url = url;
          return url;
        }
      } catch {
        /* offline or missing */
      }
    }
    return null;
  })();
  cache.set(name, entry);
  return entry;
}

export function unlockAudio() {
  if (unlocked) return;
  unlocked = true;
  if (music) music.play().catch(() => {});
}

export async function sfx(name, volume = 0.7) {
  if (!unlocked) return;
  const url = await resolve(name).pending;
  if (!url) return;
  const a = new Audio(url);
  a.volume = Math.min(1, volume * getSettings().sfx);
  a.play().catch(() => {});
}

export async function playMusic(name) {
  if (musicName === name) return;
  musicName = name;
  if (music) music.pause();
  music = null;
  const url = await resolve(name).pending;
  if (!url || musicName !== name) return;
  music = new Audio(url);
  music.loop = true;
  music.volume = getSettings().music;
  if (unlocked) music.play().catch(() => {});
}

export function setMusicVolume(v) {
  if (music) music.volume = v;
}

// Preload the music lookups so the first track starts without a gap.
['music-menu', 'music-build', 'music-raid'].forEach(resolve);
