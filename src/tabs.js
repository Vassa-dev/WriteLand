// the three tabs in the top bar
const tabs = [...document.querySelectorAll(".tab")];
const panels = {
  formatting: document.getElementById("toolbar"),
  summary: document.getElementById("summary-panel"),
  goal: document.getElementById("goal-panel"),
};

export function showTab(name) {
  for (const tab of tabs)
    tab.classList.toggle("active", tab.dataset.tab === name);
  for (const [key, el] of Object.entries(panels)) el.hidden = key !== name;
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => showTab(tab.dataset.tab));
});

showTab("formatting");
