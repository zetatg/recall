// recall: game rules, with no DOM access, so they can be tested in Node.

/** Small fast seeded RNG (mulberry32). Same seed, same sequence. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFromString(s) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

/**
 * Difficulty for a level (1-based).
 * Grid grows from 4x4 to 10x10, more cells light up, and the reveal gets shorter.
 */
export function levelSpec(level, mode = "shape") {
  const size = Math.min(10, 3 + Math.ceil(level / 2));         // 4,4,5,5,6,6,...,10
  const cells = Math.min(size * size - 1, 2 + level);           // 3,4,5,...
  const showMs = mode === "sequence"
    ? Math.max(380, 750 - level * 25)                           // per cell
    : Math.max(900, 2200 - level * 90);                         // whole shape
  return { level, size, cells, showMs, mode };
}

/**
 * A pattern of `count` distinct cells on a size x size grid.
 * Shapes grow as connected blobs (each new cell touches the shape), which is what
 * makes them "shapes" you can remember rather than random dots.
 * Sequences are scattered, since the order is what you're remembering.
 */
export function makePattern(size, count, random, mode = "shape") {
  if (count < 1 || count > size * size) throw new RangeError("bad cell count");
  const idx = (r, c) => r * size + c;
  if (mode === "sequence") {
    const all = [...Array(size * size).keys()];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all.slice(0, count);
  }
  const chosen = new Set([Math.floor(random() * size * size)]);
  while (chosen.size < count) {
    const frontier = [];
    for (const cell of chosen) {
      const r = Math.floor(cell / size), c = cell % size;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < size && nc >= 0 && nc < size && !chosen.has(idx(nr, nc))) frontier.push(idx(nr, nc));
      }
    }
    chosen.add(frontier[Math.floor(random() * frontier.length)]);
  }
  return [...chosen].sort((a, b) => a - b);
}

/**
 * Tracks one round. pick(cell) returns:
 *   "hit"    correct, keep going
 *   "done"   correct and the pattern is complete
 *   "miss"   wrong cell (or wrong order in sequence mode): round lost
 *   "repeat" already picked, ignored
 */
export class Round {
  constructor(pattern, mode = "shape") {
    this.pattern = pattern;
    this.mode = mode;
    this.picked = [];
    this.over = false;
  }
  pick(cell) {
    if (this.over) return "repeat";
    if (this.picked.includes(cell)) return "repeat";
    const ok = this.mode === "sequence"
      ? this.pattern[this.picked.length] === cell
      : this.pattern.includes(cell);
    this.picked.push(cell);
    if (!ok) { this.over = true; return "miss"; }
    if (this.picked.length === this.pattern.length) { this.over = true; return "done"; }
    return "hit";
  }
  get remaining() { return this.pattern.length - this.picked.length; }
}

/** Points for clearing a level: more for bigger patterns and faster answers. */
export function score(spec, ms) {
  const base = spec.cells * 10 * (spec.mode === "sequence" ? 1.5 : 1);
  const par = spec.cells * 900;                     // ~0.9s per cell is "par"
  const speed = Math.max(0, Math.min(1, (par - ms) / par));
  return Math.round(base * (1 + speed));
}

export const LIVES = 3;

/** Text for sharing a daily result, e.g. "recall daily 2026-12-02 · level 9 · 🟩🟩🟥🟩🟥🟥". */
export function shareText(date, level, rounds, mode) {
  const marks = rounds.map((ok) => (ok ? "🟩" : "🟥")).join("");
  return `recall daily ${date}${mode === "sequence" ? " (sequence)" : ""} · level ${level}\n${marks}`;
}
