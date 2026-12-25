// The spacer represents all rows. Its top padding skips rows before the window.
export function gridWindow(width, height, offset, count, options) {
  const gap = Math.max(0, options.columnGap);
  const columns = Math.max(1, Math.floor(options.columns) > 0 ? Math.floor(options.columns)
    : Math.floor((width + gap) / (Math.max(1, options.minItemWidth) + gap)));
  const columnGap = Math.min(gap, Math.max(0, (width - columns) / Math.max(1, columns - 1)));
  const rowGap = Math.max(0, options.rowGap);
  const itemHeight = Math.max(1, options.itemHeight);
  const stride = itemHeight + rowGap;
  const extent = Math.max(0, Math.ceil(count / columns) * stride - rowGap);
  const top = Math.min(offset, Math.max(0, extent - height));
  const firstRow = Math.max(0, Math.floor(top / stride) - 1);
  const endRow = Math.ceil((top + height) / stride) + 1;
  return {start: firstRow * columns, end: Math.min(count, endRow * columns),
    columns, columnGap, rowGap, itemHeight, stride, extent, padding: firstRow * stride};
}

// Keep DOM focus on the viewport when a row is recycled. The active option
// is identified by its position in the entire collection, never its pool slot.
let sequence = 0;
export function mountGridView(host, draw) {
  const prefix = "grid-" + ++sequence + "-";
  let options, frame, current = 0;
  host.classList.add("material-grid-view");
  host.tabIndex = 0;
  const body = host.firstElementChild;
  const syncFocus = () => {
    const active = body.querySelector('[data-index="' + current + '"]');
    body.querySelector("[data-current]")?.removeAttribute("data-current");
    if (active) {
      active.dataset.current = "";
      host.setAttribute("aria-activedescendant", prefix + current);
    } else host.removeAttribute("aria-activedescendant");
  };
  function refresh(force = false) {
    if (!options) return;
    const count = options.items.length;
    current = Math.min(current, Math.max(0, count - 1));
    const next = gridWindow(host.clientWidth, host.clientHeight, host.scrollTop, count, options);
    if (!force && frame && Object.keys(next).every(k => next[k] === frame[k])) return;
    frame = next;
    Object.assign(body.style, {height: frame.extent + "px", paddingTop: frame.padding + "px",
      gridTemplateColumns: "repeat(" + frame.columns + ",minmax(0,1fr))",
      gridAutoRows: frame.itemHeight + "px", rowGap: frame.rowGap + "px", columnGap: frame.columnGap + "px"});
    draw({start: frame.start, end: frame.end, prefix});
    syncFocus();
  }
  function choose(index) {
    const {items, selectedIds, selectionMode, onSelectedIdsChanged} = options;
    const id = items[index]?.id;
    if (id == null) return;
    const chosen = selectedIds.includes(id);
    if (selectionMode === "single" && chosen) return;
    const ids = selectionMode === "single" ? [id]
      : chosen ? selectedIds.filter(value => value !== id) : [...selectedIds, id];
    onSelectedIdsChanged?.({selectedIds: ids});
  }
  function click(event) {
    const cell = event.target.closest("[data-index]");
    if (!cell || cell.parentNode !== body) return;
    current = Number(cell.dataset.index);
    host.focus({preventScroll: true});
    syncFocus();
    choose(current);
  }
  function keydown(event) {
    if (!options.items.length || event.altKey || event.metaKey || event.ctrlKey) return;
    const last = options.items.length - 1;
    const page = Math.max(1, Math.floor(host.clientHeight / frame.stride)) * frame.columns;
    const targets = {ArrowLeft: current - 1, ArrowRight: current + 1, ArrowUp: current - frame.columns,
      ArrowDown: current + frame.columns, Home: 0, End: last, PageUp: current - page, PageDown: current + page};
    const activate = event.key === "Enter" || event.key === " ";
    if (!activate && !Object.hasOwn(targets, event.key)) return;
    event.preventDefault();
    if (!activate) current = Math.min(last, Math.max(0, targets[event.key]));
    const top = Math.floor(current / frame.columns) * frame.stride;
    if (top < host.scrollTop) host.scrollTop = top;
    else if (top + frame.itemHeight > host.scrollTop + host.clientHeight)
      host.scrollTop = Math.min(top, top + frame.itemHeight - host.clientHeight);
    refresh();
    syncFocus();
    if (activate && !event.repeat) {
      host.dataset.pressing = "";
      choose(current);
    }
  }
  const release = () => host.removeAttribute("data-pressing");
  const resize = new ResizeObserver(() => refresh());
  resize.observe(host);
  const scroll = () => {
    if (!frame) return;
    // Keep the next keyboard action in view after a wheel or thumb scroll.
    const y = Math.floor(current / frame.columns) * frame.stride;
    if (y + frame.itemHeight <= host.scrollTop || y >= host.scrollTop + host.clientHeight) {
      const row = Math.floor((host.scrollTop + frame.rowGap) / frame.stride);
      current = Math.min(Math.max(0, options.items.length - 1), Math.max(0, row) * frame.columns);
    }
    refresh();
    syncFocus();
  };
  host.addEventListener("scroll", scroll);
  host.addEventListener("keydown", keydown);
  host.addEventListener("keyup", release);
  host.addEventListener("blur", release);
  host.addEventListener("click", click);
  return {
    update(next) {
      options = next;
      host.setAttribute("role", "listbox");
      host.setAttribute("aria-label", options.accessibleName);
      host.setAttribute("aria-multiselectable", String(options.selectionMode === "multiple"));
      refresh(true);
    },
    syncFocus,
    destroy() {
      resize.disconnect();
      host.removeEventListener("scroll", scroll);
      host.removeEventListener("keydown", keydown);
      host.removeEventListener("keyup", release);
      host.removeEventListener("blur", release);
      host.removeEventListener("click", click);
    },
  };
}
