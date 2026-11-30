// Global leaderboard on Supabase (REST, no SDK). The publishable key is meant to ship in
// browser code; row-level security only allows reading scores and inserting valid ones.

const URL = 'https://eonzcyhnljirojkarwyk.supabase.co/rest/v1/scores';
const KEY = 'sb_publishable_o42INk3WJURMH8LoQjdPpQ_QZ-793Ap';
const HEADERS = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

export const MODES = { campaign: 'Campaign', endless: 'Endless' };

export function cleanName(name) {
  return String(name || '')
    .replace(/[^A-Za-z0-9 _.-]/g, '')
    .trim()
    .slice(0, 16);
}

export async function fetchTop(mode, limit = 20) {
  const q = `?select=name,score,waves,created_at&mode=eq.${encodeURIComponent(mode)}&order=score.desc,created_at.asc&limit=${limit}`;
  const res = await fetch(URL + q, { headers: HEADERS });
  if (!res.ok) throw new Error(`leaderboard ${res.status}`);
  return res.json();
}

export async function submitScore({ name, mode, score, waves }) {
  const body = {
    name: cleanName(name) || 'Dungeon',
    mode,
    score: Math.max(0, Math.min(10_000_000, Math.round(score))),
    waves: Math.max(0, Math.min(10_000, Math.round(waves || 0))),
  };
  const res = await fetch(URL, {
    method: 'POST',
    headers: { ...HEADERS, Prefer: 'return=minimal' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`submit ${res.status}`);
  saveLocalBest(mode, body.score);
  return body;
}

// Local fallback / personal best, kept even when the leaderboard is offline.
export function localBest(mode) {
  try {
    return Number(localStorage.getItem(`da.best.${mode}`)) || 0;
  } catch {
    return 0;
  }
}

export function saveLocalBest(mode, score) {
  try {
    if (score > localBest(mode)) localStorage.setItem(`da.best.${mode}`, String(score));
  } catch {
    /* storage blocked */
  }
}
