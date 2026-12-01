// FILE: src/confetti.js
const FALLBACK = ["#ec4899", "#f472b6", "#db2777", "#f9a8d4", "#be185d"];
const DURATION = 3500;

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
      p.vy += 0.35;
      p.vx *= 0.99;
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
