// The owner controls DOM order. During a drag only painted positions change.
export function mountListReorder(list, onDrag, {auto_scroll_gain: gain = 10, auto_scroll_max_speed: limit = 960} = {}) {
  const listeners = new AbortController();
  const listen = (type, fn) => list.addEventListener(type, fn, {signal: listeners.signal});
  let drag, settleFrame, onMove;

  function handleFor(event) {
    const handle = event.target.closest(".list-handle:enabled");
    return handle?.parentElement.parentElement === list ? handle : null;
  }

  function positions() {
    return [...list.children].map(row => ({
      row, top: row.offsetTop, height: row.offsetHeight,
    }));
  }

  // Keep each row at its last painted position until the owner accepts or
  // rejects the move, then let the CSS spring carry it to its resting slot.
  function settle(handle, fromIndex, toIndex, keyboard = false) {
    const rows = positions();
    const scale = list.getBoundingClientRect().height / list.offsetHeight;
    const origin = list.getBoundingClientRect().top;
    const focused = document.activeElement === handle;
    for (const entry of rows) entry.y = (entry.row.getBoundingClientRect().top - origin) / scale;
    list.dataset.freeze = "";
    for (const {row} of rows) row.style.removeProperty("translate");
    delete list.dataset.reordering;
    if (handle.parentElement) delete handle.parentElement.dataset.dragging;
    list.style.removeProperty("--slot-top");
    list.style.removeProperty("--slot-height");
    cancelAnimationFrame(settleFrame);
    settleFrame = requestAnimationFrame(() => {
      for (const {row, y} of rows) {
        if (row.parentElement === list) row.style.translate = "0 " + (y - row.offsetTop) + "px";
      }
      // Resolve the inverse translation before starting the transition.
      void list.offsetHeight;
      delete list.dataset.freeze;
      for (const {row} of rows) row.style.removeProperty("translate");
      if (focused && document.activeElement === document.body) handle.focus({preventScroll: true});
      if (keyboard && focused && document.activeElement === handle) handle.scrollIntoView({block: "nearest"});
    });
    if (fromIndex !== toIndex) onMove?.({itemId: handle.parentElement.dataset.id, fromIndex, toIndex});
  }

  function finish(commit) {
    if (!drag) return;
    const {handle, pointer, from, to, session, frame} = drag;
    drag = null;
    cancelAnimationFrame(frame);
    session.abort();
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
    onDrag?.(commit ? "pointer_up" : "cancel");
    settle(handle, from, commit ? to : from);
  }

  function positionRow() {
    const {rows, from, grab, gap, clientY} = drag;
    const {height, top, row} = rows[from];
    const rect = list.getBoundingClientRect();
    const y = (clientY - rect.top) * list.offsetHeight / rect.height - grab;
    const offset = Math.max(0, Math.min(list.offsetHeight - height, y));
    row.style.translate = "0 " + (offset - top) + "px";
    // Use untransformed midpoints so animated neighbors cannot move the threshold.
    // The leading edge can cross even a shorter first or last neighbor.
    let to = from;
    if (offset < top) {
      while (to > 0 && offset < rows[to - 1].top + rows[to - 1].height / 2) to--;
    } else {
      while (to < rows.length - 1 && offset + height > rows[to + 1].top + rows[to + 1].height / 2) to++;
    }
    if (drag.to === to) return;
    drag.to = to;
    const slot = rows[to].top + (to > from ? rows[to].height - height : 0);
    list.style.setProperty("--slot-top", slot + "px");
    rows.forEach(({row}, i) => {
      if (i === from) return;
      const shift = i < from && i >= to ? height + gap : i > from && i <= to ? -height - gap : 0;
      row.style.translate = "0 " + shift + "px";
    });
  }

  // Keep the last pointer position fixed in window space. A stationary pointer
  // still changes the target as the viewport scrolls beneath it.
  function scrollFrame(now) {
    const {viewport, clientY, lastTime} = drag;
    drag.frame = null;
    if (!list.isConnected || !viewport.clientHeight || getComputedStyle(viewport).overflowY === "hidden") return;
    const rect = viewport.getBoundingClientRect();
    const scale = rect.height / viewport.offsetHeight;
    const y = (clientY - rect.top) / scale - viewport.clientTop;
    const outside = y - Math.max(0, Math.min(viewport.clientHeight, y));
    const range = viewport.scrollHeight - viewport.clientHeight;
    const start = viewport.scrollTop;
    if (!outside || (outside < 0 ? start <= 0 : start >= range)) {
      drag.remainder = 0;
      return;
    }
    const speed = Math.max(-limit, Math.min(limit, outside * gain));
    const distance = speed * Math.max(0, Math.min(50, now - lastTime)) / 1000 + drag.remainder;
    const next = Math.max(0, Math.min(range, start + distance));
    viewport.scrollTop = next;
    // Scroll offsets may round to physical pixels at low speeds.
    drag.remainder = next - viewport.scrollTop;
    drag.lastTime = now;
    positionRow();
    drag.frame = requestAnimationFrame(scrollFrame);
  }

  function track(event) {
    if (event.pointerId !== drag?.pointer) return;
    drag.clientY = event.clientY;
    positionRow();
    if (drag.viewport && drag.frame == null) {
      drag.lastTime = performance.now();
      drag.frame = requestAnimationFrame(scrollFrame);
    }
  }

  listen("pointerdown", event => {
    const handle = handleFor(event);
    if (!handle || drag || !event.isPrimary || event.button !== 0 || list.children.length < 2) return;
    cancelAnimationFrame(settleFrame);
    delete list.dataset.freeze;
    const rows = positions();
    const from = rows.findIndex(entry => entry.row === handle.parentElement);
    const rect = list.getBoundingClientRect();
    const grab = (event.clientY - rect.top) * list.offsetHeight / rect.height - rows[from].top;
    const gap = rows[1].top - rows[0].top - rows[0].height;
    const session = new AbortController();
    const options = {signal: session.signal};
    handle.setPointerCapture(event.pointerId);
    handle.focus({preventScroll: true});
    const viewport = list.closest(".material-scroll-viewport, #viewport");
    drag = {rows, from, grab, gap, pointer: event.pointerId, handle, session, viewport, remainder: 0};
    viewport?.addEventListener("scroll", positionRow, options);
    window.addEventListener("blur", () => finish(false), options);
    window.addEventListener("keydown", key => {
      if (key.key === "Escape") {
        key.preventDefault();
        key.stopPropagation();
        finish(false);
      }
    }, {...options, capture: true});
    list.dataset.reordering = "";
    list.style.setProperty("--slot-height", rows[from].height + "px");
    handle.parentElement.dataset.dragging = "";
    onDrag?.("pointer_down");
    track(event);
  });
  listen("pointermove", track);
  listen("pointerup", event => {
    if (event.pointerId !== drag?.pointer) return;
    track(event);
    finish(true);
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    listen(type, event => { if (event.pointerId === drag?.pointer) finish(false); });
  }
  listen("keydown", event => {
    const handle = handleFor(event);
    if (!handle || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    if (drag) return;
    const from = [...list.children].indexOf(handle.parentElement);
    const to = from + (event.key === "ArrowUp" ? -1 : 1);
    if (list.children[to]) settle(handle, from, to, true);
  });

  return {
    update(callback) {
      onMove = callback;
      if (drag && (!list.contains(drag.handle) || drag.handle.disabled ||
          list.children.length !== drag.rows.length ||
          drag.rows.some(({row, top, height}, i) => row !== list.children[i] ||
            row.offsetTop !== top || row.offsetHeight !== height))) finish(false);
    },
    destroy() {
      listeners.abort();
      finish(false);
      cancelAnimationFrame(settleFrame);
      delete list.dataset.freeze;
      for (const row of list.children) row.style.removeProperty("translate");
    },
  };
}
