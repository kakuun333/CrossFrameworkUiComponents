// Shared browser adapter. Each item keeps its media plane as its clipping mask changes.
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
const gap = 8;

function stops(width, height, ratios, layout, centered, index) {
  const count = ratios.length;
  if (layout === "full_screen") {
    return ratios.map((_, i) => [(i - index) * height, height]);
  }
  if (layout.startsWith("uncontained")) {
    const widths = ratios.map(ratio => Math.min(width, height *
      (layout === "uncontained" ? 1.25 : clamp(ratio, 9 / 16, 16 / 9))));
    let x = 0;
    const cells = widths.map(size => {
      const start = x;
      x += size + gap;
      return [start, size];
    });
    const end = x - gap - width;
    const anchor = cells[index][0] - (centered ? (width - widths[index]) / 2 : 0);
    const offset = centered && end < 0 ? end / 2 : clamp(anchor, 0, end);
    return cells.map(([start, size]) => [start - offset, size]);
  }
  const multi = layout === "multi_browse";
  const middle = centered && index > 0 && index < count - 1;
  const slots = Math.min(count, multi || middle ? 3 : 2);
  const first = clamp(index - Number(middle), 0, count - slots);
  const focus = index - first;
  const room = Math.max(slots, width - (slots - 1) * gap);
  const large = slots === 1 ? room : room * (multi ? (slots === 2 ? .64 : .54) : middle ? .76 : .84);
  const preview = room - large;
  const small = Math.min(64, room * .15);
  let x = -first * (small + gap);
  return ratios.map((_, i) => {
    const distance = Math.abs(index - i);
    const size = i < first || i >= first + slots ? small : i === index ? large
      : slots === 2 ? preview : focus === 1 ? preview / 2
      : distance === 1 ? preview - small : small;
    const cell = [x, size];
    x += size + gap;
    return cell;
  });
}

// Interpolate adjacent resting positions so neighboring masks always share the same gap.
export function mountCarousel(root) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let position = 0, current = 0, drag, frame, options, ratios, vertical, centered;
  let wheel = 0, lastWheel = 0;
  const bound = n => clamp(n, 0, Math.max(0, ratios.length - 1));
  const point = event => vertical ? event.clientY : event.clientX;
  const pitch = () => Math.max(1, vertical ? root.clientHeight : root.clientWidth *
    (options.layout === "multi_browse" ? .54 : options.layout.startsWith("uncontained") ? .42 : .76));

  function paint() {
    const w = root.clientWidth, h = root.clientHeight;
    if (!options || !ratios.length || !w || !h) return;
    const {layout} = options;
    const lower = Math.floor(position), t = position - lower;
    const a = stops(w, h, ratios, layout, centered, lower);
    const b = t ? stops(w, h, ratios, layout, centered, bound(lower + 1)) : a;
    const inset = vertical && !motion.matches ? Math.min(24, h * .05) * 4 * t * (1 - t) : 0;
    a.forEach(([start, size], i) => {
      const cell = root.children[i];
      const offset = start + (b[i][0] - start) * t;
      const length = size + (b[i][1] - size) * t;
      const distance = clamp((offset + length / 2) / (vertical ? h : w) - .5, -.5, .5);
      const width = vertical ? w - 2 * inset : length;
      const height = vertical ? h - 2 * inset : h;
      const scale = motion.matches ? 1 : 1.16;
      const mediaWidth = (vertical ? w : layout.startsWith("uncontained") ? width :
        Math.max(width, w * (layout === "multi_browse" ? .54 : .84))) * (vertical ? 1 : scale);
      const mediaHeight = h * (vertical ? scale : 1);
      const dx = (width - mediaWidth) * (.5 + (motion.matches ? 0 : distance * .8));
      const dy = (height - mediaHeight) * (.5 + (motion.matches ? 0 : distance * .8));
      cell.style.width = width + "px";
      cell.style.height = height + "px";
      cell.style.transform = vertical ? "translate(" + inset + "px," + (offset + inset) + "px)"
        : "translateX(" + offset + "px)";
      const media = cell.firstElementChild;
      media.style.width = mediaWidth + "px";
      media.style.height = mediaHeight + "px";
      media.style.transform = "translate(" + dx + "px," + dy + "px)";
      cell.lastElementChild.style.opacity = clamp((width - 88) / 32, 0, 1);
      cell.setAttribute("aria-hidden", String(offset + length <= 0 || offset >= (vertical ? h : w)));
    });
  }

  function settle() {
    cancelAnimationFrame(frame);
    const start = performance.now(), from = position;
    function tick(now) {
      const t = motion.matches || from === current ? 1 : clamp((now - start) / 320, 0, 1);
      position = from + (current - from) * (1 - (1 - t) ** 3);
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }

  function request(index) {
    const next = bound(index);
    if (next !== current) options.onChange(next);
    // The host can decline a request. Settle against its latest committed index.
    settle();
  }

  function toggleVideo() {
    const video = root.children[current]?.querySelector("video");
    if (!video) return false;
    if (video.paused) video.play().catch(() => { /* Keep the poster if the codec is unavailable. */ });
    else video.pause();
    return true;
  }

  root.onblur = () => root.removeAttribute("data-pointer-focus");
  root.onkeydown = event => {
    root.removeAttribute("data-pointer-focus");
    if ((event.key === "Enter" || event.key === " ") && !event.repeat && toggleVideo()) {
      event.preventDefault();
      return;
    }
    const moves = {Home: 0, End: ratios.length - 1,
      [vertical ? "ArrowUp" : "ArrowLeft"]: current - 1,
      [vertical ? "ArrowDown" : "ArrowRight"]: current + 1};
    if (!Object.hasOwn(moves, event.key) || !ratios.length) return;
    event.preventDefault();
    request(moves[event.key]);
  };
  root.onwheel = event => {
    const delta = vertical ? event.deltaY : event.deltaX || event.deltaY;
    if (event.ctrlKey || !delta || drag || bound(current + Math.sign(delta)) === current) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 160 || wheel * delta < 0) wheel = 0;
    lastWheel = event.timeStamp;
    wheel += delta * (event.deltaMode ? 32 : 1);
    if (Math.abs(wheel) >= 48) {
      request(current + Math.sign(wheel));
      wheel = 0;
    }
  };
  root.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || !ratios.length) return;
    // Programmatic focus can inherit focus-visible from the previous keyboard target.
    root.setAttribute("data-pointer-focus", "");
    root.focus({preventScroll: true});
    cancelAnimationFrame(frame);
    drag = {id: event.pointerId, start: point(event), origin: position,
      target: [...root.children].indexOf(event.target.closest("[data-slide]"))};
    root.setPointerCapture(event.pointerId);
  };
  root.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    position = bound(drag.origin + (drag.start - point(event)) / pitch());
    paint();
  };
  root.onpointerup = event => {
    if (drag?.id !== event.pointerId) return;
    const delta = drag.start - point(event);
    if (Math.abs(delta) < 5 && drag.target === current) toggleVideo();
    const next = Math.abs(delta) < 5 && drag.target >= 0 ? drag.target
      : Math.abs(delta) > pitch() * .2 && Math.round(position) === current
        ? current + Math.sign(delta) : Math.round(position);
    drag = null;
    request(next);
  };
  root.onlostpointercapture = root.onpointercancel = event => {
    if (drag?.id === event.pointerId) { drag = null; settle(); }
  };
  const resize = new ResizeObserver(paint);
  resize.observe(root);
  motion.addEventListener("change", paint);
  return {
    update(next) {
      const reset = !options || options.layout !== next.layout || ratios.length !== next.ratios.length;
      const old = current;
      options = next;
      ratios = next.ratios;
      vertical = next.layout === "full_screen";
      centered = next.alignment === "center" || next.layout === "center_aligned_hero";
      current = bound(Math.round(next.index));
      if (current !== old) root.children[old]?.querySelector("video")?.pause();
      if (root.children[current]?.querySelector("video")) root.setAttribute("aria-keyshortcuts", "Enter Space");
      else root.removeAttribute("aria-keyshortcuts");
      if (reset) {
        cancelAnimationFrame(frame);
        position = current;
        drag = null;
      }
      if (old !== current && !reset) settle();
      else paint();
    },
    destroy() {
      resize.disconnect();
      cancelAnimationFrame(frame);
      motion.removeEventListener("change", paint);
      root.onpointerdown = root.onpointermove = root.onpointerup = root.onpointercancel =
        root.onlostpointercapture = root.onwheel = root.onkeydown = root.onblur = null;
      root.removeAttribute("data-pointer-focus");
    },
  };
}
