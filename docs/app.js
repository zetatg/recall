import { rng, seedFromString, levelSpec, makePattern, Round, score, shareText, LIVES } from "./game.js";

const $ = (id) => document.getElementById(id);
const board = $("board");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Saved settings and best scores (this browser only) ----------
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem("recall:" + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("recall:" + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in local time
$("dailyDate").textContent = today.slice(5);

const state = {
  mode: store.get("mode", "shape"),
  daily: false,
  sound: store.get("sound", true),
  playing: false,
  level: 1, score: 0, lives: LIVES,
  rounds: [],      // true/false per round, for the daily share text
  random: Math.random,
  focus: 0,
};

const bestKey = () => `best:${state.mode}${state.daily ? ":" + today : ""}`;

// ---------- Sound ----------
let audio;
function beep(freq, ms = 90, type = "sine", gain = 0.06) {
  if (!state.sound) return;
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + ms / 1000);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + ms / 1000);
  } catch { /* no audio */ }
}
const NOTES = [523, 587, 659, 698, 784, 880, 988, 1047];

// ---------- HUD ----------
function hud() {
  $("level").textContent = state.level;
  $("score").textContent = state.score;
  $("lives").textContent = "♥".repeat(state.lives) + "♡".repeat(LIVES - state.lives);
  $("lives").setAttribute("aria-label", `${state.lives} ${state.lives === 1 ? "life" : "lives"}`);
  $("best").textContent = store.get(bestKey(), 0);
}

function say(text, kind = "") {
  $("msg").textContent = text;
  $("msg").className = "msg " + kind;
}

function syncModeButtons() {
  document.querySelectorAll("[data-mode]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === state.mode)));
  $("daily").setAttribute("aria-pressed", String(state.daily));
  $("sound").setAttribute("aria-pressed", String(state.sound));
  document.querySelectorAll(".modes button").forEach((b) => (b.disabled = state.playing));
  hud();
}

// ---------- Board ----------
let cells = [];
function buildBoard(size) {
  board.style.setProperty("--n", size);
  board.innerHTML = "";
  cells = [];
  for (let i = 0; i < size * size; i++) {
    const b = document.createElement("button");
    b.className = "cell";
    b.tabIndex = -1;
    b.setAttribute("aria-label", `row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}`);
    b.addEventListener("click", () => onPick(i));
    board.append(b);
    cells.push(b);
  }
  state.focus = Math.min(state.focus, cells.length - 1);
  cells[state.focus].tabIndex = 0;
}

function setFocus(i) {
  cells[state.focus].tabIndex = -1;
  state.focus = i;
  cells[i].tabIndex = 0;
  cells[i].focus();
}

board.addEventListener("keydown", (e) => {
  const n = Math.round(Math.sqrt(cells.length));
  const r = Math.floor(state.focus / n), c = state.focus % n;
  const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
  if (move) {
    e.preventDefault();
    setFocus(Math.min(n - 1, Math.max(0, r + move[0])) * n + Math.min(n - 1, Math.max(0, c + move[1])));
  }
});

// ---------- A round ----------
let round = null, spec = null, inputStart = 0, resolveRound = null;

async function showPattern(pattern) {
  board.className = "board locked";
  say("Watch…");
  await sleep(450);
  if (spec.mode === "sequence") {
    for (const [k, cell] of pattern.entries()) {
      cells[cell].classList.add("lit");
      beep(NOTES[k % NOTES.length], 120);
      await sleep(spec.showMs);
      cells[cell].classList.remove("lit");
      await sleep(reduced ? 120 : 160);
    }
  } else {
    pattern.forEach((c) => cells[c].classList.add("lit"));
    beep(660, 120);
    await sleep(spec.showMs);
    pattern.forEach((c) => cells[c].classList.remove("lit"));
  }
}

function onPick(i) {
  if (!round || round.over || !board.classList.contains("input")) return;
  const result = round.pick(i);
  if (result === "repeat") return;
  if (result === "miss") {
    cells[i].classList.add("miss");
    beep(160, 260, "square", 0.05);
    round.pattern.filter((c) => !round.picked.includes(c)).forEach((c) => cells[c].classList.add("missed"));
    resolveRound(false);
    return;
  }
  cells[i].classList.add("hit");
  beep(NOTES[(round.picked.length - 1) % NOTES.length], 80);
  if (result === "done") resolveRound(true);
  else say(`${round.remaining} to go`);
}

async function playLevel() {
  spec = levelSpec(state.level, state.mode);
  buildBoard(spec.size);
  const pattern = makePattern(spec.size, spec.cells, state.random, spec.mode);
  round = new Round(pattern, spec.mode);
  await showPattern(pattern);
  board.className = "board input";
  say(spec.mode === "sequence" ? `Your turn: ${spec.cells} in order` : `Your turn: ${spec.cells} cells`);
  inputStart = performance.now();
  if (document.activeElement === document.body || document.activeElement?.closest(".overlay")) cells[state.focus].focus({ preventScroll: true });
  const ok = await new Promise((r) => (resolveRound = r));
  board.className = "board locked";
  state.rounds.push(ok);
  if (ok) {
    const pts = score(spec, performance.now() - inputStart);
    state.score += pts;
    state.level += 1;
    say(`+${pts}`, "ok");
    await sleep(reduced ? 300 : 700);
  } else {
    state.lives -= 1;
    say(state.lives ? "Missed. Same level, new pattern." : "Out of lives.", "bad");
    await sleep(1300);
  }
  hud();
}

// ---------- Game ----------
async function startGame() {
  if (state.playing) return;
  Object.assign(state, { playing: true, level: 1, score: 0, lives: LIVES, rounds: [] });
  state.random = state.daily ? rng(seedFromString(`${today}:${state.mode}`)) : Math.random;
  $("overlay").hidden = true;
  syncModeButtons();
  while (state.lives > 0) await playLevel();
  endGame();
}

function endGame() {
  state.playing = false;
  const reached = state.level;
  const best = store.get(bestKey(), 0);
  const record = state.score > best;
  if (record) store.set(bestKey(), state.score);
  if (state.daily) store.set(`daily:${today}:${state.mode}`, { level: reached, score: state.score });
  $("ovTitle").textContent = record ? "New best!" : "Game over";
  $("ovText").textContent = `You reached level ${reached} with ${state.score} points.` + (record || !best ? "" : ` Best: ${best}.`);
  const share = shareText(today, reached, state.rounds, state.mode);
  $("share").textContent = share;
  $("share").hidden = !state.daily;
  $("copy").hidden = !state.daily;
  $("start").textContent = "Play again";
  $("overlay").hidden = false;
  say("");
  syncModeButtons();
  $("start").focus();
}

// ---------- Controls ----------
document.querySelectorAll("[data-mode]").forEach((b) =>
  b.addEventListener("click", () => {
    if (state.playing) return;
    state.mode = b.dataset.mode;
    store.set("mode", state.mode);
    syncModeButtons();
  }));
$("daily").addEventListener("click", () => {
  if (state.playing) return;
  state.daily = !state.daily;
  syncModeButtons();
  const prev = store.get(`daily:${today}:${state.mode}`, null);
  $("ovTitle").textContent = state.daily ? `Daily ${today}` : "Ready?";
  $("ovText").textContent = state.daily
    ? "Everyone gets the same patterns today." + (prev ? ` Your result so far: level ${prev.level}, ${prev.score} points.` : "")
    : "Watch the grid, then repeat the shape. Three wrong rounds and it's over.";
  $("share").hidden = $("copy").hidden = true;
});
$("sound").addEventListener("click", () => {
  state.sound = !state.sound;
  store.set("sound", state.sound);
  syncModeButtons();
});
$("start").addEventListener("click", startGame);
$("copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("share").textContent);
    $("copy").textContent = "Copied";
  } catch {
    $("copy").textContent = "Couldn't copy";
  }
  setTimeout(() => ($("copy").textContent = "Copy result"), 1500);
});
document.addEventListener("keydown", (e) => {
  if (!state.playing && !$("overlay").hidden && e.key === "Enter" && document.activeElement === document.body) startGame();
});

buildBoard(4);
syncModeButtons();
