# Writeland — changes, round 6

Blocks marked `// FILE: path` are complete files: create or replace that file. Everything else is an edit to an existing file. Find the quoted text by meaning if the exact wording differs. `main.js` and `preload.js` do not change.

---

## 1. Pages open at the beginning

Right now a page you have not opened yet in this session opens with the cursor at the **end**. Pages you already visited in this session keep their remembered spot, as before. Change it so a page with no remembered spot opens at the very start, scrolled to the top.

`src/files.js`, add to the imports:

```js
import { Selection } from "@tiptap/pm/state";
```

Replace `restoreView` with:

```js
function restoreView(filePath) {
  const saved = viewState.get(filePath);
  if (saved) {
    editor.commands.setTextSelection({ from: saved.anchor, to: saved.head });
  } else {
    // never opened in this session: start at the very beginning
    const { state, view } = editor;
    view.dispatch(state.tr.setSelection(Selection.atStart(state.doc)));
  }
  editor.commands.focus(null, { scrollIntoView: false });
  deskEl.scrollTop = saved ? saved.scroll : 0;
}
```

---

## 2. Writing sessions: a third tab

The top bar's right side gets a third tab, **Writing session**, next to Summary and Writing goal. The daily goal stays exactly as it is.

- **Before a session:** the tab shows a one-line form: Time, Word goal, and a Start button. Time can be `1h`, `45m`, `1h30`, `90` or `1:30`.
- **While it runs:** the same tab shows words so far, a progress bar, the time left, and pause and stop buttons. The status bar shows a small chip with the time left and words. Clicking it opens the Writing session tab.
- **Confetti** fires once when you reach the session's word goal.
- **When the time runs out** (or you press stop) the tab shows the result until you press the check button, then goes back to the form. Finished sessions are saved in the workspace's goal file.
- Words in a session are counted from **every** page, including pages set to "don't count toward the daily goal".

The tab panel keeps the same fixed size as the other two, so nothing moves when you switch.

### 2a. `src/goal.js`: four small edits

1. Wherever `data` is created (the first declaration, and the reset at the top of `loadGoal`), add `sessions: []`:

```js
let data = { target: DEFAULT_TARGET, days: {}, sessions: [] };
```

and in `loadGoal`:

```js
  data = { target: DEFAULT_TARGET, days: {}, sessions: [] };
```

2. In `loadGoal`, inside `if (saved && typeof saved === "object") { ... }`, after the `saved.days` block, add:

```js
      if (Array.isArray(saved.sessions)) {
        data.sessions = saved.sessions
          .filter(
            (s) =>
              s &&
              typeof s.start === "string" &&
              Number.isFinite(s.words) &&
              Number.isFinite(s.goal),
          )
          .slice(-300);
      }
```

3. Add these exports anywhere after `scheduleSave` is defined:

```js
// other modules can hear about every change in the word count (net words, + or -)
const wordListeners = new Set();
export function onWordDelta(fn) {
  wordListeners.add(fn);
}

// called when a writing session ends
export function recordSession(entry) {
  data.sessions.push(entry);
  data.sessions = data.sessions.slice(-300);
  scheduleSave();
}
```

4. In the `editor.on("update", ...)` handler, right after the line `baseline = count;` and before the line that starts with `if (counting && delta !== 0)`, add:

```js
  if (delta !== 0) wordListeners.forEach((fn) => fn(delta));
```

### 2b. `src/tabs.js`: add the third panel

Replace the `panels` object with:

```js
const panels = {
  summary: document.getElementById("summary-panel"),
  goal: document.getElementById("goal-panel"),
  session: document.getElementById("session-panel"),
};
```

### 2c. `src/session.js` (new file)

```js
// FILE: src/session.js
import { onWordDelta, recordSession } from "./goal.js";
import { showTab } from "./tabs.js";
import { launchConfetti } from "./confetti.js";

const setupRow = document.getElementById("session-setup");
const runningRow = document.getElementById("session-running");
const timeInput = document.getElementById("session-time");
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
// { minutes, goal, words, reached, running, finished, endsAt, remainingMs, startedAt }
let session = null;
let timer = null;

// ----- reading what the person typed -----
// "1h", "1.5h", "1h30", "1h 30m", "45m", "45", "1:30"  ->  minutes (1 to 720), or null
export function parseDuration(text) {
  const t = String(text).trim().toLowerCase();
  let m;
  let minutes = null;
  if ((m = t.match(/^(\d+):(\d{2})$/))) {
    minutes = Number(m[1]) * 60 + Number(m[2]);
  } else if ((m = t.match(/^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)$/))) {
    minutes = Number(m[1]) * 60;
  } else if (
    (m = t.match(/^(\d+)\s*(?:h|hr|hrs|hour|hours)\s*(\d+)\s*(?:m|min|mins|minute|minutes)?$/))
  ) {
    minutes = Number(m[1]) * 60 + Number(m[2]);
  } else if ((m = t.match(/^(\d+)\s*(?:m|min|mins|minute|minutes)?$/))) {
    minutes = Number(m[1]);
  }
  if (minutes === null) return null;
  minutes = Math.round(minutes);
  return minutes >= 1 && minutes <= 720 ? minutes : null;
}

// ----- remembering the last values (just a convenience) -----
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function recall(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function fillForm() {
  timeInput.value = recall("sessionTime", "1h");
  wordsInput.value = recall("sessionWords", "500");
  errorEl.textContent = "";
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
function start(minutes, goal) {
  session = {
    minutes,
    goal,
    words: 0,
    reached: false,
    running: true,
    finished: false,
    endsAt: Date.now() + minutes * 60000,
    remainingMs: minutes * 60000,
    startedAt: new Date(),
  };
  startTimer();
  render();
}

function finish() {
  if (!session || session.finished) return;
  const left = remaining();
  const spent = Math.round((session.minutes * 60000 - left) / 60000);
  session.running = false;
  session.finished = true;
  session.remainingMs = left;
  stopTimer();

  if (spent >= 1 || session.words > 0) {
    recordSession({
      start: session.startedAt.toISOString(),
      minutes: session.minutes,
      spent,
      words: session.words,
      goal: session.goal,
      reached: session.reached,
    });
  }
  render();
}

function submit() {
  const minutes = parseDuration(timeInput.value);
  const goal = Math.round(Number(wordsInput.value));
  if (minutes === null) {
    errorEl.textContent = "Time looks like 1h, 45m, 1h30 or 90";
    return;
  }
  if (!Number.isFinite(goal) || goal < 1 || goal > 1000000) {
    errorEl.textContent = "Enter a word goal, like 500";
    return;
  }
  remember("sessionTime", timeInput.value.trim());
  remember("sessionWords", String(goal));
  errorEl.textContent = "";
  start(minutes, goal);
}

startButton.addEventListener("click", submit);
for (const input of [timeInput, wordsInput]) {
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  });
  input.addEventListener("input", () => {
    errorEl.textContent = "";
  });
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
    launchConfetti();
  }
  render();
});

fillForm();
render();
```

Add `import "./session.js";` to `src/renderer.js`, after the `goal.js` import.

### 2d. `index.html`

**The tab button.** In `#tabs`, after the Writing goal button, add:

```html
<button class="tab" data-tab="session">Writing session</button>
```

**The panel.** In `#topbar-right`, right after the `#goal-panel` block, add:

```html
<div id="session-panel" class="tab-panel" hidden>
  <div id="session-setup" class="session-row">
    <label class="session-inline">
      <span>Time</span>
      <input id="session-time" spellcheck="false" placeholder="1h, 45m" />
    </label>
    <label class="session-inline">
      <span>Word goal</span>
      <input id="session-words" inputmode="numeric" placeholder="500" />
    </label>
    <button id="session-start" class="accent-button">Start</button>
    <span id="session-error"></span>
  </div>

  <div id="session-running" class="session-row" hidden>
    <div id="session-progress">
      <div class="goal-line">
        <span id="session-text"></span>
        <span id="session-note"></span>
      </div>
      <div class="goal-bar"><div id="session-fill"></div></div>
    </div>
    <div class="goal-actions">
      <button id="session-pause" class="sticker" title="Pause">
        <svg viewBox="0 0 16 16"><path d="M5.5 4v8M10.5 4v8" /></svg>
      </button>
      <button id="session-stop" class="sticker" title="End session">
        <svg viewBox="0 0 16 16"><path d="M4.5 4.5h7v7h-7z" /></svg>
      </button>
      <button id="session-done" class="sticker" title="Done" hidden>
        <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
      </button>
    </div>
  </div>
</div>
```

**The status bar chip.** In `#statusbar`, right before `<button id="status-goal" ...>`, add:

```html
<button id="status-session" title="Writing session" hidden></button>
```

### 2e. `styles/topbar.css`: edit and append

Three tabs need a little less padding. In the `.tab` rule, change `padding: 0 12px;` to `padding: 0 10px;` and add `white-space: nowrap;`.

Append:

```css
/* writing session tab */
.session-row {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 100%;
}

/* a plain display:flex would beat the hidden attribute, so say it explicitly */
.session-row[hidden] {
  display: none;
}

.session-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-muted);
}

.session-inline input {
  box-sizing: border-box;
  height: 30px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  color: var(--text);
  font: inherit;
  font-size: 13px;
}

.session-inline input:focus {
  outline: none;
  border-color: var(--accent);
}

#session-time {
  width: 76px;
}

#session-words {
  width: 76px;
}

#session-start {
  flex-shrink: 0;
}

#session-error {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 12px;
  color: #dc2626;
}

#session-progress {
  flex: 1;
  min-width: 0;
}

#session-text {
  font-weight: 600;
  white-space: nowrap;
}

#session-note {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--text-muted);
}

#session-fill {
  height: 100%;
  width: 0;
  border-radius: 999px;
  background: var(--accent);
  transition: width 0.3s ease;
}
```

### 2f. `styles/statusbar.css`: append

```css
#status-session {
  margin-right: 14px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent-strong);
  font: inherit;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
}

#status-session:hover {
  text-decoration: underline;
}
```
