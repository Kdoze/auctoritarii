// Hidden narrative variables. Never displayed as bars or numbers.
// They colour thoughts, a few interactions and the intensity of scenes —
// never whether the player is "good" or "bad".
const KEY = 'casa-que-mora-em-mim.progress.v1';

export const S = {
  approval: 58,  // necessidade de aprovação
  guilt: 56,     // culpa condicionada
  autonomy: 8,   // autonomia emocional
  flags: {},
  reached: 0,    // furthest chapter index reached
};

export function nudge(key, amount) {
  S[key] = Math.max(0, Math.min(100, S[key] + amount));
}

export function n(key) { return S[key] / 100; }

/** 0..1 — how loud the conditioned voice is right now. */
export function conditioning() {
  return Math.max(0, Math.min(1, (S.approval * 0.5 + S.guilt * 0.5 - S.autonomy * 0.35) / 100));
}

export function saveProgress(chapter) {
  S.reached = Math.max(S.reached, chapter);
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...S, current: chapter }));
  } catch (e) { /* ignore */ }
}

export function loadProgress() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    S.approval = d.approval ?? S.approval;
    S.guilt = d.guilt ?? S.guilt;
    S.autonomy = d.autonomy ?? S.autonomy;
    S.flags = d.flags || {};
    S.reached = d.reached || 0;
    return d.current ?? 0;
  } catch (e) { return null; }
}

export function resetProgress(keepReached = false) {
  const reached = keepReached ? S.reached : 0;
  S.approval = 58; S.guilt = 56; S.autonomy = 8; S.flags = {}; S.reached = reached;
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, current: 0 })); } catch (e) { /* ignore */ }
}
