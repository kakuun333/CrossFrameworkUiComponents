// Shared browser adapter. Each host mounts its own ScrollField in the two wheel slots.
const pad = n => String(n).padStart(2, "0");
const wrap = (n, count) => ((n % count) + count) % count;
const units = ["Hours", "Minutes"];

export function mountTimePicker(host) {
  const root = document.createElement("div");
  root.className = "time-picker";
  root.setAttribute("role", "group");
  root.innerHTML = `
    <div class="time-body">
      <div class="time-controls">
        <div class="time-wheels"><div></div><span aria-hidden="true">:</span><div></div></div>
        <div class="time-fields"><button type="button"></button><span aria-hidden="true">:</span><button type="button"></button></div>
        <div class="time-inputs">
          <label><input inputmode="numeric" maxlength="2" autocomplete="off" enterkeyhint="next">Hours</label>
          <span aria-hidden="true">:</span>
          <label><input inputmode="numeric" maxlength="2" autocomplete="off" enterkeyhint="done">Minutes</label>
        </div>
        <div class="time-period"><button type="button">AM</button><button type="button">PM</button></div>
      </div>
      <div class="time-clock" role="slider">
        <div class="time-hand"></div>
        <div class="time-numbers" aria-hidden="true"></div>
        <div class="time-numbers" aria-hidden="true"></div>
      </div>
    </div>
    <div class="time-error" role="alert"></div>
    <button type="button" class="time-mode"></button>`;
  host.append(root);
  const find = selector => root.querySelector(selector);
  const all = selector => [...root.querySelectorAll(selector)];
  const wheels = all(".time-wheels > div");
  const fields = all(".time-fields button");
  const inputs = all(".time-inputs input");
  const periods = all(".time-period button");
  const mode = find(".time-mode");
  const face = find(".time-clock");
  const hand = find(".time-hand");
  const layers = all(".time-numbers");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let props, editing = false, unit = 0, angle = 0, gesture, advance, valid = true;
  const twelve = () => props.format === "twelve_hour";
  const display = () => [twelve() ? props.hour % 12 || 12 : props.hour, props.minute];
  const minimum = i => !i && twelve() ? 1 : 0;
  const maximum = i => i ? 59 : twelve() ? 12 : 23;

  function buildNumbers() {
    layers.forEach((layer, i) => {
      layer.replaceChildren();
      for (let n = 0; n < (!i && !twelve() ? 24 : 12); n++) {
        const label = document.createElement("span");
        const radius = n < 12 ? 101 : 66;
        const radians = n * Math.PI / 6;
        label.style.left = 50 + radius * Math.sin(radians) / 2.56 + "%";
        label.style.top = 50 - radius * Math.cos(radians) / 2.56 + "%";
        const value = i ? n * 5 : n === 12 ? 0 : n || 12;
        label.textContent = i || n === 12 ? pad(value) : String(value);
        layer.append(label);
      }
    });
    // Clip a second text layer to the selector for partially covered minute marks.
    find(".time-selected")?.remove();
    const selected = document.createElement("div");
    selected.className = "time-selected";
    selected.append(...layers.map(layer => layer.cloneNode(true)));
    face.append(selected);
  }

  function paint() {
    const values = display();
    const dial = props.variant === "dial" && !editing;
    root.dataset.orientation = props.orientation;
    root.setAttribute("aria-label", props.accessibleName);
    root.setAttribute("aria-disabled", props.disabled);
    find(".time-wheels").hidden = editing || dial;
    find(".time-fields").hidden = !dial;
    find(".time-inputs").hidden = !editing;
    find(".time-period").hidden = !twelve();
    face.hidden = !dial;
    mode.hidden = props.variant === "input";
    mode.textContent = editing ? props.variant === "dial" ? "Use dial" : "Use scroll" : "Enter time";
    for (const control of all("button, .time-inputs input")) control.disabled = props.disabled;
    fields.forEach((field, i) => {
      field.textContent = pad(values[i]);
      field.setAttribute("aria-label", units[i] + " " + field.textContent);
      field.setAttribute("aria-pressed", i === unit);
      periods[i].setAttribute("aria-pressed", Number(props.hour >= 12) === i);
      if (document.activeElement !== inputs[i] && inputs[i].getAttribute("aria-invalid") !== "true")
        inputs[i].value = field.textContent;
    });
    if (!dial) return;
    const value = values[unit];
    face.tabIndex = props.disabled ? -1 : 0;
    face.setAttribute("aria-label", units[unit]);
    face.setAttribute("aria-valuemin", minimum(unit));
    face.setAttribute("aria-valuemax", maximum(unit));
    face.setAttribute("aria-valuenow", value);
    face.setAttribute("aria-disabled", props.disabled);
    face.classList.toggle("show-minutes", unit === 1);
    const inner = !unit && !twelve() && (value === 0 || value > 12);
    angle += wrap(value * (unit ? 6 : 30) - angle + 180, 360) - 180;
    face.style.setProperty("--clock-angle", angle + "deg");
    face.style.setProperty("--clock-reach", (inner ? 66 : 101) / 2.56 + "%");
    hand.classList.toggle("between", unit === 1 && value % 5 !== 0);
  }

  function select(i, value) {
    if (props.disabled) return;
    const hour = i ? props.hour : twelve() ? value % 12 + (props.hour >= 12 ? 12 : 0) : value;
    const minute = i ? value : props.minute;
    if (hour !== props.hour || minute !== props.minute) props.onTimeChanged?.({hour, minute});
  }

  function activate(i) {
    clearTimeout(advance);
    unit = i;
    paint();
  }

  function validate() {
    const errors = inputs.map((input, i) => {
      const n = Number(input.value);
      const bad = editing && (!/^\d{1,2}$/.test(input.value) || n < minimum(i) || n > maximum(i));
      input.setAttribute("aria-invalid", bad);
      return bad ? units[i] + " " + minimum(i) + "–" + maximum(i) : "";
    });
    find(".time-error").textContent = errors.filter(Boolean).join(" · ");
    const next = !errors.some(Boolean);
    if (valid !== next) {
      valid = next;
      props.onValidityChanged?.(valid);
    }
  }

  fields.forEach((field, i) => {
    field.onclick = () => activate(i);
    periods[i].onclick = () => {
      const hour = props.hour % 12 + 12 * i;
      if (hour !== props.hour) props.onTimeChanged?.({hour, minute: props.minute});
    };
    const input = inputs[i];
    input.onfocus = () => input.select();
    input.oninput = () => {
      validate();
      if (input.getAttribute("aria-invalid") === "false") select(i, Number(input.value));
    };
    input.onkeydown = event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      if (!i) inputs[1].focus();
      else input.blur();
    };
    input.onblur = () => {
      if (input.getAttribute("aria-invalid") !== "true") input.value = pad(display()[i]);
    };
  });
  mode.onclick = () => {
    clearTimeout(advance);
    editing = !editing;
    validate();
    paint();
    if (editing) inputs[0].focus();
    else if (props.variant === "dial") fields[unit].focus();
    else wheels[0].querySelector("input")?.focus();
  };

  function point(event, drag) {
    const rect = face.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 256 / rect.width - 128;
    const y = (event.clientY - rect.top) * 256 / rect.height - 128;
    const distance = Math.hypot(x, y);
    if (distance < 20) return false;
    const turns = Math.atan2(x, -y) / (2 * Math.PI);
    const tick = wrap(Math.round(turns * 12), 12);
    if (unit) select(1, drag ? wrap(Math.round(turns * 60), 60) : tick * 5);
    else select(0, !twelve() && distance < 83.5 ? (tick ? tick + 12 : 0) : tick || 12);
    return true;
  }

  face.onpointerdown = event => {
    if (props.disabled || gesture || event.button !== 0) return;
    clearTimeout(advance);
    face.setPointerCapture(event.pointerId);
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, drag: false};
  };
  face.onpointermove = event => {
    if (gesture?.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) >= 4) gesture.drag = true;
    if (gesture.drag) {
      face.classList.add("dragging");
      point(event, true);
    }
  };
  function release() {
    gesture = null;
    face.classList.remove("dragging");
  }
  face.onlostpointercapture = face.onpointercancel = release;
  face.onpointerup = event => {
    if (gesture?.id !== event.pointerId) return;
    const drag = gesture.drag;
    const picked = point(event, drag);
    release();
    if (picked && !unit) advance = setTimeout(() => activate(1), drag || reduced.matches ? 0 : 500);
  };
  face.onkeydown = event => {
    if (props.disabled) return;
    const delta = {ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5}[event.key];
    const min = minimum(unit), max = maximum(unit);
    if (delta) select(unit, min + wrap(display()[unit] + delta - min, max - min + 1));
    else if (event.key === "Home") select(unit, min);
    else if (event.key === "End") select(unit, max);
    else if (event.key === "Enter" || event.key === " ") activate(1 - unit);
    else return;
    clearTimeout(advance);
    event.preventDefault();
  };

  return {
    wheels, select,
    update(next) {
      const reset = !props || props.variant !== next.variant || props.format !== next.format ||
        props.disabled !== next.disabled;
      props = next;
      if (reset) {
        root.classList.add("initializing");
        clearTimeout(advance);
        release();
        unit = 0;
        editing = props.variant === "input";
        buildNumbers();
        inputs.forEach((input, i) => { input.value = pad(display()[i]); });
        validate();
      }
      paint();
      if (reset) {
        // Establish the initial hand and both label layers before enabling motion.
        void root.offsetWidth;
        root.classList.remove("initializing");
      }
    },
    destroy() {
      clearTimeout(advance);
      root.remove();
    },
  };
}
