// Use UTC for civil arithmetic only. Read the local calendar once per open.
const iso = date => date.toISOString().slice(0, 10);
const parse = text => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < "1900-01-01" || text > "2100-12-31") return null;
  const date = new Date(text + "T00:00:00Z");
  return Number.isFinite(+date) && iso(date) === text ? date : null;
};
const civil = (year, month, day) => new Date(Date.UTC(year, month, day));
const format = (date, options) => date.toLocaleDateString("en-US", { timeZone: "UTC", ...options });
const inRange = date => date.getUTCFullYear() >= 1900 && date.getUTCFullYear() <= 2100;

function shift(date, months, days = 0) {
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + months;
  return civil(y, m, Math.min(date.getUTCDate(), civil(y, m + 1, 0).getUTCDate()) + days);
}

export function mountDatePicker(host, calendarIcon, editIcon) {
  const el = (parent, tag, cls, text = "") => {
    const node = document.createElement(tag);
    node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  };
  const button = (parent, cls, text, action) => {
    const node = el(parent, "button", cls, text);
    node.type = "button";
    node.onclick = action;
    return node;
  };
  function icon(parent, source) {
    const glyph = el(parent, "span", "dp-icon");
    glyph.style.maskImage = "url(" + JSON.stringify(source) + ")";
    return glyph;
  }
  const root = el(host, "div", "md-date-picker");
  const anchor = button(root, "dp-anchor", "", open);
  anchor.setAttribute("aria-haspopup", "dialog");
  const label = el(anchor, "span", "dp-label");
  const value = el(anchor, "span", "dp-value");
  icon(anchor, calendarIcon);
  let options, panel, cursor, today, draft, inputMode, years, session;
  let body, days, headline, mode, ok, entry, help, title, prev, next, calendar, editor;
  const modal = () => options.variant !== "docked";
  function close(restore = true) {
    if (!panel) return;
    session.abort();
    if (panel instanceof HTMLDialogElement) panel.close();
    panel.remove();
    panel = null;
    anchor.setAttribute("aria-expanded", "false");
    if (restore) anchor.focus({ preventScroll: true });
  }
  function confirm() {
    if (!parse(draft) || options.disabled) return;
    close();
    if (draft !== options.selectedDate) options.onChange?.(draft);
  }
  function position() {
    const rect = anchor.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const up = below < 368 && above > below;
    panel.style.maxHeight = Math.max(0, up ? above : below) + "px";
    panel.style.left = Math.max(8, Math.min(innerWidth - panel.offsetWidth - 8, rect.left)) + "px";
    panel.style.top = (up ? rect.top - panel.offsetHeight - 4 : rect.bottom + 4) + "px";
  }
  function open() {
    if (options.disabled) return;
    if (panel) { close(); return; }
    const now = new Date();
    today = parse(options.today) || civil(now.getFullYear(), now.getMonth(), now.getDate());
    cursor = parse(options.selectedDate) || today;
    draft = parse(options.selectedDate) ? options.selectedDate : "";
    years = false;
    inputMode = options.variant === "modal_input";
    session = new AbortController();
    const {signal} = session;
    panel = el(root, modal() ? "dialog" : "div", "dp-panel");
    anchor.setAttribute("aria-expanded", "true");
    panel.setAttribute("aria-label", options.label + " picker");
    panel.setAttribute("role", "dialog");
    if (modal()) {
      panel.oncancel = e => { e.preventDefault(); close(); };
      panel.onclick = e => {
        if (e.target !== panel) return;
        const r = panel.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right ||
            e.clientY < r.top || e.clientY > r.bottom) close();
      };
      const header = el(panel, "div", "dp-header");
      el(header, "span", "dp-caption", "Select date");
      headline = el(header, "div", "dp-headline");
      mode = button(header, "dp-mode", "", () => {
        inputMode = !inputMode;
        years = false;
        cursor = parse(draft) || cursor;
        renderMode();
      });
    } else {
      panel.popover = "manual";
      document.addEventListener("pointerdown", e => {
        if (!root.contains(e.target)) close(false);
      }, { capture: true, signal });
      document.addEventListener("focusin", e => {
        if (!panel.contains(e.target) && e.target !== anchor) close(false);
      }, { signal });
      window.addEventListener("resize", position, {signal});
      window.addEventListener("scroll", position, {signal, capture: true});
    }
    body = el(panel, "div", "dp-body");
    calendar = el(body, "div", "dp-calendar");
    const nav = el(calendar, "div", "dp-nav");
    title = button(nav, "dp-title", "", () => { years = !years; renderGrid(true); });
    prev = button(nav, "dp-prev", "‹", () => page(-1));
    next = button(nav, "dp-next", "›", () => page(1));
    days = el(calendar, "div", "dp-days");
    days.setAttribute("role", "group");
    days.onkeydown = navigate;
    panel.onkeydown = e => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      if (years) { years = false; renderGrid(true); }
      else close();
    };
    if (modal()) {
      editor = el(body, "label", "dp-editor", "Date");
      entry = el(editor, "input", "dp-input");
      entry.placeholder = "YYYY-MM-DD";
      entry.value = draft;
      entry.setAttribute("aria-label", "Date");
      entry.oninput = () => { draft = entry.value; updateDraft(); };
      entry.onkeydown = e => { if (e.key === "Enter") confirm(); };
      help = el(editor, "span", "dp-help");
      help.setAttribute("aria-live", "polite");
      const actions = el(panel, "div", "dp-actions");
      button(actions, "", "Cancel", () => close());
      ok = button(actions, "", "OK", confirm);
      panel.showModal();
    } else {
      panel.showPopover();
      position();
    }
    renderMode();
  }
  function updateDraft() {
    if (!modal()) return;
    const valid = parse(draft);
    const error = !valid && draft !== "";
    ok.disabled = !valid;
    headline.textContent = valid ? format(valid, { weekday: "short", month: "short", day: "numeric" }) : "Enter date";
    entry.setAttribute("aria-invalid", String(error));
    help.textContent = error ? "Use YYYY-MM-DD (1900–2100)" : "YYYY-MM-DD";
  }
  function renderMode() {
    body.classList.toggle("dp-typing", inputMode);
    calendar.inert = inputMode;
    if (modal()) {
      editor.inert = !inputMode;
      mode.setAttribute("aria-label", inputMode ? "Switch to calendar" : "Switch to input");
      mode.replaceChildren();
      icon(mode, inputMode ? calendarIcon : editIcon);
      updateDraft();
    }
    if (inputMode) {
      entry.value = draft;
      entry.focus();
      entry.select();
    } else renderGrid(true);
  }
  function page(direction, focus = false) {
    const delta = years ? Math.max(1900, Math.min(2100, cursor.getUTCFullYear() + direction * 12)) -
      cursor.getUTCFullYear() : direction;
    move(shift(cursor, years ? delta * 12 : delta), focus);
  }
  function move(date, focus) {
    if (!inRange(date)) return;
    const changed = date.getUTCMonth() !== cursor.getUTCMonth() || date.getUTCFullYear() !== cursor.getUTCFullYear();
    const direction = date > cursor ? 1 : -1;
    cursor = date;
    renderGrid(focus);
    if (changed && !years && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      days.animate([{ transform: "translateX(" + direction * 36 + "px)", opacity: .6 },
        { transform: "translateX(0)", opacity: 1 }], {duration: 250, easing: "ease-out"});
    }
  }
  function navigate(e) {
    const step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: years ? -3 : -7, ArrowDown: years ? 3 : 7}[e.key];
    if (step) move(years ? shift(cursor, step * 12) : shift(cursor, 0, step), true);
    else if (e.key === "PageDown" || e.key === "PageUp") page(e.key === "PageDown" ? 1 : -1, true);
    else return;
    e.preventDefault();
  }
  function renderGrid(focus) {
    const year = cursor.getUTCFullYear(), month = cursor.getUTCMonth();
    const start = 1900 + Math.floor((year - 1900) / 12) * 12;
    const end = Math.min(2100, start + 11);
    const monthTitle = format(cursor, {month: "long", year: "numeric"});
    title.textContent = monthTitle + (years ? "  ▴" : "  ▾");
    title.setAttribute("aria-expanded", String(years));
    prev.setAttribute("aria-label", years ? "Previous years" : "Previous month");
    next.setAttribute("aria-label", years ? "Next years" : "Next month");
    prev.disabled = years ? start === 1900 : !inRange(shift(cursor, -1));
    next.disabled = years ? end === 2100 : !inRange(shift(cursor, 1));
    days.setAttribute("aria-label", years ? start + "–" + end : monthTitle);
    days.replaceChildren();
    days.classList.toggle("dp-years", years);
    if (!years) {
      for (const day of "SMTWTFS") el(days, "span", "dp-weekday", day).ariaHidden = "true";
    }
    const count = years ? end - start + 1 : civil(year, month + 1, 0).getUTCDate();
    for (let i = 0; i < count; i++) {
      const date = years ? shift(cursor, (start + i - year) * 12) : civil(year, month, i + 1);
      const key = iso(date);
      const cell = button(days, "dp-cell", String(years ? start + i : i + 1), () => {
        cursor = date;
        if (years) { years = false; renderGrid(true); return; }
        draft = key;
        if (!modal()) { confirm(); return; }
        for (const day of days.querySelectorAll("button")) {
          day.setAttribute("aria-pressed", String(day === cell));
          day.tabIndex = day === cell ? 0 : -1;
        }
        updateDraft();
      });
      if (!years && i === 0) cell.style.gridColumnStart = String(date.getUTCDay() + 1);
      cell.tabIndex = key === iso(cursor) ? 0 : -1;
      cell.setAttribute("aria-pressed", String(years ? start + i === year : key === draft));
      if (years ? start + i === today.getUTCFullYear() : key === iso(today)) cell.setAttribute("aria-current", "date");
      if (!years) cell.setAttribute("aria-label", format(date, {dateStyle: "full"}));
    }
    if (focus) days.querySelector('[tabindex="0"]').focus({preventScroll: true});
  }
  return {
    update(nextOptions) {
      if (panel && (nextOptions.disabled || nextOptions.variant !== options.variant)) close(false);
      options = nextOptions;
      anchor.disabled = options.disabled;
      anchor.setAttribute("aria-expanded", String(!!panel));
      label.textContent = options.label;
      value.textContent = parse(options.selectedDate) ? options.selectedDate : "YYYY-MM-DD";
      if (options.tokens) {
        for (const [key, token] of Object.entries(options.tokens))
          root.style.setProperty("--dp-" + key, token);
      }
    },
    destroy() { close(false); root.remove(); },
  };
}
