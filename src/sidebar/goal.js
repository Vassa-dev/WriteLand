import { editor } from "./editor.js";
import { onFlush, queueWrite } from "./pending.js";
import { showTab } from "./tabs.js";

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
const calWeekdays = document.getElementById("cal-weekdays");
const calGrid = document.getElementById("cal-grid");
const calSummary = document.getElementById("cal-summary");

let workspace = null;
let data = { target: DEFAULT_TARGET, days: {} }; // days: { "2026-11-30": { words, goal, reached } }
let baseline = null; // the word count the last time we looked, for the open page
let dirty = false;
let saveTimer = null;

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => keyOf(new Date());
const fmt = (n) => n.toLocaleString();

function countWords(text) {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function dayInfo(key) {
  return data.days[key] || { words: 0, goal: data.target, reached: false };
}

// ----- showing it -----
function render() {
  const { words } = dayInfo(todayKey());
  const target = data.target;
  const ratio = target > 0 ? Math.min(1, words / target) : 0;
  const percent = Math.round(ratio * 100);
  const done = words >= target;

  goalText.textContent = `${fmt(words)} / ${fmt(target)} words today`;
  goalNote.textContent = done
    ? "Goal reached"
    : `${percent}% · ${fmt(target - words)} to go`;
  goalFill.style.width = percent + "%";

  statusGoalText.textContent = `Today ${fmt(words)} / ${fmt(target)}`;
  statusGoalFill.style.width = percent + "%";
  statusGoal.classList.toggle("done", done);
}

// ----- saving (in the background, a moment after the last change) -----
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

// ----- counting -----
function applyDelta(delta) {
  const key = todayKey();
  const day = dayInfo(key);
  const words = Math.max(0, day.words + delta); // deleting takes words away, but never below 0
  data.days[key] = {
    words,
    goal: data.target,
    reached: day.reached || words >= data.target,
  };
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
  if (delta !== 0) applyDelta(delta);
});

// called when a page opens or closes, so opening a long chapter doesn't count as writing it
export function setBaseline() {
  baseline = countWords(editor.getText());
}

export function clearBaseline() {
  baseline = null;
}

// ----- loading a workspace's numbers -----
export async function loadGoal(workspacePath) {
  flush(); // save the previous workspace's numbers first
  workspace = workspacePath;
  data = { target: DEFAULT_TARGET, days: {} };

  try {
    const saved = await window.api.readGoal(workspacePath);
    if (saved && typeof saved === "object") {
      if (Number.isFinite(saved.target) && saved.target >= 1) {
        data.target = Math.round(saved.target);
      }
      if (saved.days && typeof saved.days === "object") {
        for (const [key, d] of Object.entries(saved.days)) {
          if (
            !/^\d{4}-\d{2}-\d{2}$/.test(key) ||
            !d ||
            !Number.isFinite(d.words)
          )
            continue;
          data.days[key] = {
            words: Math.max(0, Math.round(d.words)),
            goal:
              Number.isFinite(d.goal) && d.goal > 0
                ? Math.round(d.goal)
                : data.target,
            reached: !!d.reached,
          };
        }
      }
    }
  } catch (err) {
    console.error(err);
  }

  render();
  if (!calendarPopover.hidden) renderCalendar();
}

// ----- changing the goal -----
function setTarget(n) {
  data.target = n;
  const day = data.days[todayKey()];
  if (day) {
    day.goal = n;
    day.reached = day.words >= n;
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

// ----- the calendar -----
// first day of the week for this computer's region (0 = Sunday ... 6 = Saturday)
const firstDay = (() => {
  try {
    const locale = new Intl.Locale(navigator.language);
    const info =
      locale.weekInfo || (locale.getWeekInfo && locale.getWeekInfo());
    return info && info.firstDay ? info.firstDay % 7 : 1;
  } catch {
    return 1;
  }
})();

let viewYear = new Date().getFullYear();
let viewMonth = new Date().getMonth();

function streak() {
  const d = new Date();
  if (!dayInfo(keyOf(d)).reached) d.setDate(d.getDate() - 1); // today may not be done yet
  let n = 0;
  while (dayInfo(keyOf(d)).reached) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function renderCalendar() {
  calTitle.textContent = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    undefined,
    { month: "long", year: "numeric" },
  );

  calWeekdays.replaceChildren(
    ...Array.from({ length: 7 }, (_, i) => {
      const el = document.createElement("span");
      // January 1, 2023 was a Sunday
      el.textContent = new Date(
        2023,
        0,
        1 + ((firstDay + i) % 7),
      ).toLocaleDateString(undefined, { weekday: "narrow" });
      return el;
    }),
  );

  const offset = (new Date(viewYear, viewMonth, 1).getDay() - firstDay + 7) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const today = todayKey();
  const cells = [];
  let reachedThisMonth = 0;

  for (let i = 0; i < offset; i++) cells.push(document.createElement("span"));

  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`;
    const info = data.days[key];
    const cell = document.createElement("span");
    cell.className = "cal-day";
    cell.textContent = day;
    if (info && info.reached) {
      cell.classList.add("reached");
      reachedThisMonth++;
    } else if (info && info.words > 0) {
      cell.classList.add("partial");
    }
    if (key === today) cell.classList.add("today");
    if (info) cell.title = `${fmt(info.words)} / ${fmt(info.goal)} words`;
    cells.push(cell);
  }
  calGrid.replaceChildren(...cells);

  const total = Object.values(data.days).filter((d) => d.reached).length;
  const line1 = document.createElement("div");
  line1.textContent = `${reachedThisMonth} ${reachedThisMonth === 1 ? "day" : "days"} this month`;
  const line2 = document.createElement("div");
  line2.textContent = `${total} in total · ${streak()}-day streak`;
  calSummary.replaceChildren(line1, line2);
}

function shiftMonth(delta) {
  const d = new Date(viewYear, viewMonth + delta, 1);
  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  renderCalendar();
}

calendarButton.addEventListener("click", (e) => {
  e.stopPropagation();
  calendarPopover.hidden = !calendarPopover.hidden;
  if (!calendarPopover.hidden) {
    viewYear = new Date().getFullYear();
    viewMonth = new Date().getMonth();
    renderCalendar();
  }
});
document
  .getElementById("cal-prev")
  .addEventListener("click", () => shiftMonth(-1));
document
  .getElementById("cal-next")
  .addEventListener("click", () => shiftMonth(1));

document.addEventListener("click", (e) => {
  if (!calendarPopover.hidden && !calendarPopover.contains(e.target)) {
    calendarPopover.hidden = true;
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") calendarPopover.hidden = true;
});

// ----- the little bar at the bottom opens this tab -----
statusGoal.addEventListener("click", () => showTab("goal"));

// a new day starts at midnight even if the app stays open
window.addEventListener("focus", render);
setInterval(render, 60000);
render();
