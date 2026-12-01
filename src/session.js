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

let session = null;
let timer = null;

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
  const spent = Math.round((session.totalMs - left) / 1000);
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
