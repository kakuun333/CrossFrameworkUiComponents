import {assetUrl, curves, overrides, paint, resolve, resolveFields} from "./render.js";
import {mountGridView} from "./gridView.js";
import {mountListReorder} from "./listReorder.js";
import {mountCarousel} from "./carousel.js";
import {mountPopupScrollbar, mountScrollbar, mountScrollView} from "./scrollbar.js";
import {mountTimePicker} from "./timePicker.js";
import {bindSheetHandle} from "./bottomSheet.js";
import {mountDatePicker} from "./datePicker.js";
import {mountProgressIndicator} from "./progressIndicator.js";
import {mountLoadingIndicator} from "./loadingIndicator.js";
import {nextSelection} from "./buttonGroup.js";

const byId = id => document.getElementById(id);
const stage = byId("stage");
const viewport = byId("viewport");
const controls = byId("properties");
const log = byId("events");
const snapshot = byId("snapshot");
const theme = byId("theme");
const systemDark = matchMedia("(prefers-color-scheme: dark)");
let bundle;
let model;
let edits = new Map();
let zoom = 100;
let version;
let loadError;

function status(error) {
  byId("error").hidden = !error;
  byId("error").textContent = error ?? "";
  byId("status").textContent = error ? (model ? "Last valid preview" : "Preview unavailable") : snapshot ? "Demo" : "Live";
  byId("status").classList.toggle("live", !error);
}

function values(fields, key) {
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field[key]]));
}

function initial(field) {
  if (field.default !== undefined) return field.default;
  const defaults = {boolean: false, number: 0, length: 0, integer: 0, color: "#000000", array: [], object: {}};
  return field.enum_values?.[0] ?? defaults[field.type] ?? "";
}

function emit(instance, event, payload) {
  const item = document.createElement("li");
  const origin = document.createElement("small");
  origin.textContent = instance.path;
  item.append(origin, event + " " + JSON.stringify(payload));
  log.prepend(item);
  if (log.children.length > 50) log.lastChild.remove();
  byId("clear").disabled = false;
  if (instance.parent) {
    if (instance.parent.timePicker && event === "value_changed") {
      instance.parent.timePicker.select(instance.source.id === "hours" ? 0 : 1, payload.value);
      return;
    }
    if (instance.parent.spec.component.name === "ExposedDropdownMenu") {
      const owner = instance.parent;
      if (event === "value_changed") {
        owner.draft = payload.value;
        owner.activeId = null;
        owner.state.open = true;
        return;
      }
      owner.closeMenu();
      if (event === "item_activated" && payload.item_id === owner.context.properties.selected_id) return;
    }
    if (instance.parent.spec.component.name === "SplitButton" &&
        (event === "dismissed" || event === "item_activated")) {
      instance.parent.closeMenu(true);
    }
    const route = instance.bindings?.[event];
    if (route) {
      const mapped = Object.entries(route.payload)
        .filter(([, source]) => Object.hasOwn(payload, source))
        .map(([dest, source]) => [dest, payload[source]]);
      emit(instance.parent, route.event, Object.fromEntries(mapped));
    }
    return;
  }

  if (instance.spec.component.name === "Lists" && event === "item_reordered") {
    const items = [...instance.context.properties.items];
    const [moved] = items.splice(payload.from_index, 1);
    items.splice(payload.to_index, 0, moved);
    edits.set("items", items);
    updateControls();
    return;
  }
  if (instance.spec.component.name === "TimePicker" && event === "time_changed") {
    edits.set("hour", payload.hour);
    edits.set("minute", payload.minute);
    updateControls();
    return;
  }
  if (instance.spec.component.name === "Snackbar") {
    edits.set("open", false);
    controls.querySelector('[name="open"]').checked = false;
    return;
  }
  if (instance.spec.component.name === "Search" && event === "submitted") {
    edits.set("query", payload.query);
    updateControls();
    return;
  }

  if (["SideSheet", "BottomSheet"].includes(instance.spec.component.name) && instance.trigger && event !== "dismissed") {
    if (event === "back_requested") {
      edits.set("show_back", false);
      edits.set("title", instance.previousTitle ?? instance.spec.properties.title.default);
    } else if (event === "action_activated") {
      edits.set("variant", instance.context.properties.variant === "modal" ? "standard" : "modal");
    }
    updateControls();
    return;
  }
  if (["VerticalMenu", "Dialog", "SideSheet", "BottomSheet"].includes(instance.spec.component.name) && instance.trigger) {
    edits.set("open", false);
    instance.trigger.hidden = false;
    instance.trigger.focus();
    updateControls();
    return;
  }

  if (instance.spec.component.name === "Slider" && event === "range_changed") {
    edits.set("start_value", payload.start_value);
    edits.set("end_value", payload.end_value);
    updateControls();
    return;
  }

  // Act as the consumer for conventional single-field change requests.
  if (!event.endsWith("_changed")) return;
  const key = event.slice(0, -"_changed".length);
  const field = instance.spec.properties[key];
  const entries = Object.entries(payload);
  if (!field || entries.length !== 1) return;
  const [[fieldName, value]] = entries;
  if (instance.spec.events[event].payload[fieldName].type === field.type &&
      (!field.enum_values || field.enum_values.includes(value))) {
    edits.set(key, value);
    // The standalone host accepts a definite selection after a mixed checkbox is activated.
    if (key === "checked" && instance.spec.accessibility.role === "checkbox" &&
        instance.spec.properties.indeterminate?.type === "boolean") {
      edits.set("indeterminate", false);
    }
    updateControls();
  }
}

function dispatch(instance, target, type, event) {
  const key = event.key === " " ? "space" : event.key?.replace(/^Arrow/, "arrow_").toLowerCase();
  const context = {...instance.context, event: {
    key, value: event.target.type === "range" ? event.target.valueAsNumber : event.target.value,
    x: event.offsetX, y: event.offsetY,
    delta_x: event.deltaX, delta_y: event.deltaY,
  }};
  for (const {trigger, when, actions} of instance.spec.behavior.interactions) {
    if (trigger.target !== target || trigger.type !== type) continue;
    if (trigger.key && key !== trigger.key) continue;
    if (when !== undefined && !resolve(when, context)) continue;
    for (const action of actions) {
      if (action.type === "set_state") context.state[action.state] = resolve(action.value, context);
      else emit(instance, action.event, resolveFields(action.payload, context));
    }
  }
}

const triggers = {
  click: "activate", pointerenter: "pointer_enter", pointerleave: "pointer_leave",
  pointerdown: "pointer_down", pointerup: "pointer_up", pointercancel: "cancel",
  focus: "focus_in", blur: "focus_out", keydown: "key_down", keyup: "key_up",
  input: "value_changed", wheel: "scroll",
};

function listen(element, instance, id) {
  const types = new Set(instance.spec.behavior.interactions
    .filter(item => item.trigger.target === id).map(item => item.trigger.type));
  // A touch pointer leaves on lift, while the browser can keep :hover until the next tap.
  const hoverEvents = ["checkbox", "radio"].includes(instance.spec.accessibility.role)
    ? {pointerenter: "mouseenter", pointerleave: "mouseleave"} : {};
  for (const [native, trigger] of Object.entries(triggers)) {
    const keyboard = native === "keydown" && types.has("activate");
    if (!types.has(trigger) && !keyboard) continue;
    element.addEventListener(hoverEvents[native] ?? native, event => {
      if (!element.enabled && !["focus_out", "pointer_leave", "cancel"].includes(trigger)) return;
      event.stopPropagation();
      try {
        dispatch(instance, id, trigger, event);
        if (keyboard && ["Enter", " "].includes(event.key)) {
          event.preventDefault();
          if (!event.repeat) dispatch(instance, id, "activate", event);
        }
        render();
      } catch (error) {
        status(error.message);
      }
    });
  }
}

function cutOutline(editor, label) {
  function update() {
    const width = parseFloat(editor.style.borderWidth);
    if (!width || !label.textContent || label.offsetTop >= editor.offsetTop) {
      editor.style.clipPath = "";
      return;
    }
    const left = label.offsetLeft - editor.offsetLeft;
    const right = left + label.offsetWidth;
    editor.style.clipPath = `polygon(0 0, ${left}px 0, ${left}px ${width}px,
      ${right}px ${width}px, ${right}px 0, 100% 0, 100% 100%, 0 100%)`;
  }
  if (!editor.labelObserver) {
    editor.labelObserver = new ResizeObserver(update);
    editor.labelObserver.observe(label);
    label.addEventListener("transitionend", update);
  }
  update();
}

// Keep the native range responsible for dragging, keyboard input and accessibility.
// The contract paints its geometry. Only the variable number of ticks needs repetition.
function drawScrollField(element, instance) {
  const {properties: p, tokens: t} = instance.context;
  const {minimum, maximum, step} = p;
  const available = minimum >= 0 && maximum <= 9999 && step > 0 && maximum >= minimum;
  const count = available ? Math.floor((maximum - minimum) / step) + 1 : 1;
  const clamp = i => Math.max(0, Math.min(count - 1, i));
  const index = available ? clamp(Math.round((p.value - minimum) / step)) : 0;
  const at = i => minimum + ((i % count + count) % count) * step;
  const format = i => String(at(i)).padStart(Math.min(4, p.min_digits), "0");
  const wrap = p.looping && count > 1;
  element.classList.add("scroll-field");
  // The native editor is the only focusable spinbutton in both modes.
  for (const attr of ["role", "tabindex", "aria-label", "aria-disabled"]) element.removeAttribute(attr);
  element.style.setProperty("--field-focus", t.primary);
  if (!element.firstChild) {
    for (let i = 0; i < 5; i++) {
      const row = document.createElement("span");
      row.setAttribute("aria-hidden", "true");
      element.append(row);
    }
    const editor = document.createElement("input");
    editor.inputMode = "numeric";
    editor.setAttribute("role", "spinbutton");
    editor.readOnly = true;
    element.append(editor);
    element.wheelDelta = 0;
  }
  const input = element.lastElementChild;
  input.disabled = !element.enabled || !available;
  input.setAttribute("aria-label", p.accessible_name);
  input.setAttribute("aria-valuemin", minimum);
  input.setAttribute("aria-valuemax", at(count - 1));
  input.setAttribute("aria-valuenow", at(index));
  if (input.disabled) {
    input.readOnly = true;
    element.wheelDelta = 0;
    if (input.drag && input.hasPointerCapture(input.drag.id)) input.releasePointerCapture(input.drag.id);
    input.drag = null;
    for (const row of element.querySelectorAll("span")) {
      row.getAnimations().forEach(animation => animation.cancel());
    }
  }
  function resetScrollInput() {
    input.readOnly = true;
    input.value = format(index);
    clearScrollSelection();
  }
  function clearScrollSelection() {
    if (input.readOnly && input.selectionStart !== input.selectionEnd) input.setSelectionRange(0, 0);
  }
  input.onselect = clearScrollSelection;
  if (input.readOnly) resetScrollInput();
  function paintRows(delta = 0) {
    const offset = wrap ? delta : (clamp(index + delta / t.pitch) - index) * t.pitch;
    const shift = Math.round(offset / t.pitch);
    for (let slot = -2; slot <= 2; slot++) {
      const i = index + slot + shift;
      const row = element.children[slot + 2];
      row.hidden = !input.readOnly || (!wrap && (i < 0 || i >= count));
      if (row.hidden) continue;
      const distance = (slot + shift) * t.pitch - offset;
      const weight = Math.max(0, 1 - Math.abs(distance / t.pitch));
      row.textContent = format(i);
      row.style.translate = "0 " + distance + "px";
      row.style.fontSize = t.adjacent_size + (t.selected_size - t.adjacent_size) * weight + "px";
      row.style.fontWeight = 400 + 100 * weight;
      row.style.color = weight >= 0.5 || input.disabled ? t.ink : t.inactive;
    }
  }
  function commit(n) {
    if (!input.disabled && n !== p.value && n >= minimum && n <= maximum && (n - minimum) % step === 0) {
      dispatch(instance, "field", "value_changed", {target: {value: n}});
      render();
    } else paintRows();
  }
  function move(delta, distance = Math.sign(delta) * t.pitch) {
    const next = at(wrap ? index + delta : clamp(index + delta));
    commit(next);
    if (next === p.value || instance.context.properties.value !== next || !distance ||
        instance.context.environment.prefers_reduced_motion) return;
    for (const row of element.querySelectorAll("span")) {
      row.getAnimations().forEach(animation => animation.cancel());
      row.animate({transform: ["translateY(" + distance + "px)", "translateY(0)"]},
        {duration: 150, easing: "ease-out"});
    }
  }
  function edit(digit) {
    input.readOnly = false;
    if (digit) input.value = digit;
    else input.select();
    paintRows();
  }
  function finish(save) {
    if (input.readOnly) return;
    const draft = input.value;
    resetScrollInput();
    if (save && /^\d{1,4}$/.test(draft)) commit(Number(draft));
    else paintRows();
  }
  input.onblur = () => finish(true);
  input.onkeydown = event => {
    if (input.disabled) return;
    if (!input.readOnly) {
      if (!["Enter", "Escape"].includes(event.key)) return;
      finish(event.key === "Enter");
    } else if (event.key === "ArrowUp") move(1);
    else if (event.key === "ArrowDown") move(-1);
    else if (event.key === "Home") move(-index);
    else if (event.key === "End") move(count - 1 - index);
    else if (event.key === "Enter" || event.key === " ") edit();
    else if (/^\d$/.test(event.key) && !event.ctrlKey && !event.metaKey) edit(event.key);
    else return;
    event.preventDefault();
  };
  input.onwheel = event => {
    if (!input.readOnly || input.disabled || event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    element.wheelDelta += event.deltaMode ? Math.sign(event.deltaY) : Math.max(-1, Math.min(1, event.deltaY / 32));
    if (Math.abs(element.wheelDelta) >= 1) {
      move(Math.sign(element.wheelDelta));
      element.wheelDelta = 0;
    }
  };
  const localY = event => (event.clientY - input.getBoundingClientRect().top) * 100 / zoom;
  input.onpointerdown = event => {
    if (!input.readOnly || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    if (input.disabled) return;
    input.focus();
    input.setPointerCapture(event.pointerId);
    input.drag = {id: event.pointerId, startY: localY(event)};
  };
  input.onpointermove = event => {
    if (input.disabled || !input.readOnly || input.drag?.id !== event.pointerId) return;
    paintRows(input.drag.startY - localY(event));
  };
  input.onlostpointercapture = event => {
    if (input.drag?.id !== event.pointerId) return;
    input.drag = null;
    paintRows();
  };
  input.onpointerup = event => {
    if (input.disabled || !input.readOnly || input.drag?.id !== event.pointerId) return;
    const y = localY(event);
    const delta = input.drag.startY - y;
    input.drag = null;
    if (Math.abs(delta) >= 5) {
      const steps = Math.round(delta / t.pitch);
      const distance = wrap ? delta : (clamp(index + delta / t.pitch) - index) * t.pitch;
      move(steps, (wrap ? steps : clamp(index + steps) - index) * t.pitch - distance);
    }
    else if (Math.abs(y - input.offsetHeight / 2) < t.pitch / 2) edit();
    else move(y < input.offsetHeight / 2 ? -1 : 1);
  };
  paintRows();
}

function popupScrollbar(list, open) {
  if (open) {
    list.parentElement.style.setProperty("--motion-fast-effects", "160ms " + curves.expressive_fast_effects);
    list.popupScrollbar ??= mountPopupScrollbar(list);
  } else {
    list.popupScrollbar?.destroy();
    list.popupScrollbar = null;
  }
}

function drawSearch(element, instance) {
  const {properties: p, tokens, state} = instance.context;
  const [scrim, field, trailing, popup] = element.children;
  const results = popup.firstElementChild;
  const [, editor, clear] = field.children;
  const query = p.query.toLowerCase();
  const matches = p.suggestions.filter(label => typeof label === "string" && label &&
    label.toLowerCase().includes(query));
  if (!state.expanded || p.query !== instance.previous?.properties.query) {
    instance.searchIndex = -1;
  }
  if (state.expanded && (!instance.previous?.state.expanded ||
      p.query !== instance.previous.properties.query)) results.scrollTop = 0;
  element.classList.add("search-widget");
  element.setAttribute("role", "search");
  element.style.setProperty("--search-focus", tokens.primary);
  element.style.setProperty("--search-muted", tokens.muted);
  element.style.setProperty("--search-selected", tokens.selected);
  element.style.setProperty("--search-height", tokens.row_height + "px");
  element.style.color = tokens.ink;
  const effects = instance.spec.animations.find(a => a.target === "field");
  element.style.setProperty("--search-effects", effects
    ? effects.duration_ms + "ms " + (curves[effects.easing] ?? effects.easing.replaceAll("_", "-")) : "0ms");
  popup.inert = scrim.inert = !state.expanded;
  popup.setAttribute("aria-hidden", !state.expanded);
  clear.inert = !p.query;
  clear.setAttribute("aria-hidden", !p.query);
  Object.assign(scrim.style, {position: "fixed", inset: "0", width: "auto", height: "auto"});
  for (const button of [clear, trailing]) {
    if (!button.firstElementChild) addRipple(button);
    button.style.setProperty("--glyph", button.style.maskImage);
    button.style.setProperty("--ink", button.style.backgroundColor);
    button.style.mask = "";
    button.style.backgroundColor = "";
    const transition = "background-color var(--search-effects), outline-color var(--search-effects)";
    button.style.transition = [button.style.transition, transition].filter(Boolean).join(", ");
  }
  results.id = instance.path + "-results";
  results.setAttribute("role", "listbox");
  editor.autocomplete = "off";
  editor.setAttribute("role", "combobox");
  editor.setAttribute("aria-autocomplete", "list");
  editor.setAttribute("aria-controls", results.id);
  editor.setAttribute("aria-expanded", state.expanded);
  editor.removeAttribute("aria-activedescendant");

  function dismiss(event) {
    dispatch(instance, "search", "cancel", event);
    render();
  }
  function submit(value) {
    results.value = value;
    results.dispatchEvent(new Event("input"));
  }
  element.onfocusout = event => {
    if (!element.contains(event.relatedTarget) && state.expanded) dismiss(event);
  };
  field.onclick = event => {
    if (!clear.contains(event.target)) {
      editor.focus();
      if (!state.expanded) {
        dispatch(instance, "editor", "focus_in", event);
        render();
      }
    }
  };
  clear.onclick = () => editor.focus();
  editor.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dismiss(event);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) submit(matches[instance.searchIndex] ?? p.query);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      dispatch(instance, "editor", "focus_in", event);
      const step = event.key === "ArrowDown" ? 1 : -1;
      const index = instance.searchIndex;
      if (matches.length) instance.searchIndex = index < 0 ? (step > 0 ? 0 : matches.length - 1)
        : (index + step + matches.length) % matches.length;
      render();
      results.children[instance.searchIndex]?.scrollIntoView({block: "nearest"});
    }
  };
  results.onmousedown = event => event.preventDefault();
  popupScrollbar(results, state.expanded);
  if (!state.expanded) return;
  const icon = assetUrl(instance, null, "@/icons/search.svg");
  results.style.setProperty("--search-icon", "url(" + JSON.stringify(icon) + ")");
  if (!matches.length) {
    const empty = document.createElement("div");
    empty.setAttribute("role", "status");
    empty.textContent = p.empty_text;
    results.replaceChildren(empty);
    return;
  }
  if (results.firstElementChild?.role === "status") results.replaceChildren();
  matches.forEach((label, i) => {
    let row = results.children[i];
    if (!row) {
      row = document.createElement("div");
      row.id = results.id + "-" + i;
      row.setAttribute("role", "option");
      addRipple(row);
      row.append(document.createElement("span"));
      results.append(row);
    }
    row.setAttribute("aria-selected", instance.searchIndex === i);
    if (instance.searchIndex === i) editor.setAttribute("aria-activedescendant", row.id);
    row.lastElementChild.textContent = label;
    row.onclick = () => submit(label);
  });
  while (results.children.length > matches.length) results.lastElementChild.remove();
}

function drawSlider(element, instance) {
  const {properties, tokens} = instance.context;
  const {minimum, maximum, value, steps, variant, start_value, end_value} = properties;
  const dual = variant === "range";
  const standard = variant === "standard";
  const width = Math.max(48, properties.width);
  const travel = width - 2 * tokens.inset;
  const span = maximum - minimum;
  const clamp = v => Math.max(minimum, Math.min(maximum, v));
  const low = clamp(start_value);
  const current = dual ? Math.max(low, clamp(end_value)) : clamp(value);
  const position = v => tokens.inset + (span > 0 ? (v - minimum) / span * travel : 0);
  const thumb = position(current);
  const origin = dual ? position(low) : standard ? 0 : width / 2;
  const split = (origin + thumb) / 2;
  const indicator = element.querySelector('[data-node="value_indicator"]');
  if (indicator) {
    // The contract keeps the last handle selected while the indicator shrinks.
    indicator.textContent = String(Math.round(Number(indicator.textContent) * 100) / 100);
    indicator.style.pointerEvents = "none";
  }

  // Native inputs provide the semantics instead of the decorative YAML nodes.
  const start = element.querySelector('[data-node="start_handle"]');
  const label = element.getAttribute("aria-label");
  for (const node of [element, start]) {
    for (const key of ["role", "tabindex", "aria-label", "aria-disabled"]) node.removeAttribute(key);
  }
  if (!instance.inputs) {
    instance.inputs = ["start_handle", instance.spec.structure.id].map(id => {
      const input = document.createElement("input");
      input.type = "range";
      input.setAttribute("role", "slider");
      listen(input, instance, id);
      element.append(input);
      return input;
    });
    instance.ticks = document.createElement("div");
    instance.ticks.style.cssText = "position:absolute;inset:0;pointer-events:none";
    element.append(instance.ticks);
  }
  instance.inputs.forEach((input, index) => {
    const first = index === 0;
    input.hidden = first && !dual;
    input.enabled = element.enabled && !input.hidden;
    input.disabled = !input.enabled;
    input.setAttribute("aria-label", dual ? label + (first ? " start" : " end") : label);
    input.setAttribute("aria-valuemin", dual && !first ? low : minimum);
    input.setAttribute("aria-valuemax", first ? current : Math.max(minimum, maximum));
    input.min = minimum;
    input.max = Math.max(minimum, maximum);
    input.step = steps > 0 && span > 0 ? span / (steps + 1) : "any";
    const accepted = first ? low : current;
    if (input.valueAsNumber !== accepted) input.value = accepted;
    input.style.clipPath = !dual ? "" : first
      ? `inset(0 ${width - split}px 0 0)` : `inset(0 0 0 ${split}px)`;
  });

  const ticks = [];
  if (steps > 0 && travel / (steps + 1) >= 8) {
    // Both outer stops are in the contract except the standard slider's start.
    for (let i = standard ? 0 : 1; i <= steps; i++) {
      const x = tokens.inset + i / (steps + 1) * travel;
      if (Math.abs(x - thumb) < 8 || (!standard && Math.abs(x - origin) < 8)) continue;
      const filled = x > Math.min(origin, thumb) && x < Math.max(origin, thumb);
      const color = !element.enabled ? tokens.ink : filled ? tokens.active_tick : tokens.inactive_tick;
      ticks.push(`radial-gradient(circle at ${x}px 50%, ${color} ${tokens.tick / 2 - 0.5}px, transparent ${tokens.tick / 2 + 0.5}px)`);
    }
  }
  instance.ticks.style.backgroundImage = ticks.join(", ");
  instance.ticks.style.opacity = element.enabled ? 1 : 0.38;
}

// The list adapter turns a native button activation into a normalized ID change.
// Keep the buttons mounted so accepting a request preserves keyboard focus.
function addRailFeedback(button) {
  const pill = document.createElement("span");
  pill.className = "rail-pill";
  pill.setAttribute("aria-hidden", "true");
  button.append(pill);
  addRipple(button, pill);
}

function addRipple(button, pill = button) {
  const wave = document.createElement("i");
  wave.setAttribute("aria-hidden", "true");
  pill.append(wave);
  function start(event) {
    if (button.disabled || button.enabled === false || button.ariaDisabled === "true" ||
        button.closest("[inert]") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = pill.getBoundingClientRect();
    // Percentages keep the origin under the pointer at any preview zoom.
    wave.style.left = event ? Math.max(0, Math.min(100, (event.clientX - box.left) * 100 / box.width)) + "%" : "50%";
    wave.style.top = event ? Math.max(0, Math.min(100, (event.clientY - box.top) * 100 / box.height)) + "%" : "50%";
    wave.getAnimations().forEach(animation => animation.cancel());
    wave.animate({scale: [0, 1], opacity: [0.14, 0.14, 0]}, {duration: 320, easing: "ease-out"});
  }
  button.addEventListener("pointerdown", event => { if (event.button === 0) start(event); });
  // Start before a keyboard activation can make the outgoing surface inert.
  button.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (event.repeat) event.preventDefault();
    else start();
  }, {capture: true});
}

function drawFabMenu(element, instance) {
  const {properties: p, tokens: t, environment: env} = instance.context;
  const {items, expanded} = p;
  const [list, trigger] = element.children;
  const valid = items.length >= 2 && items.length <= 6 &&
    items.every(item => item && [item.id, item.label, item.icon].every(v => typeof v === "string" && v.trim())) &&
    new Set(items.map(item => item.id)).size === items.length;
  element.hidden = !valid;
  if (!valid) {
    element.style.display = "none";
    throw Error("FabMenu requires 2–6 actions with unique IDs, labels and icons.");
  }

  // Hold the resting anchor still while the FAB shrinks towards its top end.
  const side = {default: 56, medium: 80, large: 96}[p.size];
  element.classList.add("fab-menu");
  element.style.width = Math.min(320, Math.max(144, env.viewport_width - 40)) + "px";
  element.style.height = Math.min(side + 8 + 6 * (t.item_height + t.item_gap),
    Math.max(side + 68, env.viewport_height - 64)) + "px";
  trigger.style.position = list.style.position = "absolute";
  trigger.style.top = "calc(100% - " + side + "px)";
  trigger.style.insetInlineEnd = list.style.insetInlineEnd = "0";
  trigger.style.color = trigger.firstElementChild.style.backgroundColor;
  trigger.setAttribute("aria-expanded", expanded);
  trigger.setAttribute("aria-haspopup", "menu");
  list.inert = !expanded;
  list.style.bottom = side + 8 + "px";
  list.style.maxHeight = "calc(100% - " + (side + 8) + "px)";
  list.style.setProperty("--pill", list.style.backgroundColor);
  list.style.backgroundColor = "transparent";
  list.style.borderRadius = "0";
  list.style.opacity = "1";
  list.style.transition = "none";
  const [spatial, , , effects] = instance.spec.animations;
  const timing = motion => motion.duration_ms + "ms " + curves[motion.easing];
  list.style.setProperty("--spatial", timing(spatial));
  list.style.setProperty("--effects", timing(effects));
  list.style.setProperty("--item-height", t.item_height + "px");
  list.style.setProperty("--padding", t.item_padding + "px");
  list.style.setProperty("--icon-size", t.icon_size + "px");
  list.style.setProperty("--icon-gap", t.icon_gap + "px");
  if (!trigger.querySelector("i")) {
    addRipple(trigger);
    element.addEventListener("keydown", event => {
      const {expanded, items} = instance.context.properties;
      if (expanded && ["Escape", "Tab"].includes(event.key)) {
        event.stopPropagation();
        trigger.focus();
        trigger.click();
        return;
      }
      if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
      event.stopPropagation();
      event.preventDefault();
      const index = Array.from(list.querySelectorAll("button")).indexOf(event.target);
      const n = items.length;
      const next = event.key === "Home" ? 0 : event.key === "End" ? n - 1 :
        event.key === "ArrowDown" ? (index + 1) % n : index <= 0 ? n - 1 : index - 1;
      if (!expanded) trigger.click();
      list.children[next].firstElementChild.focus();
    }, true);
    trigger.addEventListener("keydown", event => {
      if ((event.key === "Enter" || event.key === " ") && instance.context.properties.expanded) {
        list.lastElementChild.firstElementChild.focus();
      }
    });
  }
  if (expanded && !instance.outside) {
    instance.outside = event => {
      if (!list.contains(event.target) && !trigger.contains(event.target)) trigger.click();
    };
    viewport.addEventListener("pointerdown", instance.outside);
  } else if (!expanded && instance.outside) {
    viewport.removeEventListener("pointerdown", instance.outside);
    instance.outside = null;
  }

  items.forEach(({id, label, icon}, index) => {
    let row = list.children[index];
    if (!row) {
      row = document.createElement("div");
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("role", "menuitem");
      addRipple(button);
      button.append(document.createElement("span"), document.createElement("b"));
      button.onclick = () => {
        if (!list.enabled) return;
        trigger.focus();
        button.dispatchEvent(new Event("input", {bubbles: true}));
      };
      row.append(button);
      list.append(row);
    }
    const button = row.firstElementChild;
    button.value = id;
    button.lastElementChild.textContent = label;
    const url = assetUrl(instance, {ref: "properties.items"}, icon);
    button.querySelector("span").style.mask = `url(${JSON.stringify(url)}) center / contain no-repeat`;
    // Find each half-integer crossing of the critically damped visible count.
    const target = ((expanded ? items.length - 1 - index : index) + 0.5) / items.length;
    const rate = Math.sqrt(t.stagger_stiffness) / 1000;
    let delay = 0;
    while (delay < 320 && 1 - (1 + rate * delay) * Math.exp(-rate * delay) < target) delay++;
    button.style.setProperty("--delay", delay + "ms");
  });
  while (list.children.length > items.length) list.lastElementChild.remove();
  if (expanded && !instance.previous?.properties.expanded) list.scrollTop = list.scrollHeight;
}

function drawIconButton(button, instance) {
  const surface = button.firstElementChild;
  const {label, disabled, shown} = instance.context.properties;
  if (shown !== undefined) {
    button.inert = !shown;
    if (!shown) {
      Object.assign(instance.state, {hovered: false, focused: false, pressed: false});
    }
  }
  if (!button.hint) {
    button.classList.add("icon-button");
    addRipple(button, surface);
    const hint = document.createElement("div");
    hint.className = "icon-hint";
    button.append(hint);
    button.hint = hint;
    button.addEventListener("keydown", event => {
      if (event.key === "Escape") hint.hidden = true;
    });
    for (const type of ["pointerenter", "focus"]) {
      button.addEventListener(type, () => { hint.hidden = !button.enabled; });
    }
  }
  surface.style.color = surface.querySelector('[data-node="glyph"]').style.backgroundColor;
  if (disabled || shown === false) button.hint.hidden = true;
  drawComponent(button.hint, "Tooltip", {text: label}, instance, {id: "hint"});
}

// Supply an anchor only in the standalone demo. A parent owns nested menu visibility.
function drawMenuTrigger(menu, instance) {
  const {open, accessible_name, items} = instance.context.properties;
  const host = menu.parentElement;
  if (!instance.trigger) {
    host.classList.add("menu-demo");
    // Keep pointer focus unpainted when opening the menu moves focus to its first row.
    host.addEventListener("pointerdown", event => {
      if (event.button === 0) host.setAttribute("data-pointer-focus", "");
    });
    host.addEventListener("keydown", () => host.removeAttribute("data-pointer-focus"), true);
    host.addEventListener("focusout", event => {
      if (!host.contains(event.relatedTarget)) host.removeAttribute("data-pointer-focus");
    });
    const trigger = instance.trigger = document.createElement("button");
    trigger.className = "menu-trigger";
    trigger.type = "button";
    trigger.setAttribute("aria-haspopup", "menu");
    const icon = document.createElement("span");
    const url = assetUrl(instance, null, "@/icons/options-vertical.svg");
    icon.style.mask = `url(${JSON.stringify(url)}) center / contain no-repeat`;
    trigger.append(icon);
    addRipple(trigger);
    host.append(trigger);
    function show(next, last = false) {
      edits.set("open", next);
      updateControls();
      render();
      if (next) (last ? menu.lastElementChild : menu.firstElementChild)?.focus();
    }
    trigger.onclick = () => show(!instance.context.properties.open);
    trigger.onkeydown = event => {
      if (["ArrowDown", "ArrowUp"].includes(event.key)) {
        event.preventDefault();
        show(true, event.key === "ArrowUp");
      }
    };
    menu.onfocusout = event => {
      if (event.relatedTarget && !host.contains(event.relatedTarget) && !controls.contains(event.relatedTarget)) {
        show(false);
      }
    };
  }
  const trigger = instance.trigger;
  trigger.disabled = !items.length;
  trigger.style.setProperty("--menu-primary", instance.context.tokens.primary);
  trigger.style.setProperty("--menu-focus_opacity", instance.context.tokens.focus_opacity);
  trigger.setAttribute("aria-label", accessible_name);
  trigger.setAttribute("aria-expanded", open);
  // Use layout coordinates so neither zoom nor a running transition shifts the origin.
  const midpoint = (start, extent, limit) => {
    const clamp = x => Math.max(0, Math.min(limit, x));
    return (clamp(start) + clamp(start + extent)) / 2;
  };
  const x = midpoint(trigger.offsetLeft - menu.offsetLeft, trigger.offsetWidth, menu.offsetWidth);
  const y = midpoint(trigger.offsetTop - menu.offsetTop, trigger.offsetHeight, menu.offsetHeight);
  menu.style.setProperty("--anchor-origin", x + "px " + y + "px");
}

viewport.addEventListener("pointerdown", event => {
  const host = stage.firstElementChild;
  if (host?.instance?.trigger && !host.contains(event.target)) {
    edits.set("open", false);
    updateControls();
    render();
  }
});

function drawSheetContent(element, instance) {
  const {properties, tokens} = instance.context;
  const panel = element.querySelector(':scope > [data-node="surface"]');
  const body = panel.querySelector(':scope > [data-node="body"]');
  if (!body.childElementCount) {
    const topic = document.createElement("button");
    topic.type = "button";
    topic.className = "sheet-topic";
    topic.textContent = "Sleep timer";
    topic.onclick = () => {
      instance.previousTitle = instance.context.properties.title;
      edits.set("title", topic.textContent);
      edits.set("show_back", true);
      updateControls();
      render();
    };
    body.replaceChildren(document.createElement("span"), topic);
  }
  body.firstChild.textContent = properties.show_back
    ? "Choose Audio, then scroll the minutes and seconds or select a number to type it directly."
    : "Choose a topic to view it in this sheet.";
  body.lastChild.hidden = properties.show_back;
  body.lastChild.style.color = tokens.primary;
  body.lastChild.style.borderColor = tokens.divider;
  if (instance.spec.component.name === "BottomSheet") {
    const handle = panel.querySelector('[data-node="handle"]');
    element.classList.add("bottom-sheet");
    element.inert = !properties.open;
    panel.style.maxHeight = "calc(100% - 48px)";
    if (properties.open) panel.style.transform = "translateY(var(--sheet-offset, 0px))";
    if (!properties.open || properties.variant !== instance.previous?.properties.variant ||
        properties.show_back !== instance.previous?.properties.show_back) {
      instance.drag?.destroy();
      instance.drag = null;
    }
    if (properties.open) {
      instance.drag ??= bindSheetHandle(panel, handle, properties.variant === "modal", () => {
        dispatch(instance, "handle", "value_changed", {target: {value: "hidden"}});
        render();
      });
      instance.drag.refresh();
    }
  } else if (properties.open && !instance.previous?.properties.open && !instance.context.environment.prefers_reduced_motion) {
    const animation = instance.spec.animations.find(item => item.target === "surface");
    if (animation) panel.animate([{transform: "translateX(100%)"}, {transform: "none"}],
      {duration: animation.duration_ms, easing: animation.easing.replaceAll("_", "-")});
  }
  if (properties.open && instance.previous?.properties.show_back !== properties.show_back) {
    body.scrollTop = 0;
    queueMicrotask(() => element.querySelector(properties.show_back
      ? '[data-node="back"] [role="button"]' : '[data-node="close"] [role="button"]')?.focus());
  }
}

function drawSnackbar(element, instance) {
  const props = instance.context.properties;
  const previous = instance.previous?.properties;
  if (!previous) {
    element.classList.add("snackbar");
    for (const button of element.querySelectorAll('[role="button"]')) addRipple(button);
    if (!instance.parent) {
      const show = document.createElement("button");
      show.type = "button";
      show.textContent = "Show snackbar";
      show.className = "dialog-trigger";
      show.onclick = () => {
        edits.set("open", true);
        controls.querySelector('[name="open"]').checked = true;
        render();
      };
      element.after(show);
      instance.show = show;
    }
    const schedule = () => {
      clearTimeout(instance.timer);
      const {open, duration_ms, action_label} = instance.context.properties;
      if (!open || duration_ms <= 0 || (action_label && element.matches(":hover, :focus-within"))) return;
      instance.timer = setTimeout(() => {
        if (!element.isConnected) return;
        emit(instance, "dismissed", {});
        render();
      }, duration_ms);
    };
    instance.schedule = schedule;
    for (const event of ["mouseenter", "mouseleave", "focusin", "focusout"]) {
      element.addEventListener(event, () => {
        if (instance.context.properties.action_label) schedule();
      });
    }
  }
  const effects = instance.spec.animations.find(a => a.properties.includes("style.opacity"));
  if (effects) element.style.setProperty("--snackbar-effects", effects.duration_ms + "ms " + curves[effects.easing]);
  element.inert = !props.open;
  element.classList.toggle("open", !!instance.shown);
  if (instance.show) instance.show.hidden = !!instance.shown;
  if (!instance.shown) element.style.display = "none";
  if (props.open) {
    instance.exit = null;
  } else if (instance.shown && !instance.exit) {
    // Keep the outgoing surface in place until both transitions settle.
    const exit = instance.exit = Promise.allSettled(element.getAnimations().map(a => a.finished));
    exit.then(() => {
      if (instance.exit !== exit || !element.isConnected) return;
      instance.shown = null;
      instance.exit = null;
      render();
    });
  }
  if (["open", "duration_ms", "message", "action_label"].some(key => props[key] !== previous?.[key])) {
    instance.schedule();
  }
}

function drawDialog(element, instance) {
  if (instance.parent) return;
  const {properties, tokens} = instance.context;
  const bottom = instance.spec.component.name === "BottomSheet";
  const sheet = bottom || instance.spec.component.name === "SideSheet";
  const controls = () => [...element.querySelectorAll('[role="button"][tabindex="0"], .sheet-topic')]
    .filter(control => control.getClientRects().length);
  if (!instance.trigger) {
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "dialog-trigger";
    trigger.textContent = bottom ? "Open bottom sheet" : sheet ? "Open side sheet" : "Open dialog";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.onclick = () => {
      edits.set("open", true);
      updateControls();
      render();
      controls()[0]?.focus();
    };
    element.after(trigger);
    instance.trigger = trigger;
    element.addEventListener("click", () => {
      // Blank space and disabled actions can leave the document body focused.
      if (!element.contains(document.activeElement)) controls()[0]?.focus({preventScroll: true});
    });
    element.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        dispatch(instance, instance.spec.structure.id, "key_down", event);
        render();
      } else if (event.key === "Tab" && element.getAttribute("aria-modal") === "true") {
        const buttons = controls();
        event.preventDefault();
        const index = buttons.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
        buttons[(index + buttons.length) % buttons.length]?.focus();
      }
    }, true);
  }
  instance.trigger.hidden = properties.open;
  instance.trigger.style.backgroundColor = tokens.primary;
  instance.trigger.style.color = tokens.on_primary;
  element.setAttribute("aria-modal", String(!sheet || properties.variant === "modal"));
  if (sheet) drawSheetContent(element, instance);
  else element.querySelector('[data-node="form"]').style.display = "none";
  element.querySelector(':scope > [data-node="surface"] > [data-node="body"]').style.overflow = "auto";
}

// Touch activation can leave focus on the trigger, so focusout alone misses outside taps.
document.addEventListener("pointerdown", event => {
  let changed = false;
  for (const group of stage.querySelectorAll(".split-button, .exposed-dropdown-menu")) {
    const owner = group.parentElement.instance;
    if (owner.state.open && !group.contains(event.target)) {
      owner.closeMenu(false);
      changed = true;
    }
  }
  if (changed) render();
}, true);

function drawSplitButton(element, instance) {
  const {properties: p, state, tokens} = instance.context;
  const [primary, trigger, popup] = element.children;
  const menu = popup.firstElementChild;
  element.classList.add("split-button");
  element.dataset.color = p.color;
  element.style.setProperty("--split-ink", tokens.on_surface);
  element.style.setProperty("--split-focus", tokens.primary);
  trigger.enabled = !p.disabled && p.items.length > 0;
  if (!trigger.enabled) trigger.removeAttribute("tabindex");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", state.open);
  menu.id = instance.path + "-options";
  trigger.setAttribute("aria-controls", menu.id);
  popup.inert = !state.open;
  popup.setAttribute("aria-hidden", !state.open);
  for (const button of [primary, trigger]) {
    button.setAttribute("aria-disabled", !button.enabled);
    if (!button.querySelector("i")) addRipple(button);
    if (!button.enabled) button.style.cursor = "default";
    button.style.color = button === trigger ? button.firstElementChild.style.backgroundColor
      : button.firstElementChild.style.color;
  }
  instance.closeMenu = restore => {
    if (!state.open) return;
    state.open = false;
    if (restore && trigger.enabled) trigger.focus();
  };
  trigger.onkeydown = event => {
    if (!trigger.enabled || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    instance.last = event.key === "ArrowUp";
    state.open = true;
    render();
  };
  // Paint resets inline positions. Keep the same anchor through the exit transition.
  const viewportBox = viewport.getBoundingClientRect();
  const box = trigger.getBoundingClientRect();
  const factor = zoom / 100;
  const above = (box.top - viewportBox.top) / factor - 12;
  const below = (viewportBox.bottom - box.bottom) / factor - 12;
  const up = below < Math.min(304, menu.scrollHeight) && above > below;
  menu.style.maxHeight = Math.max(16, Math.min(304, up ? above : below)) + "px";
  menu.style.maxWidth = Math.max(24, viewportBox.width / factor - 16) + "px";
  if (up) Object.assign(popup.style, {top: "auto", bottom: "calc(100% + 4px)"});
  const shift = Math.max(0, menu.offsetWidth + 8 - (box.right - viewportBox.left) / factor);
  popup.style.right = -shift + "px";
  menu.style.setProperty("--anchor-origin",
    Math.max(0, menu.offsetWidth - shift - trigger.offsetWidth / 2) + "px " + (up ? "100%" : "0%"));
  if (!state.open) return;
  if (!instance.previous?.state.open) {
    (instance.last ? menu.lastElementChild : menu.firstElementChild)?.focus({preventScroll: true});
    instance.last = false;
  }
  menu.onfocusout = event => {
    if (event.relatedTarget === trigger || menu.contains(event.relatedTarget) || !state.open) return;
    instance.closeMenu(false);
    render();
  };
}

function drawExposedDropdown(element, instance) {
  const {properties: p, state, tokens} = instance.context;
  const [anchor, toggle, popup] = element.children;
  const input = anchor.querySelector("input");
  const menu = popup.firstElementChild;
  const editable = p.mode === "editable";
  element.classList.add("exposed-dropdown-menu");
  instance.closeMenu = () => {
    state.open = false;
    instance.draft = instance.activeId = null;
  };
  menu.id = instance.path + "-options";
  menu.setAttribute("role", "listbox");
  menu.style.width = "100%";
  menu.style.background = tokens.surface;
  menu.style.padding = "4px";
  menu.style.borderRadius = "16px";
  menu.style.transformOrigin = "50% 0";
  menu.onmousedown = event => event.preventDefault();
  popup.inert = !state.open;
  popup.setAttribute("aria-hidden", !state.open);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-expanded", state.open);
  input.setAttribute("aria-controls", menu.id);
  input.setAttribute("aria-autocomplete", editable ? "list" : "none");
  input.autocomplete = "off";
  input.style.paddingRight = "48px";
  if (!editable && !p.disabled) input.style.cursor = "pointer";
  const rows = [...menu.querySelectorAll("button")];
  const enabled = rows.filter(row => row.getAttribute("aria-disabled") !== "true");
  const active = enabled.find(row => row.value === (instance.activeId ?? (instance.draft ? null : p.selected_id))) ?? enabled[0];
  rows.forEach((row, index) => {
    const selected = row.value === p.selected_id;
    row.id = menu.id + "-" + index;
    row.tabIndex = -1;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", selected);
    row.style.borderRadius = "12px";
    row.style.background = selected ? tokens.selected :
      row === active ? "color-mix(in srgb, " + tokens.primary + " 10%, transparent)" : "";
    row.style.color = selected ? tokens.on_selected : "";
    const icon = row.querySelector("span");
    icon.style.color = selected ? tokens.on_selected : "";
    if (selected) {
      icon.hidden = false;
      icon.style.mask = `url(${JSON.stringify(assetUrl(instance, null, "@/icons/check.svg"))}) center / contain no-repeat`;
    }
  });
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.setAttribute("role", "status");
    empty.style.padding = "12px";
    empty.textContent = p.empty_text;
    menu.append(empty);
  }
  if (state.open && active) {
    input.setAttribute("aria-activedescendant", active.id);
    if (active.offsetTop < menu.scrollTop) menu.scrollTop = active.offsetTop;
    if (active.offsetTop + active.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = active.offsetTop + active.offsetHeight - menu.clientHeight;
  } else input.removeAttribute("aria-activedescendant");
  function focusField() {
    input.focus();
    if (editable && state.open) input.select();
  }
  toggle.style.cursor = p.disabled ? "default" : "pointer";
  toggle.onmousedown = event => event.preventDefault();
  toggle.onclick = focusField;
  input.onclick = () => {
    if (!state.open || !editable) toggle.click();
  };
  input.onblur = () => { if (state.open) { instance.closeMenu(); render(); } };
  input.onkeydown = event => {
    if (event.isComposing) return;
    const key = event.key;
    if (key === "Tab" || key === "Escape") {
      if (!state.open) return;
      instance.closeMenu();
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      if (!state.open) toggle.click();
      else if (active) {
        const next = enabled.indexOf(active) + (key === "ArrowDown" ? 1 : -1);
        instance.activeId = enabled[(next + enabled.length) % enabled.length].value;
      }
    } else if (key === "Enter" || (!editable && key === " ")) {
      if (!event.repeat) {
        if (!state.open) toggle.click();
        else active?.click();
      }
    } else return;
    if (key !== "Tab") event.preventDefault();
    event.stopPropagation();
    render();
  };
}

function drawVerticalMenu(element, instance) {
  const {properties: {items}, tokens} = instance.context;
  element.querySelector(':scope > [role="status"]')?.remove();
  const ids = new Set();
  for (const item of items) {
    if (!item || ![item.id, item.label].every(s => typeof s === "string" && s.trim()) ||
        ids.has(item.id) || (item.icon !== undefined && typeof item.icon !== "string") ||
        [item.disabled, item.divider_before].some(value => value !== undefined && typeof value !== "boolean")) {
      throw Error("Menu items need a unique string id, label, optional icon and boolean disabled and divider_before flags.");
    }
    ids.add(item.id);
  }
  element.classList.add("vertical-menu");
  const fade = instance.spec.animations.find(animation => animation.properties.includes("style.opacity"));
  element.parentElement.style.setProperty("--menu-effects", fade
    ? fade.duration_ms + "ms " + (curves[fade.easing] ?? fade.easing.replaceAll("_", "-")) : "0ms linear");
  element.inert = !element.enabled;
  element.style.overflow = "auto";
  for (const [key, value] of Object.entries(tokens)) {
    const unit = instance.spec.tokens[key].type === "length" ? "px" : "";
    element.style.setProperty("--menu-" + key, value + unit);
  }
  items.forEach(({id, label, icon, disabled, divider_before}, index) => {
    let row = element.children[index];
    if (!row) {
      row = document.createElement("button");
      row.type = "button";
      row.setAttribute("role", "menuitem");
      addRipple(row);
      row.append(document.createElement("span"), document.createElement("span"));
      row.onclick = () => {
        if (row.getAttribute("aria-disabled") !== "true") row.dispatchEvent(new Event("input", {bubbles: true}));
      };
      element.append(row);
    }
    row.value = id;
    row.tabIndex = index === 0 ? 0 : -1;
    row.setAttribute("aria-disabled", !!disabled);
    row.dataset.divider = index > 0 && !!divider_before;
    const glyph = row.querySelector("span");
    glyph.hidden = !icon;
    if (icon) {
      const url = assetUrl(instance, {ref: "properties.items"}, icon);
      glyph.style.mask = `url(${JSON.stringify(url)}) center / contain no-repeat`;
    }
    row.lastElementChild.textContent = label;
  });
  while (element.children.length > items.length) element.lastElementChild.remove();
  if (!instance.parent) drawMenuTrigger(element, instance);
  popupScrollbar(element, instance.context.properties.open && element.enabled);
  element.onkeydown = event => {
    if (event.key === "Tab" && instance.parent?.spec.component.name === "SplitButton") {
      instance.parent.closeMenu(true);
      render();
      return;
    }
    if (event.key === "Tab" && instance.trigger) {
      edits.set("open", false);
      instance.trigger.focus();
      updateControls();
      render();
      return;
    }
    const current = Array.prototype.indexOf.call(element.children, event.target);
    const last = items.length - 1;
    let next;
    switch (event.key) {
      case "ArrowDown": next = current === last ? 0 : current + 1; break;
      case "ArrowUp": next = current <= 0 ? last : current - 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }
    event.preventDefault();
    element.children[next]?.focus();
  };
}

function drawLists(list, instance) {
  const {properties: p, tokens: t} = instance.context;
  const ids = new Set();
  for (const item of p.items) {
    if (typeof item?.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.headline !== "string" || !item.headline || !!item.action_icon !== !!item.action_label) {
      throw Error("Each row needs a unique string id, a headline and a label for any trailing action.");
    }
    ids.add(item.id);
  }
  list.classList.add("material-lists");
  list.dataset.variant = p.variant;
  instance.reorder ??= mountListReorder(list, type => dispatch(instance, "drag_handle", type, {target: {}}), t);
  const handleNode = instance.spec.structure.children.find(child => child.id === "row")
    .children.find(child => child.id === "drag_handle");
  const theme = {
    lifted: t.lifted, "on-lifted": t.on_lifted, "placeholder-opacity": t.placeholder_opacity,
    primary: t.primary, ink: t.ink, surface: t.surface, secondary: t.secondary,
    selected: t.selected, "on-selected": t.on_selected, radius: t.radius + "px",
    "hover-radius": t.hover_radius + "px", large: t.active_radius + "px", inset: t.inset + "px",
    icon: t.icon_size + "px", hover: t.hover_opacity, pressed: t.pressed_opacity, disabled: t.disabled_opacity,
    one: t.one_line + "px", two: t.two_line + "px", three: t.three_line + "px",
  };
  for (const [key, value] of Object.entries(theme)) list.style.setProperty("--list-" + key, value);
  for (const animation of instance.spec.animations) {
    const name = animation.easing === "expressive_fast_spatial" ? "fast-spatial" : "effects";
    list.style.setProperty("--motion-" + name, animation.duration_ms + "ms " + curves[animation.easing]);
  }
  list.style.setProperty("--motion-fast-effects", "160ms " + curves.expressive_fast_effects);
  function span(className, text) {
    const el = document.createElement("span");
    el.className = "list-" + className;
    el.textContent = text;
    return el;
  }
  function icon(source) {
    const el = span("icon", "");
    el.setAttribute("aria-hidden", "true");
    el.style.maskImage = "url(" + JSON.stringify(assetUrl(instance, {ref: "properties.items"}, source)) + ")";
    return el;
  }
  // Retain the actual buttons across selection changes for focus, shape and ripple continuity.
  const previous = new Map([...list.children].map(row => [row.dataset.id, row]));
  p.items.forEach((item, index) => {
    let row = previous.get(item.id);
    previous.delete(item.id);
    const record = JSON.stringify([item, p.reorderable, p.handle_label]);
    if (!row || row.record !== record) {
      row?.remove();
      row = document.createElement("li");
      row.setAttribute("role", "listitem");
      row.record = record;
      row.dataset.id = item.id;
      row.dataset.lines = 1 + Number(!!item.overline) + Number(!!item.supporting_text);
      const button = document.createElement("button");
      button.className = "list-body";
      button.disabled = !!item.disabled;
      addRipple(button);
      if (item.leading_icon) button.append(icon(item.leading_icon));
      const copy = span("copy", "");
      if (item.overline) copy.append(span("overline", item.overline));
      copy.append(span("headline", item.headline));
      if (item.supporting_text) copy.append(span("supporting", item.supporting_text));
      button.append(copy);
      if (item.trailing_text) button.append(span("trailing", item.trailing_text));
      button.onclick = () => {
        dispatch(instance, "body", "activate", {target: {value: item.id}});
        if (!instance.parent) {
          edits.set("selected_id", item.id);
          updateControls();
          render();
        }
      };
      row.append(button);
      if (item.action_icon) {
        const action = document.createElement("button");
        action.className = "list-action";
        action.disabled = !!item.disabled;
        action.title = item.action_label;
        action.setAttribute("aria-label", item.action_label);
        action.append(icon(item.action_icon));
        addRipple(action);
        action.onclick = () => dispatch(instance, "action", "activate", {target: {value: item.id}});
        row.append(action);
      }
      if (p.reorderable) {
        const handle = document.createElement("button");
        handle.className = "list-action list-handle";
        handle.disabled = !!item.disabled;
        handle.setAttribute("aria-label", p.handle_label + " " + item.headline);
        handle.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown");
        handle.append(icon(handleNode.children[0].asset));
        row.append(handle);
      }
    }
    row.dataset.selected = String(item.id === p.selected_id);
    row.firstChild.setAttribute("aria-pressed", row.dataset.selected);
    if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
  });
  for (const stale of previous.values()) stale.remove();
  instance.reorder.update(({itemId, fromIndex, toIndex}) => {
    const value = {item_id: itemId, from_index: fromIndex, to_index: toIndex};
    dispatch(instance, "drag_handle", "value_changed", {target: {value}});
    render();
  });
}

function drawGrid(element, instance) {
  const {properties: p, tokens} = instance.context;
  const ids = new Set();
  for (const item of p.items) {
    if (typeof item?.id !== "string" || !item.id || ids.has(item.id) ||
        typeof item.label !== "string" || !item.label) throw Error("Grid items need unique string IDs and labels.");
    ids.add(item.id);
  }
  element.style.display = "block";
  element.style.overflow = "hidden auto";
  for (const name of ["primary", "surface", "ink", "selected", "on_selected"])
    element.style.setProperty("--grid-" + name.replace("_", "-"), tokens[name]);
  element.style.setProperty("--grid-radius", tokens.radius + "px");
  element.style.setProperty("--grid-hover", tokens.hover_opacity);
  element.style.setProperty("--grid-pressed", tokens.pressed_opacity);
  if (!instance.grid) {
    const body = document.createElement("div");
    element.append(body);
    instance.grid = mountGridView(element, ({start, end, prefix}) => {
      const {items, selected_ids} = instance.context.properties;
      const selected = new Set(selected_ids);
      const previous = new Map([...body.children].map(node => [node.dataset.id, node]));
      for (let index = start; index < end; index++) {
        const item = items[index];
        const cell = previous.get(item.id) ?? document.createElement("div");
        previous.delete(item.id);
        cell.dataset.id = item.id;
        cell.dataset.index = index;
        cell.id = prefix + index;
        cell.setAttribute("role", "option");
        cell.setAttribute("aria-selected", String(selected.has(item.id)));
        cell.setAttribute("aria-posinset", index + 1);
        cell.setAttribute("aria-setsize", items.length);
        cell.textContent = item.label;
        const before = body.children[index - start];
        if (before !== cell) body.insertBefore(cell, before ?? null);
      }
      for (const cell of previous.values()) cell.remove();
    });
  }
  instance.grid.update({items: p.items, columns: p.columns, minItemWidth: p.min_item_width,
    itemHeight: p.item_height, columnGap: p.column_gap, rowGap: p.row_gap,
    selectionMode: p.selection_mode, selectedIds: p.selected_ids, accessibleName: p.accessible_name,
    onSelectedIdsChanged: ({selectedIds}) => {
      dispatch(instance, "grid", "value_changed", {target: {value: selectedIds}});
      render();
    }});
}

function drawButtonGroup(group, instance) {
  const {properties: p, tokens} = instance.context;
  const ids = new Set();
  for (const item of p.items) {
    if (!item?.id || typeof item.id !== "string" || !item.label || typeof item.label !== "string" ||
        ids.has(item.id) || (item.disabled !== undefined && typeof item.disabled !== "boolean")) {
      throw Error("Each button needs a unique string id, a label and an optional boolean disabled flag.");
    }
    ids.add(item.id);
  }
  group.classList.add("material-button-group");
  group.dataset.size = p.size;
  group.dataset.variant = p.variant;
  group.setAttribute("aria-disabled", String(p.disabled));
  for (const animation of instance.spec.animations) {
    const name = animation.easing === "expressive_fast_spatial" ? "spatial" : "effects";
    group.style.setProperty("--motion-fast-" + name, animation.duration_ms + "ms " + curves[animation.easing]);
  }
  for (const [name, value] of Object.entries(tokens)) {
    if (name.startsWith(p.size + "_")) {
      const key = name.slice(p.size.length + 1).replaceAll("_", "-");
      group.style.setProperty("--" + (key === "label" ? "group-font" : key), value + "px");
    }
  }
  const previous = new Map([...group.children].map(button => [button.value, button]));
  p.items.forEach((item, index) => {
    const button = previous.get(item.id) ?? document.createElement("button");
    previous.delete(item.id);
    if (!button.firstChild) {
      button.type = "button";
      button.value = item.id;
      button.append(document.createElement("span"));
      button.dataset.pressed = "false";
      const release = () => { button.dataset.pressed = "false"; };
      button.onpointerdown = event => {
        if (!button.disabled && event.button === 0) button.dataset.pressed = "true";
      };
      button.onkeydown = event => {
        if (!["Enter", " "].includes(event.key)) return;
        if (event.repeat) event.preventDefault();
        else button.dataset.pressed = "true";
      };
      button.onkeyup = button.onblur = button.onpointerleave = button.onpointercancel = button.onpointerup = release;
    }
    button.firstChild.textContent = item.label;
    button.disabled = p.disabled || !!item.disabled;
    if (button.disabled) button.dataset.pressed = "false";
    const action = p.selection_mode === "none";
    const chosen = !action && p.selected_ids.includes(item.id);
    if (action) button.removeAttribute("aria-pressed");
    else button.setAttribute("aria-pressed", String(chosen));
    button.style.backgroundColor = button.disabled ? tokens.on_surface + "1a"
      : chosen ? tokens.secondary : tokens.secondary_container;
    button.style.color = button.disabled ? tokens.on_surface
      : chosen ? tokens.on_secondary : tokens.on_secondary_container;
    button.onclick = () => {
      const value = action ? item.id : nextSelection(p.selected_ids, item.id, p.selection_mode, p.selection_required);
      if (value === null || button.disabled) return;
      dispatch(instance, "group", action ? "activate" : "value_changed", {target: {value}});
      render();
    };
    if (group.children[index] !== button) group.insertBefore(button, group.children[index] ?? null);
  });
  for (const button of previous.values()) button.remove();
}

function drawCarousel(element, instance) {
  const {properties: p} = instance.context;
  const track = element.firstElementChild;
  const index = Math.max(0, Math.min(p.items.length - 1, p.current_index));
  track.setAttribute("aria-roledescription", "carousel");
  track.tabIndex = p.items.length ? 0 : -1;
  track.classList.add("material-carousel");
  track.style.borderRadius = "inherit";
  track.style.overflow = "hidden";
  track.dataset.layout = p.layout;
  track.setAttribute("aria-live", "polite");
  const url = path => assetUrl(instance, {ref: "properties.items"}, path);
  p.items.forEach((item, i) => {
    if (!item || !item.source || typeof item.source !== "string" || typeof item.alt_text !== "string" ||
        (item.label !== undefined && typeof item.label !== "string") ||
        (item.video !== undefined && typeof item.video !== "string") ||
        (item.aspect_ratio !== undefined && !(Number.isFinite(item.aspect_ratio) && item.aspect_ratio > 0))) {
      throw Error("Carousel items require source and alt_text, with optional label, video and positive aspect_ratio.");
    }
    let cell = track.children[i];
    if (!cell) {
      cell = document.createElement("div");
      cell.dataset.slide = i;
      cell.setAttribute("role", "group");
      cell.setAttribute("aria-roledescription", "slide");
      track.append(cell);
    }
    if (cell.source !== item.source || cell.video !== item.video) {
      const media = document.createElement(item.video ? "video" : "img");
      media.setAttribute("aria-hidden", "true");
      if (item.video) {
        media.muted = media.loop = media.playsInline = true;
        media.poster = url(item.source);
        media.preload = "none";
      } else media.alt = "";
      media.src = url(item.video || item.source);
      cell.replaceChildren(media, document.createElement("span"));
      cell.source = item.source;
      cell.video = item.video;
    }
    cell.lastElementChild.textContent = item.label ?? "";
    cell.setAttribute("aria-current", String(i === index));
    cell.setAttribute("aria-label", (i + 1) + " of " + p.items.length + ", " + item.alt_text);
  });
  while (track.children.length > p.items.length) track.lastElementChild.remove();
  instance.carousel ??= mountCarousel(track);
  instance.carousel.update({
    layout: p.layout, alignment: p.alignment, ratios: p.items.map(item => item.aspect_ratio ?? 1.25), index,
    onChange(value) {
      dispatch(instance, "track", "value_changed", {target: {value}});
      render();
    },
  });
}

function drawRail(element, instance) {
  const {properties, tokens} = instance.context;
  const [menu, items] = element.children;
  element.classList.add("navigation-rail");
  const motion = instance.spec.animations.find(animation => animation.target === "rail");
  element.style.setProperty("--spatial", motion
    ? motion.duration_ms + "ms " + (curves[motion.easing] ?? motion.easing.replaceAll("_", "-"))
    : "0ms linear");
  if (!menu.querySelector(".rail-pill")) addRailFeedback(menu);
  menu.setAttribute("aria-expanded", properties.expanded);
  for (const [key, value] of Object.entries(tokens)) {
    const unit = instance.spec.tokens[key].type === "length" ? "px" : "";
    element.style.setProperty("--rail-" + key, value + unit);
  }
  const ids = new Set();
  for (const entry of properties.destinations) {
    if (!entry || ![entry.id, entry.label, entry.icon].every(s => typeof s === "string" && s.trim())
        || ids.has(entry.id) || (entry.disabled !== undefined && typeof entry.disabled !== "boolean")) {
      throw Error("Each destination needs a unique string id, a label, an icon and an optional boolean disabled.");
    }
    const badge = entry.badge;
    if (badge !== undefined && (!badge || typeof badge.description !== "string" || !badge.description.trim()
        || !["small", "large"].includes(badge.variant ?? "small")
        || (badge.label !== undefined && typeof badge.label !== "string"))) {
      throw Error("A destination badge needs a description, a small or large variant and an optional string label.");
    }
    ids.add(entry.id);
  }
  items.dataset.expanded = properties.expanded;
  if (!instance.context.environment.prefers_reduced_motion) {
    items.style.transition += (items.style.transition ? ", " : "") + "--rail-open var(--spatial)";
  }
  properties.destinations.forEach(({id, label, icon, disabled, badge}, index) => {
    let button = items.children[index];
    if (!button) {
      button = document.createElement("button");
      button.type = "button";
      const icon = document.createElement("span");
      icon.className = "rail-icon";
      const caption = document.createElement("span");
      caption.className = "rail-caption";
      const inline = document.createElement("span");
      inline.className = "rail-inline";
      inline.setAttribute("aria-hidden", "true");
      button.append(icon, caption, inline);
      addRailFeedback(button);
      button.onclick = () => button.dispatchEvent(new Event("input", {bubbles: true}));
      items.append(button);
    }
    button.disabled = !items.enabled || !!disabled;
    button.value = id;
    if (id === properties.selected_id) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
    const url = assetUrl(instance, {ref: "properties.destinations"}, icon);
    button.firstElementChild.style.mask = `url(${JSON.stringify(url)}) center / contain no-repeat`;
    button.querySelector(".rail-caption").textContent = label;
    button.querySelector(".rail-inline").textContent = label;
    let host = button.querySelector(".rail-badge");
    if (badge) {
      const {description, ...props} = badge;
      button.setAttribute("aria-description", description);
      if (!host) {
        host = document.createElement("span");
        host.className = "rail-badge";
        button.append(host);
      }
      drawComponent(host, "Badge", props, instance, {id: "badge_" + index});
    } else {
      button.removeAttribute("aria-description");
      host?.remove();
    }
  });
  while (items.children.length > ids.size) items.lastElementChild.remove();
}

function drawTimePicker(element, instance) {
  const {properties: p, environment} = instance.context;
  const picker = instance.timePicker ??= mountTimePicker(element);
  const twelve = p.format === "twelve_hour";
  const wide = p.orientation === "horizontal" && p.variant === "dial";
  element.style.width = Math.min(wide ? 552 : 312, Math.max(216, environment.viewport_width - 40)) + "px";
  picker.update({...p, accessibleName: p.accessible_name, onTimeChanged({hour, minute}) {
    const hours = hour !== p.hour;
    dispatch(instance, hours ? "hours" : "minutes", "value_changed", {target: {value: hours ? hour : minute}});
    render();
  }});
  if (p.variant === "scroll") picker.wheels.forEach((host, i) => {
    const node = instance.spec.structure.children[i];
    drawComponent(host, "ScrollField", {
      ...resolveFields(node.component_properties, instance.context),
      ...(!i && twelve ? {minimum: 1, maximum: 12, value: p.hour % 12 || 12} : {}),
    }, instance, node);
  });
}

function drawScrollControl(element, instance) {
  const p = instance.context.properties;
  const view = instance.spec.component.name === "ScrollView";
  const t = view ? values(model.specs.Scrollbar.tokens, "value") : instance.context.tokens;
  for (const [name, value] of Object.entries({
    "thumb-rest": t.thickness + "px", "thumb-active": t.active_thickness + "px",
    "thumb-ink": t.ink, "thumb-accent": t.primary, "rail-ink": t.surface_ink,
    "scroll-focus": instance.context.tokens.primary,
    "motion-fast-effects": "160ms " + curves.expressive_fast_effects,
  })) element.style.setProperty("--" + name, value);
  const common = {interactive: p.interactive, trackVisibility: p.track_visibility, disabled: p.disabled,
    accessibleName: p.accessible_name, minimum: t.minimum};
  if (!view) {
    instance.scroll ??= mountScrollbar(element);
    instance.scroll.update({...common, length: p.length, orientation: p.orientation,
      position: p.position, viewportFraction: p.viewport_fraction, onPositionChanged: position => {
        emit(instance, "position_changed", {position});
        render();
      }});
    return;
  }
  if (!instance.scroll) {
    const viewport = document.createElement("div");
    const content = document.createElement("div");
    content.className = "scroll-sample";
    const tracks = ["First light", "Still water", "The crossing", "Open sky", "Low tide", "Daybreak",
      "Far from home", "Blue hour", "Rainfall", "Night train", "New morning", "After the storm"];
    tracks.forEach((title, i) => {
      const row = document.createElement("div");
      const number = document.createElement("span");
      number.textContent = i + 1;
      row.append(number, title);
      content.append(row);
    });
    viewport.append(content);
    element.append(viewport, document.createElement("div"), document.createElement("div"));
    instance.scroll = mountScrollView(element);
  }
  element.dataset.direction = p.direction;
  instance.scroll.update({...common, direction: p.direction, scrollbarVisibility: p.scrollbar_visibility,
    scrollbarPlacement: p.scrollbar_placement, scrollBehavior: p.scroll_behavior, overscroll: p.overscroll,
    onScrolled: offsets => emit(instance, "scrolled", offsets)});
}

function drawComponent(host, name, properties, parent, source) {
  const spec = model.specs[name];
  if (!host.instance) {
    host.instance = {
      spec, parent, source, bindings: source?.component_events, images: model.images,
      path: parent ? parent.path + "." + source.id : name,
      state: values(spec.state, "default"),
    };
  }
  const instance = host.instance;
  instance.context = {
    properties: {...values(spec.properties, "default"), ...properties},
    tokens: values(spec.tokens, "value"),
    state: instance.state,
    environment: {
      viewport_width: viewport.clientWidth / (zoom / 100),
      viewport_height: viewport.clientHeight / (zoom / 100),
      prefers_reduced_motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
      direction: document.dir || "ltr",
    },
  };
  if (name === "SplitButton") {
    const p = instance.context.properties;
    if (p.disabled || !p.items.length) {
      instance.state.open = instance.state.menu_active = false;
      if (p.disabled) instance.state.primary_active = false;
    }
  }
  if (name === "ExposedDropdownMenu") {
    const p = instance.context.properties;
    if (p.disabled || instance.previous?.properties.mode !== p.mode ||
        instance.previous?.properties.selected_id !== p.selected_id) instance.closeMenu?.();
    if (!instance.state.open) instance.draft = instance.activeId = null;
    instance.state.display_value = instance.draft ?? p.items.find(item => item.id === p.selected_id)?.label ?? "";
  }
  if (name === "Snackbar") {
    const requested = instance.context.properties;
    if (instance.shown && (!requested.open || instance.shown.message !== requested.message)) {
      // Keep the last labels during exit. The next render reads the latest edits.
      instance.context.properties = {...instance.shown, open: false};
    } else if (requested.open) {
      instance.shown = requested;
    }
  }
  if (name === "Badge") {
    const props = instance.context.properties;
    if (Number(props.label) > 999) props.label = "999+";
    else if ([...new Intl.Segmenter().segment(props.label)].length > 4) props.label = "";
    host.dataset.variant = props.label ? props.variant : "small";
  }
  instance.patches = overrides(spec, instance.context);

  const outlines = [];
  function draw(container, raw, index, mode) {
    const slider = name === "Slider" && raw === spec.structure;
    const scrollField = name === "ScrollField" && raw === spec.structure;
    let element = container.children[index];
    if (!element) {
      const tag = name === "BottomSheet" && raw.id === "handle" ? "button"
        : {input: "input", image: "img"}[raw.kind] ?? "div";
      element = document.createElement(tag);
      element.dataset.node = raw.id;
      container.append(element);
      if (!slider && !scrollField && !["ButtonGroup", "GridView", "Lists", "DatePicker"].includes(name)) listen(element, instance, raw.id);
    }
    const node = paint(element, raw, instance, mode);
    if (node.input?.outline_label) outlines.push([element, node.input.outline_label]);
    element.enabled = container.enabled !== false && node.enabled !== false;
    if (name === "Lists" && raw === spec.structure) {
      drawLists(element, instance);
    } else if (name === "DatePicker" && raw === spec.structure) {
      instance.datePicker ??= mountDatePicker(element, assetUrl(instance, null, "@/icons/calendar.svg"),
        assetUrl(instance, null, "@/icons/edit.svg"));
      const {properties, tokens} = instance.context;
      instance.datePicker.update({...properties, tokens, selectedDate: properties.selected_date,
        onChange(selected_date) {
          emit(instance, "selected_date_changed", {selected_date});
          render();
        }});
    } else if (name === "GridView" && raw === spec.structure) {
      drawGrid(element, instance);
    } else if (name === "TimePicker" && raw === spec.structure) {
      drawTimePicker(element, instance);
    } else if ((name === "ScrollView" || name === "Scrollbar") && raw === spec.structure) {
      drawScrollControl(element, instance);
    } else if (name === "ButtonGroup" && raw === spec.structure) {
      drawButtonGroup(element, instance);
    } else if (node.kind === "component") {
      const bindings = resolveFields(raw.component_properties ?? {}, instance.context);
      if (name === "ExposedDropdownMenu" && raw.id === "options" && instance.draft) {
        const query = instance.draft.toLowerCase();
        bindings.items = bindings.items.filter(item => item.label.toLowerCase().includes(query));
      }
      drawComponent(element, raw.component, bindings, instance, raw);
    } else {
      raw.children?.forEach((child, i) => draw(element, child, i, node.layout?.mode));
      if (slider) drawSlider(element, instance);
      if (scrollField) drawScrollField(element, instance);
      if (name === "Search" && raw === spec.structure) drawSearch(element, instance);
      if (name === "Snackbar" && raw === spec.structure) drawSnackbar(element, instance);
      if (name === "NavigationRail" && raw === spec.structure) drawRail(element, instance);
      if (name === "LoadingIndicator" && raw === spec.structure) {
        if (!instance.context.properties.active) {
          instance.stopLoading?.();
          instance.stopLoading = null;
        } else {
          instance.stopLoading ??= mountLoadingIndicator(element.firstElementChild, instance.context.tokens);
        }
      }
      if (name === "Carousel" && raw === spec.structure) drawCarousel(element, instance);
      if (name === "ProgressIndicator" && raw === spec.structure) {
        instance.progress ??= mountProgressIndicator(element);
        const {properties, tokens} = instance.context;
        instance.progress.update({...properties, linearWidth: properties.linear_width, tokens});
      }
      if (["IconButton", "FloatingActionButton"].includes(name) && raw === spec.structure) drawIconButton(element, instance);
      if (name === "ExtendedFab" && raw === spec.structure) {
        if (!element.classList.contains("extended-fab")) {
          element.classList.add("extended-fab");
          addRipple(element);
        }
        const {expanded, label} = instance.context.properties;
        element.title = expanded ? "" : label;
        if (expanded) element.style.width = "max-content";
      }
      if (name === "FabMenu" && raw === spec.structure) drawFabMenu(element, instance);
      if (name === "VerticalMenu" && raw === spec.structure) drawVerticalMenu(element, instance);
      if (name === "ExposedDropdownMenu" && raw === spec.structure) drawExposedDropdown(element, instance);
      if (name === "SplitButton" && raw === spec.structure) drawSplitButton(element, instance);
      if (["Dialog", "SideSheet", "BottomSheet"].includes(name) && raw === spec.structure) drawDialog(element, instance);
    }
  }
  draw(host, spec.structure, 0);
  for (const [editor, id] of outlines) {
    cutOutline(editor, editor.parentElement.querySelector(`:scope > [data-node="${id}"]`));
  }
  // Interactions mutate local state before the next render. Keep the last painted values.
  instance.previous = {...instance.context, state: {...instance.state}};
}

function render() {
  if (!model) return;
  const spec = model.specs[model.root];
  const properties = Object.fromEntries(Object.entries(spec.properties)
    .map(([key, field]) => [key, edits.has(key) ? edits.get(key) : initial(field)]));
  drawComponent(stage.firstElementChild, model.root, properties);
  // A variant can change which axis fills the preview, e.g. a vertical Divider.
  const layout = { ...spec.structure.layout, ...stage.firstElementChild.instance.patches.get(spec.structure.id)?.layout };
  const fill = layout?.width === "fill" || (model.root === "Search" && properties.variant === "app_bar");
  stage.style.width = fill ? (viewport.clientWidth - 40) * 100 / zoom + "px" : "";
  const tall = layout?.height === "fill" || (model.root === "Carousel" && properties.layout === "full_screen");
  stage.style.height = tall ? Math.max(0, viewport.clientHeight - 148) * 100 / zoom + "px" : "";
  stage.firstElementChild.style.height = tall ? "100%" : "";
  status(loadError);
}

function updateControls() {
  controls.replaceChildren();
  for (const [name, field] of Object.entries(model.specs[model.root].properties)) {
    const label = document.createElement("label");
    label.title = field.description;
    label.textContent = name;
    const control = document.createElement(field.type === "enum" ? "select" : "input");
    control.name = name;
    const value = edits.has(name) ? edits.get(name) : initial(field);
    const numeric = ["number", "length", "integer"].includes(field.type);
    const structured = ["array", "object"].includes(field.type);
    if (field.type === "boolean") {
      control.type = "checkbox";
      control.checked = value;
    } else {
      if (numeric) {
        control.type = "number";
        control.step = field.type === "integer" ? "1" : "any";
        if (field.type === "length") control.min = "0";
      }
      for (const choice of field.enum_values ?? []) control.add(new Option(choice, choice));
      control.value = structured ? JSON.stringify(value) : value;
    }
    control.oninput = () => {
      if (!control.validity.valid) return;
      try {
        let next = control.value;
        if (field.type === "boolean") next = control.checked;
        if (numeric) {
          if (!Number.isFinite(control.valueAsNumber)) return;
          next = control.valueAsNumber;
        }
        if (structured) {
          next = JSON.parse(next);
          if (!next || typeof next !== "object" || Array.isArray(next) !== (field.type === "array")) {
            throw Error(name + " requires a JSON " + field.type);
          }
        }
        edits.set(name, next);
        if (["ButtonGroup", "GridView"].includes(model.root) && ["items", "selection_mode", "selection_required", "selected_ids"].includes(name)) {
          // The preview acts as the owner when editing the group configuration.
          const current = key => edits.get(key) ?? initial(model.specs[model.root].properties[key]);
          const items = current("items");
          const mode = current("selection_mode");
          let ids = [...new Set(current("selected_ids"))].filter(id => items.some(item => item?.id === id));
          if (mode === "single") ids = ids.slice(0, 1);
          const first = items.find(item => item && !item.disabled);
          if (model.root === "ButtonGroup" && mode !== "none" && current("selection_required") && !ids.length && first) ids.push(first.id);
          edits.set("selected_ids", ids);
          controls.querySelector('[name="selected_ids"]').value = JSON.stringify(ids);
        }
        render();
      } catch (error) {
        status(error.message);
      }
    };
    label.append(control);
    controls.append(label);
  }
}

function install(next, switching = false) {
  const previous = model;
  const oldEdits = edits;
  const oldHost = stage.firstElementChild;
  const fields = next.specs[next.root].properties;
  edits = new Map();
  if (previous?.root === next.root) {
    for (const [key, value] of oldEdits) {
      const prior = previous.specs[previous.root].properties[key];
      if (fields[key]?.type === prior.type && (switching || JSON.stringify(fields[key].default) === JSON.stringify(prior.default))
          && (!fields[key].enum_values || fields[key].enum_values.includes(value))) edits.set(key, value);
    }
  }
  model = next;
  stage.replaceChildren(document.createElement("div"));
  try {
    render();
  } catch (error) {
    stage.replaceChildren();
    if (oldHost) stage.append(oldHost);
    model = previous;
    edits = oldEdits;
    throw error;
  }
  oldHost?.instance?.carousel?.destroy();
  oldHost?.instance?.grid?.destroy();
  oldHost?.instance?.reorder?.destroy();
  oldHost?.instance?.scroll?.destroy();
  oldHost?.querySelectorAll(".material-popup-viewport").forEach(list => popupScrollbar(list, false));
  oldHost?.instance?.timePicker?.destroy();
  oldHost?.instance?.drag?.destroy();
  oldHost?.instance?.stopLoading?.();
  oldHost?.instance?.progress?.destroy();
  oldHost?.instance?.datePicker?.destroy();
  byId("name").textContent = next.root;
  document.title = next.root + " · Component preview";
  updateControls();
}

async function refresh() {
  try {
    const response = await fetch("/preview.json", {headers: version ? {"If-None-Match": version} : {}});
    if (response.status === 304) return;
    if (!response.ok) throw Error("Preview request failed");
    const data = await response.json();
    version = response.headers.get("ETag");
    loadError = data.error;
    if (data.model && (!loadError || !model)) loadBundle(data.model);
    status(loadError);
  } catch (error) {
    version = undefined;
    loadError = error.message;
    status(loadError);
  } finally {
    setTimeout(refresh, 600);
  }
}

byId("reset").onclick = () => {
  edits.clear();
  if (model) install(model);
};
byId("clear").onclick = () => {
  log.replaceChildren();
  byId("clear").disabled = true;
};
function loadBundle(next) {
  if (next.selected !== bundle?.selected) {
    theme.querySelector('[value="custom"]')?.remove();
    if (next.selected === "custom") theme.add(new Option("Custom", "custom"));
    theme.value = next.selected;
  }
  bundle = next;
  applyTheme(false);
}

function applyTheme(switching = true) {
  if (!bundle) return;
  const system = systemDark.matches ? "dark" : "light";
  const key = theme.value === "system" ? system : theme.value;
  const surface = bundle.surfaces[key] ?? bundle.surfaces[system];
  for (const [name, color] of Object.entries(surface)) {
    document.documentElement.style.setProperty("--" + name, color);
  }
  document.documentElement.style.colorScheme = key === "custom" ? system : key;
  install({...bundle, specs: {...bundle.specs, ...bundle.themes[key]}}, switching);
}
theme.onchange = () => applyTheme();
systemDark.onchange = () => { if (theme.value === "system") applyTheme(); };
function scale(value) {
  zoom = Math.min(250, Math.max(25, value));
  stage.style.zoom = zoom + "%";
  byId("zoom").textContent = zoom + "%";
  render();
}
byId("zoom").onclick = () => scale(100);
byId("minus").onclick = () => scale(zoom - 25);
byId("plus").onclick = () => scale(zoom + 25);
new ResizeObserver(render).observe(viewport);
if (snapshot) {
  loadBundle(JSON.parse(snapshot.textContent));
} else {
  refresh();
}
