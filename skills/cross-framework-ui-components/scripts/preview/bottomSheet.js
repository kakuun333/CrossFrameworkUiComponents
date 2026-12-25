// Keep tracking independent of layout. Only the resting positions use springs.
export function bindSheetHandle(panel, handle, modal, dismiss) {
  const controller = new AbortController();
  const listen = (node, event, fn) => node.addEventListener(event, fn, {signal: controller.signal});
  let collapsed = false;
  let drag;
  let suppressClick = false;
  const height = () => panel.offsetHeight;
  const viewport = () => panel instanceof HTMLDialogElement ? window.innerHeight : panel.parentElement.clientHeight;
  const partial = () => Math.max(0, height() - (modal ? viewport() / 2 : 56));
  function settle(peek) {
    collapsed = peek && partial() > 0;
    handle.setAttribute("aria-expanded", String(!collapsed));
    panel.removeAttribute("data-dragging");
    panel.style.setProperty("--sheet-offset", (collapsed ? partial() : 0) + "px");
  }
  function toggle() {
    if (collapsed || partial()) settle(!collapsed);
    else dismiss();
  }
  listen(handle, "keydown", event => {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === "ArrowUp") settle(false);
      else if (collapsed || !partial()) dismiss();
      else settle(true);
    }
  });
  listen(handle, "click", event => {
    if (!suppressClick || event.detail === 0) toggle();
    suppressClick = false;
  });
  listen(handle, "pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    const offset = new DOMMatrixReadOnly(getComputedStyle(panel).transform).m42;
    drag = {id: event.pointerId, start: event.clientY, offset, time: event.timeStamp};
    handle.setPointerCapture(event.pointerId);
  });
  listen(handle, "pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientY - drag.start;
    if (!suppressClick && Math.abs(delta) < 5) return;
    suppressClick = true;
    panel.dataset.dragging = "";
    panel.style.setProperty("--sheet-offset", Math.min(height(), Math.max(0, drag.offset + delta)) + "px");
  });
  listen(handle, "pointerup", event => {
    if (drag?.id !== event.pointerId) return;
    const delta = event.clientY - drag.start;
    const speed = Math.abs(delta) * 1000 / Math.max(1, event.timeStamp - drag.time);
    const offset = drag.offset + delta;
    drag = null;
    if (!suppressClick) return;
    const commit = Math.abs(delta) >= 56 || (Math.abs(delta) >= 12 && speed >= 125);
    if (!commit) settle(collapsed);
    else if (delta < 0) settle(false);
    else if (!collapsed && partial() > 0 && offset < height() - 56) settle(true);
    else {
      settle(collapsed);
      dismiss();
    }
  });
  listen(handle, "lostpointercapture", () => {
    if (drag) { drag = null; settle(collapsed); }
  });
  listen(panel, "focusin", event => {
    if (collapsed && event.target !== handle) settle(false);
  });
  const resize = new ResizeObserver(() => { if (!drag) settle(collapsed); });
  resize.observe(panel);
  listen(window, "resize", () => { if (!drag) settle(collapsed); });
  settle(false);
  return {
    refresh() { if (!drag) settle(collapsed); },
    destroy() {
      controller.abort();
      resize.disconnect();
      panel.removeAttribute("data-dragging");
      panel.style.removeProperty("--sheet-offset");
    },
  };
}
