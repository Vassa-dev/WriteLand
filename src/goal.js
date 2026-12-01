import { editor } from "./editor.js";
import { onFlush, queueWrite } from "./pending.js";
import { showTab } from "./tabs.js";
import { launchConfetti } from "./confetti.js";

const DEFAULT_TARGET = 1000;

const goalText = document.getElementById("goal-text");
const goalNote = document.getElementById("goal-note");
const goalFill = document.getElementById("goal-fill");
const statusGoal = document.getElementById("status-goal");
const statusGoalText = document.getElementById("status-goal-text");
const statusGoalFill = document.getElementById("status-goal-fill");

const goalChange = document.getElementById("goal-change");
const goalEdit = document.getElementById("goal-edit");
const goalInput = document.getElementById("goal-input");
const goalOk = document.getElementById("goal-ok");
const goalCancel = document.getElementById("goal-cancel");

const calendarButton = document.getElementById("goal-calendar");
const calendarPopover = document.getElementById("calendar-popover");
const calTitle = document.getElementById("cal-title");
const calPrev = document.getElementById("cal-prev");
const calNext = document.getElementById("cal-next");
const calWeekdays = document.getElementById("cal-weekdays");
const calMonths = document.getElementById("cal-months");
const calGrid = document.getElementById("cal-grid");
const calReadout = document.getElementById("cal-readout");
const calSummary = document.getElementById("cal-summary");

let workspace = null;
let data = { target: DEFAULT_TARGET, days: {}, sessions: [] };
let baseline = null;
let counting = true;
let dirty = false;
let saveTimer = null;

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const fmt = (n) => n.toLocaleString();
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

function addDays(d, n) {
  const result = new Date(d);
  result.setDate(result.getDate() + n);
  return result;
}

function countWords(text) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function dayInfo(key) {
  return data.days[key] || { words: 0, goal: data.target, reached: false };
}

function render() {
  const { words } = dayInfo(todayKey());
  const target = data.target;
  const ratio = target > 0 ? Math.min(1, words / target) : 0;
  const percent = Math.round(ratio * 100);
  const done = words >= target;

  goalText.textContent = `${fmt(words)} / ${fmt(target)} words today`;
  goalNote.textContent = !counting
    ? "This page doesn't count toward your goal"
    : done
      ? "Goal reached"
      : `${percent}% · ${fmt(target - words)} to go`;
  goalFill.style.width = percent + "%";

  statusGoalText.textContent = `Today ${fmt(words)} / ${fmt(target)}`;
  statusGoalFill.style.width = percent + "%";
  statusGoal.classList.toggle("done", done);
}

function scheduleSave() {
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 1500);
}

function flush() {
  clearTimeout(saveTimer);
  saveTimer = null;
  if (!dirty || !workspace) return;
  dirty = false;
  const root = workspace;
  const snapshot = JSON.parse(JSON.stringify(data));
  queueWrite(() => window.api.writeGoal(root, snapshot));
}

onFlush(flush);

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

function applyDelta(delta) {
  const key = todayKey();
  const day = dayInfo(key);
  const words = Math.max(0, day.words + delta);
  const reached = day.reached || words >= data.target;
  data.days[key] = { words, goal: data.target, reached };

  if (reached && !day.reached) launchConfetti();

  scheduleSave();
  render();
  if (!calendarPopover.hidden) renderCalendar();
}

editor.on("update", () => {
  const count = countWords(editor.getText());
  if (baseline === null) {
    baseline = count;
    return;
  }
  const delta = count - baseline;
  baseline = count;
  if (delta !== 0) wordListeners.forEach((fn) => fn(delta));
  if (counting && delta !== 0) applyDelta(delta);
});

export function setBaseline() {
  baseline = countWords(editor.getText());
}

export function clearBaseline() {
  baseline = null;
  counting = true;
  render();
}

export function setCounting(value) {
  counting = value;
  render();
}

export async function loadGoal(workspacePath) {
  flush();
  workspace = workspacePath;
  data = { target: DEFAULT_TARGET, days: {}, sessions: [] };

  try {
    const saved = await window.api.readGoal(workspacePath);
    if (saved && typeof saved === "object") {
      if (Number.isFinite(saved.target) && saved.target >= 1) {
        data.target = Math.round(saved.target);
      }
      if (saved.days && typeof saved.days === "object") {
        for (const [key, d] of Object.entries(saved.days)) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !d || !Number.isFinite(d.words)) continue;
          data.days[key] = {
            words: Math.max(0, Math.round(d.words)),
            goal: Number.isFinite(d.goal) && d.goal > 0 ? Math.round(d.goal) : data.target,
            reached: !!d.reached,
          };
        }
      }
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
    }
  } catch (err) {
    console.error(err);
  }

  render();
  if (!calendarPopover.hidden) renderCalendar();
}

function setTarget(n) {
  data.target = n;
  const day = data.days[todayKey()];
  if (day) {
    const wasReached = day.reached;
    day.goal = n;
    day.reached = day.words >= n;
    if (day.reached && !wasReached) launchConfetti();
  }
  scheduleSave();
  render();
  if (!calendarPopover.hidden) renderCalendar();
}

function openEdit() {
  goalInput.value = data.target;
  goalChange.hidden = true;
  goalEdit.hidden = false;
  goalInput.focus();
  goalInput.select();
}

function closeEdit() {
  goalEdit.hidden = true;
  goalChange.hidden = false;
}

function commitEdit() {
  const n = Math.round(Number(goalInput.value));
  closeEdit();
  if (Number.isFinite(n) && n >= 1 && n !== data.target) {
    setTarget(Math.min(n, 1000000));
  }
}

goalChange.addEventListener("click", openEdit);
goalOk.addEventListener("click", commitEdit);
goalCancel.addEventListener("click", closeEdit);
for (const button of [goalOk, goalCancel]) {
  button.addEventListener("mousedown", (e) => e.preventDefault());
}
goalInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    commitEdit();
  } else if (e.key === "Escape") {
    e.stopPropagation();
    closeEdit();
  }
});
goalInput.addEventListener("blur", () => {
  if (!goalEdit.hidden) commitEdit();
});

const MONTHS_SHOWN = 6;
const CELL = 14;
const READOUT_HINT = "Hover a day to see what you wrote.";

const firstDay = (() => {
  try {
    const locale = new Intl.Locale(navigator.language);
    const info = locale.weekInfo || (locale.getWeekInfo && locale.getWeekInfo());
    return info && info.firstDay ? info.firstDay % 7 : 1;
  } catch {
    return 1;
  }
})();

let viewEnd = startOfMonth(new Date());

function level(info) {
  if (!info) return 0;
  if (info.reached) return 4;
  if (info.words <= 0) return 0;
  const ratio = info.goal > 0 ? info.words / info.goal : 0;
  return ratio < 1 / 3 ? 1 : ratio < 2 / 3 ? 2 : 3;
}

function streak() {
  let d = new Date();
  if (!dayInfo(keyOf(d)).reached) d = addDays(d, -1);
  let n = 0;
  while (dayInfo(keyOf(d)).reached) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function describe(key) {
  const [y, m, d] = key.split("-").map(Number);
  const label = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const info = data.days[key];
  if (!info || (info.words <= 0 && !info.reached)) return `${label} — nothing counted`;
  return `${label} — ${fmt(info.words)} of ${fmt(info.goal)} words${info.reached ? " · goal reached" : ""}`;
}

function renderCalendar() {
  const first = new Date(viewEnd.getFullYear(), viewEnd.getMonth() - (MONTHS_SHOWN - 1), 1);
  const last = new Date(viewEnd.getFullYear(), viewEnd.getMonth() + 1, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const monthYear = (d) =>
    d.toLocaleDateString(undefined, { month: "short", year: "numeric" });
  calTitle.textContent = `${monthYear(first)} – ${monthYear(last)}`;
  calNext.disabled = viewEnd >= startOfMonth(today);
  calReadout.textContent = READOUT_HINT;

  calWeekdays.replaceChildren(
    ...Array.from({ length: 7 }, (_, i) => {
      const el = document.createElement("span");
      if (i % 2 === 1) {
        el.textContent = new Date(2023, 0, 1 + ((firstDay + i) % 7)).toLocaleDateString(
          undefined,
          { weekday: "short" },
        );
      }
      return el;
    }),
  );

  const gridStart = addDays(first, -((first.getDay() - firstDay + 7) % 7));
  const totalDays = Math.round((last - gridStart) / 86400000) + 1;
  const columns = Math.ceil(totalDays / 7);

  const cells = [];
  const labels = [];
  let rangeWords = 0;
  let rangeReached = 0;

  for (let c = 0; c < columns; c++) {
    for (let r = 0; r < 7; r++) {
      const date = addDays(gridStart, c * 7 + r);
      const cell = document.createElement("i");
      cell.className = "cal-cell";
      const inRange = date >= first && date <= last;

      if (!inRange) {
        cell.classList.add("blank");
      } else if (date > today) {
        cell.classList.add("future");
      } else {
        const key = keyOf(date);
        const info = data.days[key];
        cell.classList.add("l" + level(info));
        cell.dataset.key = key;
        if (info) {
          rangeWords += info.words;
          if (info.reached) rangeReached++;
        }
        if (date.getTime() === today.getTime()) cell.classList.add("today");
      }

      if (inRange && date.getDate() === 1) labels.push({ column: c, date });
      cells.push(cell);
    }
  }

  calMonths.style.width = columns * CELL + "px";
  calMonths.replaceChildren(
    ...labels.map(({ column, date }) => {
      const el = document.createElement("span");
      el.textContent = date.toLocaleDateString(undefined, { month: "short" });
      el.style.left = column * CELL + "px";
      return el;
    }),
  );
  calGrid.replaceChildren(...cells);

  const total = Object.values(data.days).filter((d) => d.reached).length;
  const line1 = document.createElement("div");
  line1.textContent = `${rangeReached} ${rangeReached === 1 ? "day" : "days"} reached · ${fmt(rangeWords)} words in this range`;
  const line2 = document.createElement("div");
  line2.textContent = `${total} in total · ${streak()}-day streak`;
  calSummary.replaceChildren(line1, line2);
}

function shiftRange(direction) {
  const next = new Date(viewEnd.getFullYear(), viewEnd.getMonth() + direction * MONTHS_SHOWN, 1);
  const limit = startOfMonth(new Date());
  viewEnd = next > limit ? limit : next;
  renderCalendar();
}

calPrev.addEventListener("click", () => shiftRange(-1));
calNext.addEventListener("click", () => shiftRange(1));

calGrid.addEventListener("mouseover", (e) => {
  const cell = e.target.closest(".cal-cell[data-key]");
  if (cell) calReadout.textContent = describe(cell.dataset.key);
});
calGrid.addEventListener("mouseleave", () => {
  calReadout.textContent = READOUT_HINT;
});

calendarButton.addEventListener("click", (e) => {
  e.stopPropagation();
  calendarPopover.hidden = !calendarPopover.hidden;
  if (!calendarPopover.hidden) {
    viewEnd = startOfMonth(new Date());
    renderCalendar();
  }
});

document.addEventListener("click", (e) => {
  if (!calendarPopover.hidden && !calendarPopover.contains(e.target)) {
    calendarPopover.hidden = true;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") calendarPopover.hidden = true;
});

statusGoal.addEventListener("click", () => showTab("goal"));

window.addEventListener("focus", render);
setInterval(render, 60000);
render();
