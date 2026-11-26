/** Deterministic PRNG (mulberry32) so generated questions are reproducible from a seed. */
export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  shuffle<T>(items: readonly T[]): T[];
  chance(p: number): boolean;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    next,
    int,
    pick: <T,>(items: readonly T[]) => items[Math.floor(next() * items.length)],
    shuffle: <T,>(items: readonly T[]) => {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    chance: (p: number) => next() < p,
  };
}

export const randomSeed = (): number => Math.floor(Math.random() * 2 ** 31);

export const uid = (prefix = 'id'): string =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Local calendar date as yyyy-mm-dd. */
export const dateKey = (t: number | Date = Date.now()): string => {
  const d = typeof t === 'number' ? new Date(t) : t;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

export const addDays = (key: string, days: number): string => {
  const [y, mo, d] = key.split('-').map(Number);
  const dt = new Date(y, mo - 1, d + days);
  return dateKey(dt);
};

export const startOfDay = (t: number): number => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export const LETTERS = ['A', 'B', 'C', 'D', 'E'] as const;

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export const pct = (x: number) => `${Math.round(x * 100)}%`;

/**
 * Place the correct answer among distractors at a seeded position.
 * Returns the options and the index of the correct answer.
 */
export function placeAnswer<T>(rng: Rng, correct: T, distractors: T[], total = 5): { options: T[]; answerIndex: number } {
  const ds = distractors.slice(0, total - 1);
  const answerIndex = rng.int(0, ds.length);
  const options = [...ds];
  options.splice(answerIndex, 0, correct);
  return { options, answerIndex };
}

/** Collect unique distractors (by key) that are not equal to the correct one. */
export function uniqueDistractors<T>(correct: T, candidates: T[], key: (t: T) => string, count: number): T[] {
  const seen = new Set([key(correct)]);
  const out: T[] = [];
  for (const c of candidates) {
    const k = key(c);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(c);
    if (out.length === count) break;
  }
  return out;
}

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function downloadFile(name: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
