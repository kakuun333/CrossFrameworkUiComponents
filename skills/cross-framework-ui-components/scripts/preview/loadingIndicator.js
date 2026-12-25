// One radial contour per Material shape. Corresponding samples stay on the
// same ray, so interpolation never crosses the center or twists the outline.
const turn = 2 * Math.PI;
const samples = 120;
const contours = Array.from({length: samples}, (_, i) => {
  const a = turn * i / samples;
  const diagonal = a + Math.PI / 4;
  const x = Math.abs(Math.cos(diagonal)), y = Math.abs(Math.sin(diagonal));
  // Ray intersection with a capsule, including its two round caps.
  const pill = 0.6 * x < 0.4 * y ? 0.6 / y : 0.4 * x + Math.sqrt(0.36 - 0.16 * y * y);
  const corner = Math.acos(0.94 * Math.cos(5 * (a + Math.PI / 2))) / 5;
  return {
    x: Math.cos(a), y: Math.sin(a),
    radii: [
      0.795 + 0.205 * Math.tanh(1.5 * Math.cos(10 * a)) / Math.tanh(1.5), // Soft burst
      0.925 + 0.075 * Math.cos(9 * (a + Math.PI / 2)), // Nine-sided cookie
      0.849 / Math.cos(Math.PI / 5 - corner), // Rounded pentagon
      pill,
      0.91 + 0.09 * Math.cos(8 * a), // Sunny
      0.87 - 0.13 * Math.cos(4 * a), // Four-sided cookie
      1 / Math.hypot(x, y / 0.64), // Oval
    ],
  };
});

// Coordinates include rotation so the software-rendered Slint path can use
// the same geometry without a transform layer. See LoadingIndicatorPath.h.
export function loadingPath(ms, {
  morph_interval = 650, rotation_period = 4666, step_angle = 90, stiffness = 200, damping_ratio = 0.6,
} = {}) {
  const step = Math.floor(ms / morph_interval);
  const t = (ms % morph_interval) / 1000 * Math.sqrt(stiffness);
  const w = Math.sqrt(1 - damping_ratio ** 2);
  const progress = 1 - Math.exp(-damping_ratio * t) *
    (Math.cos(w * t) + damping_ratio / w * Math.sin(w * t));
  const angle = turn * (ms / rotation_period + (step + 1 + progress) * step_angle / 360);
  const c = 50 * Math.cos(angle), s = 50 * Math.sin(angle);
  const from = step % 7, to = (from + 1) % 7;
  let path = "M";
  for (const {x, y, radii} of contours) {
    const r = radii[from] + (radii[to] - radii[from]) * progress;
    path += (50 + r * (x * c - y * s)).toFixed(2) + " " + (50 + r * (x * s + y * c)).toFixed(2) + " ";
  }
  return path + "Z";
}

// Both the React component and the portable preview use this SVG renderer.
export function mountLoadingIndicator(host, tokens) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("width", "100%");
  svg.setAttribute("height", "100%");
  svg.setAttribute("aria-hidden", "true");
  svg.style.overflow = "visible";
  const path = document.createElementNS(ns, "path");
  path.setAttribute("fill", "currentColor");
  svg.append(path);
  host.replaceChildren(svg);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame, start;
  function tick(now) {
    if (!svg.isConnected) return dispose();
    path.setAttribute("d", loadingPath(Math.max(0, now - start), tokens));
    frame = requestAnimationFrame(tick);
  }
  function reset() {
    cancelAnimationFrame(frame);
    path.setAttribute("d", loadingPath(0, tokens));
    start = performance.now();
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  function dispose() {
    cancelAnimationFrame(frame);
    reduced.removeEventListener("change", reset);
    svg.remove();
  }
  reduced.addEventListener("change", reset);
  reset();
  return dispose;
}
