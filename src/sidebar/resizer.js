const sidebar = document.getElementById("sidebar");
const resizer = document.getElementById("resizer");
const workspaceBox = document.getElementById("workspace");

const MIN_WIDTH = 160;
const MAX_WIDTH = 600;
const COLLAPSE_BELOW = 100; // drag narrower than this and the sidebar hides

let sidebarWidth = 260;
let sidebarCollapsed = false;

// remember the last size between launches
try {
  const saved = JSON.parse(localStorage.getItem("sidebar"));
  if (saved) {
    sidebarWidth = Math.min(Math.max(saved.width, MIN_WIDTH), MAX_WIDTH);
    sidebarCollapsed = !!saved.collapsed;
  }
} catch {}

function applySidebar() {
  sidebar.style.width = sidebarWidth + "px";
  sidebar.hidden = sidebarCollapsed;
  resizer.classList.toggle("collapsed", sidebarCollapsed);
}

function saveSidebar() {
  try {
    localStorage.setItem(
      "sidebar",
      JSON.stringify({ width: sidebarWidth, collapsed: sidebarCollapsed }),
    );
  } catch {}
}

let dragging = false;
let moved = false;
let startX = 0;

resizer.addEventListener("mousedown", (e) => {
  dragging = true;
  moved = false;
  startX = e.clientX;
  document.body.classList.add("resizing");
  e.preventDefault();
});

document.addEventListener("mousemove", (e) => {
  if (!dragging) return;
  if (!moved && Math.abs(e.clientX - startX) < 3) return;
  moved = true;

  const raw = e.clientX - workspaceBox.getBoundingClientRect().left;
  if (raw < COLLAPSE_BELOW) {
    sidebarCollapsed = true;
  } else {
    sidebarCollapsed = false;
    sidebarWidth = Math.min(Math.max(raw, MIN_WIDTH), MAX_WIDTH);
  }
  applySidebar();
});

document.addEventListener("mouseup", () => {
  if (!dragging) return;
  dragging = false;
  document.body.classList.remove("resizing");

  // a plain click on the collapsed strip opens the sidebar again
  if (!moved && sidebarCollapsed) {
    sidebarCollapsed = false;
    applySidebar();
  }
  saveSidebar();
});

applySidebar();
