// the two tabs on the right of the top bar: Summary and Writing goal
const tabs = [...document.querySelectorAll(".tab")];
const panels = {
  summary: document.getElementById("summary-panel"),
  goal: document.getElementById("goal-panel"),
  session: document.getElementById("session-panel"),
};

export function showTab(name) {
  for (const tab of tabs) tab.classList.toggle("active", tab.dataset.tab === name);
  for (const [key, el] of Object.entries(panels)) el.hidden = key !== name;
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => showTab(tab.dataset.tab));
});

showTab("summary");
