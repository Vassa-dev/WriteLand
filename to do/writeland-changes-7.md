# Writeland — changes, round 7

Blocks marked `// FILE: path` are complete files: create or replace that file. Everything else is an edit to an existing file. `main.js` and `preload.js` do not change.

---

## 1. Session time: separate hours, minutes and seconds

The single "Time" box becomes three small number boxes: `[ ] h  [ ] m  [ ] s`. Any combination works, such as 1 h 15 m 15 s, or just 90 in the minutes box. Allowed range: 1 second to 12 hours.

### 1a. `index.html`

Replace the whole `<div id="session-setup" ...> ... </div>` block (the one in `#session-panel`, with the Time input, Word goal input, Start button and error span) with:

```html
<div id="session-setup" class="session-row">
  <div class="session-time" title="How long to write">
    <input id="session-h" inputmode="numeric" maxlength="2" aria-label="Hours" />
    <span>h</span>
    <input id="session-m" inputmode="numeric" maxlength="3" aria-label="Minutes" />
    <span>m</span>
    <input id="session-s" inputmode="numeric" maxlength="3" aria-label="Seconds" />
    <span>s</span>
  </div>
  <label class="session-inline">
    <span>Words</span>
    <input id="session-words" inputmode="numeric" placeholder="500" />
  </label>
  <button id="session-start" class="accent-button">Start</button>
  <span id="session-error"></span>
</div>
```

Leave the `#session-running` block as it is.

### 1b. `styles/topbar.css`

Delete these two rules:

```css
#session-time {
  width: 76px;
}

#session-words {
  width: 76px;
}
```

Add:

```css
.session-time {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-muted);
}

.session-time input {
  box-sizing: border-box;
  height: 30px;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: center;
}

.session-time input:focus {
  outline: none;
  border-color: var(--accent);
}

#session-h {
  width: 34px;
}

#session-m,
#session-s {
  width: 40px;
}

.session-time span {
  margin-right: 6px;
}

#session-words {
  width: 64px;
}

#session-error {
  flex: 1;
}
```

(The existing `#session-error` rule stays too. The extra `flex: 1` lets the message use the leftover room.)

### 1c. `src/session.js` (replace the whole file)

```js
// FILE: src/session.js
import { onWordDelta, recordSession } from "./goal.js";
import { showTab } from "./tabs.js";
import { launchConfetti } from "./confetti.js";

const setupRow = document.getElementById("session-setup");
const runningRow = document.getElementById("session-running");
const hoursInput = document.getElementById("session-h");
const minutesInput = document.getElementById("session-m");
const secondsInput = document.getElementById("session-s");
const wordsInput = document.getElementById("session-words");
const errorEl = document.getElementById("session-error");
const startButton = document.getElementById("session-start");

const sessionText = document.getElementById("session-text");
const sessionNote = document.getElementById("session-note");
const sessionFill = document.getElementById("session-fill");
const pauseButton = document.getElementById("session-pause");
const stopButton = document.getElementById("session-stop");
const doneButton = document.getElementById("session-done");
const statusSession = document.getElementById("status-session");

const PAUSE_SVG = '<svg viewBox="0 0 16 16"><path d="M5.5 4v8M10.5 4v8" /></svg>';
const PLAY_SVG = '<svg viewBox="0 0 16 16"><path d="M5.5 3.5v9l7-4.5z" /></svg>';

const pad = (n) => String(n).padStart(2, "0");
const fmt = (n) => n.toLocaleString();

// null = no session. Otherwise:
// { totalMs, goal, words, reached, running, finished, endsAt, remainingMs, startedAt }
let session = null;
let timer = null;

// ----- reading the three time boxes -----
// an empty box counts as 0. Returns the total in seconds (1 to 12 hours), or null.
function readDuration() {
  const read = (el) => {
    const text = el.value.trim();
    if (text === "") return 0;
    return /^\d+$/.test(text) ? Number(text) : NaN;
  };
  const h = read(hoursInput);
  const m = read(minutesInput);
  const s = read(secondsInput);
  if ([h, m, s].some(Number.isNaN)) return null;
  const seconds = h * 3600 + m * 60 + s;
  return seconds >= 1 && seconds <= 12 * 3600 ? seconds : null;
}

// ----- remembering the last values (just a convenience) -----
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function recall(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function fillForm() {
  hoursInput.value = recall("sessionH", "1");
  minutesInput.value = recall("sessionM", "0");
  secondsInput.value = recall("sessionS", "0");
  wordsInput.value = recall("sessionWords", "500");
  showError("");
}

function showError(message) {
  errorEl.textContent = message;
  errorEl.title = message;
}

// ----- time -----
function remaining() {
  if (!session) return 0;
  return session.running ? Math.max(0, session.endsAt - Date.now()) : session.remainingMs;
}

function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function startTimer() {
  stopTimer();
  timer = setInterval(tick, 1000);
}

function stopTimer() {
  if (timer) clearInterval(timer);
  timer = null;
}

function tick() {
  if (!session || !session.running) return;
  if (remaining() <= 0) finish();
  else render();
}

// ----- showing it -----
function render() {
  setupRow.hidden = !!session;
  runningRow.hidden = !session;
  statusSession.hidden = !session || session.finished;
  if (!session) return;

  const { words, goal, finished, running, reached } = session;
  const percent = goal > 0 ? Math.min(100, Math.round((words / goal) * 100)) : 0;

  sessionText.textContent = `${fmt(words)} / ${fmt(goal)} words`;
  sessionFill.style.width = percent + "%";

  if (finished) {
    sessionNote.textContent = reached ? "Session finished · goal reached" : "Session finished";
  } else {
    sessionNote.textContent = `${running ? "" : "Paused · "}${clock(remaining())} left`;
  }

  pauseButton.hidden = finished;
  stopButton.hidden = finished;
  doneButton.hidden = !finished;
  pauseButton.innerHTML = running ? PAUSE_SVG : PLAY_SVG;
  pauseButton.title = running ? "Pause" : "Resume";

  statusSession.textContent = `Session ${clock(remaining())} · ${fmt(words)}/${fmt(goal)}`;
}

// ----- the life of a session -----
function start(seconds, goal) {
  session = {
    totalMs: seconds * 1000,
    goal,
    words: 0,
    reached: false,
    running: true,
    finished: false,
    endsAt: Date.now() + seconds * 1000,
    remainingMs: seconds * 1000,
    startedAt: new Date(),
  };
  startTimer();
  render();
}

function finish() {
  if (!session || session.finished) return;
  const left = remaining();
  const spent = Math.round((session.totalMs - left) / 1000); // seconds
  session.running = false;
  session.finished = true;
  session.remainingMs = left;
  stopTimer();

  if (spent >= 10 || session.words > 0) {
    recordSession({
      start: session.startedAt.toISOString(),
      seconds: Math.round(session.totalMs / 1000),
      spent,
      words: session.words,
      goal: session.goal,
      reached: session.reached,
    });
  }
  render();
}

function submit() {
  const seconds = readDuration();
  const goal = Math.round(Number(wordsInput.value));
  if (seconds === null) {
    showError("Enter a time between 1 second and 12 hours");
    return;
  }
  if (!Number.isFinite(goal) || goal < 1 || goal > 1000000) {
    showError("Enter a word goal, like 500");
    return;
  }
  remember("sessionH", hoursInput.value.trim());
  remember("sessionM", minutesInput.value.trim());
  remember("sessionS", secondsInput.value.trim());
  remember("sessionWords", String(goal));
  showError("");
  start(seconds, goal);
}

startButton.addEventListener("click", submit);
for (const input of [hoursInput, minutesInput, secondsInput, wordsInput]) {
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  });
  input.addEventListener("input", () => showError(""));
  input.addEventListener("focus", () => input.select());
}

pauseButton.addEventListener("click", () => {
  if (!session || session.finished) return;
  if (session.running) {
    session.remainingMs = remaining();
    session.running = false;
    stopTimer();
  } else {
    session.endsAt = Date.now() + session.remainingMs;
    session.running = true;
    startTimer();
  }
  render();
});

stopButton.addEventListener("click", finish);

doneButton.addEventListener("click", () => {
  session = null;
  fillForm();
  render();
});

statusSession.addEventListener("click", () => showTab("session"));

// words written while the session runs (any page)
onWordDelta((delta) => {
  if (!session || !session.running) return;
  session.words = Math.max(0, session.words + delta);
  if (!session.reached && session.words >= session.goal) {
    session.reached = true;
    launchConfetti(); // the session's word goal was hit
  }
  render();
});

fillForm();
render();
```

---

## 2. Confetti uses the theme color

Until now only two of every eight pieces used your accent color. Now **every** piece is a shade of the current accent color (the pink, blue, green and so on you picked), so the confetti always matches the theme. It works in light and night mode.

The session goal already fires confetti once when you hit it (see `onWordDelta` in `session.js` above). The daily goal fires it as before. Both use the same function.

### `src/confetti.js` (replace the whole file)

```js
// FILE: src/confetti.js
const FALLBACK = ["#ec4899", "#f472b6", "#db2777", "#f9a8d4", "#be185d"];
const DURATION = 3500;

// shades of the current accent color, read from the page so they follow the theme
function themeColors() {
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;";
  document.body.append(probe);

  const read = (css) => {
    probe.style.color = "";
    probe.style.color = css;
    return probe.style.color ? getComputedStyle(probe).color : "";
  };

  const shades = [
    "var(--accent)",
    "var(--accent-strong)",
    "color-mix(in srgb, var(--accent) 65%, white)",
    "color-mix(in srgb, var(--accent) 40%, white)",
    "color-mix(in srgb, var(--accent) 75%, black)",
  ]
    .map(read)
    .filter(Boolean);

  probe.remove();
  return shades.length ? shades : FALLBACK;
}

export function launchConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;

  const canvas = document.createElement("canvas");
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:500;";
  document.body.append(canvas);

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const colors = themeColors();

  const pieces = Array.from({ length: 150 }, () => ({
    x: w * (0.25 + Math.random() * 0.5),
    y: h * 0.3,
    vx: (Math.random() - 0.5) * 16,
    vy: -Math.random() * 13 - 4,
    size: 6 + Math.random() * 6,
    rotation: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  const start = performance.now();

  function frame(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, w, h);

    for (const p of pieces) {
      p.vy += 0.35; // gravity
      p.vx *= 0.99; // air drag
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.spin;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (DURATION - elapsed) / 800));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }

    if (elapsed < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  }

  requestAnimationFrame(frame);
}
```
