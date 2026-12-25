// Share thumb geometry and native input handling between the gallery and React.
const clamp = value => Math.max(0, Math.min(1, value))

export function mountScrollbar(rail) {
  const thumb = document.createElement("span")
  thumb.className = "material-scroll-thumb"
  rail.classList.add("material-scrollbar")
  rail.append(thumb)
  const listeners = new AbortController()
  const on = (name, fn) => rail.addEventListener(name, fn, { signal: listeners.signal })
  let options, vertical, position, fraction, travel, start, size, enabled, grab

  function update(next) {
    if (options && options.orientation !== next.orientation) release()
    options = next
    vertical = next.orientation === "vertical"
    position = clamp(next.position)
    fraction = clamp(next.viewportFraction)
    const length = Math.max(0, next.length)
    size = Math.min(length, Math.max(next.minimum ?? 32, fraction * length))
    travel = length - size
    start = position * travel
    enabled = !next.disabled && next.interactive && travel > 0
    if (!enabled) release()
    rail.setAttribute("role", "scrollbar")
    rail.setAttribute("aria-orientation", next.orientation)
    rail.setAttribute("aria-label", next.accessibleName)
    rail.setAttribute("aria-disabled", String(!enabled))
    rail.setAttribute("aria-valuemin", "0")
    rail.setAttribute("aria-valuemax", "100")
    rail.setAttribute("aria-valuenow", String(Math.round(position * 100)))
    if (next.controls) rail.setAttribute("aria-controls", next.controls)
    else rail.removeAttribute("aria-controls")
    rail.tabIndex = enabled ? 0 : -1
    rail.dataset.track = String(next.trackVisibility)
    rail.dataset.dim = String(next.disabled || fraction >= 1)
    rail.style.width = (vertical ? 24 : length) + "px"
    rail.style.height = (vertical ? length : 24) + "px"
    thumb.style.setProperty("--thumb-size", size + "px")
    thumb.style.setProperty("--thumb-start", start + "px")
  }

  function point(event) {
    const rect = rail.getBoundingClientRect()
    const distance = vertical ? event.clientY - rect.top : event.clientX - rect.left
    return distance * options.length / (vertical ? rect.height : rect.width)
  }
  function request(value) {
    const next = clamp(value)
    if (enabled && next !== position) options.onPositionChanged(next, !!grab)
  }
  function page(sign) {
    request(position + sign * fraction / (1 - fraction))
  }
  function release(event) {
    if (!grab || (event && grab.id !== event.pointerId)) return
    const { id } = grab
    grab = null
    delete rail.dataset.dragging
    if (rail.hasPointerCapture(id)) rail.releasePointerCapture(id)
  }
  on("pointerdown", event => {
    if (!enabled || event.button !== 0 || grab) return
    event.preventDefault()
    const offset = point(event) - start
    if (offset < 0 || offset > size) return page(offset < 0 ? -1 : 1)
    grab = { id: event.pointerId, offset }
    rail.dataset.dragging = "true"
    rail.setPointerCapture(event.pointerId)
  })
  on("pointermove", event => {
    if (grab?.id === event.pointerId) request((point(event) - grab.offset) / travel)
  })
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) on(name, release)
  on("keydown", event => {
    if (!enabled || event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case "Home": request(0); break
      case "End": request(1); break
      case "PageUp": page(-1); break
      case "PageDown": page(1); break
      case vertical ? "ArrowUp" : "ArrowLeft": request(position - .05); break
      case vertical ? "ArrowDown" : "ArrowRight": request(position + .05); break
      default: return
    }
    event.preventDefault()
    event.stopPropagation()
  })
  return { update, destroy() { release(); listeners.abort(); thumb.remove() } }
}

let serial = 0

// A listbox/menu is already a scroll viewport. Keep the thumb outside the option
// collection so native keyboard navigation, focus and list semantics stay intact.
export function mountPopupScrollbar(viewport) {
  const rail = document.createElement("div")
  rail.className = "material-popup-scrollbar"
  viewport.id ||= "popup-list-" + ++serial
  viewport.classList.add("material-popup-viewport")
  viewport.after(rail)
  const bar = mountScrollbar(rail)

  function measure() {
    const height = viewport.clientHeight
    const range = viewport.scrollHeight - height
    rail.hidden = height <= 0 || range <= 0
    viewport.toggleAttribute("data-overflow", !rail.hidden)
    rail.style.left = viewport.offsetLeft + viewport.clientWidth - 24 + "px"
    rail.style.top = viewport.offsetTop + 8 + "px"
    bar.update({
      controls: viewport.id, orientation: "vertical", trackVisibility: false,
      accessibleName: viewport.getAttribute("aria-label") || "Scroll choices",
      interactive: !rail.hidden, disabled: false, length: height - 16,
      position: range > 0 ? viewport.scrollTop / range : 0,
      viewportFraction: range > 0 ? height / viewport.scrollHeight : 1,
      onPositionChanged(value) { viewport.scrollTop = value * range },
    })
    // The input or active menu item handles navigation. Tab must still dismiss the popup.
    rail.tabIndex = -1
  }
  function wheel(event) {
    if (event.ctrlKey) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1
    viewport.scrollTop += event.deltaY * unit
    event.preventDefault()
  }
  const size = new ResizeObserver(measure)
  const rows = new MutationObserver(measure)
  size.observe(viewport)
  rows.observe(viewport, { childList: true, attributes: true, attributeFilter: ["id", "aria-label"] })
  viewport.addEventListener("scroll", measure)
  rail.addEventListener("wheel", wheel, { passive: false })
  measure()
  return { destroy() {
    size.disconnect()
    rows.disconnect()
    viewport.removeEventListener("scroll", measure)
    viewport.classList.remove("material-popup-viewport")
    viewport.removeAttribute("data-overflow")
    bar.destroy()
    rail.remove()
  } }
}

export function mountScrollView(host) {
  const [viewport, vertical, horizontal] = host.children
  viewport.id ||= "scroll-viewport-" + ++serial
  host.classList.add("material-scroll-view")
  viewport.classList.add("material-scroll-viewport")
  const yBar = mountScrollbar(vertical)
  const xBar = mountScrollbar(horizontal)
  const reduced = matchMedia("(prefers-reduced-motion: reduce)")
  let options

  function measure() {
    if (!options) return
    const { clientHeight: h, clientWidth: w, scrollHeight, scrollWidth } = viewport
    const dy = Math.max(0, scrollHeight - h)
    const dx = Math.max(0, scrollWidth - w)
    const show = range => options.scrollbarVisibility === "always" ||
      (options.scrollbarVisibility === "auto" && range > 0)
    vertical.hidden = options.direction === "horizontal" || !show(dy)
    horizontal.hidden = options.direction === "vertical" || !show(dx)
    const move = (coords, dragging) => viewport.scrollTo({
      ...coords, behavior: dragging || reduced.matches ? "instant" : options.scrollBehavior,
    })
    const common = { ...options, controls: viewport.id }
    yBar.update({ ...common, orientation: "vertical", accessibleName: options.accessibleName + " vertical",
      length: host.clientHeight - 8 - (horizontal.hidden ? 0 : 24),
      position: dy ? viewport.scrollTop / dy : 0, viewportFraction: scrollHeight ? h / scrollHeight : 1,
      onPositionChanged: (value, dragging) => move({ top: value * dy }, dragging) })
    xBar.update({ ...common, orientation: "horizontal", accessibleName: options.accessibleName + " horizontal",
      length: host.clientWidth - 8 - (vertical.hidden ? 0 : 24),
      position: dx ? viewport.scrollLeft / dx : 0, viewportFraction: scrollWidth ? w / scrollWidth : 1,
      onPositionChanged: (value, dragging) => move({ left: value * dx }, dragging) })
  }
  function update(next) {
    options = next
    const x = next.direction !== "vertical"
    const y = next.direction !== "horizontal"
    const reserve = next.scrollbarPlacement === "reserved" && next.scrollbarVisibility !== "hidden"
    viewport.style.right = reserve && y ? "24px" : "0"
    viewport.style.bottom = reserve && x ? "24px" : "0"
    viewport.style.overflowX = x && !next.disabled ? "auto" : "hidden"
    viewport.style.overflowY = y && !next.disabled ? "auto" : "hidden"
    viewport.style.overscrollBehavior = next.overscroll
    viewport.setAttribute("role", "region")
    viewport.setAttribute("aria-label", next.accessibleName)
    viewport.tabIndex = next.disabled ? -1 : 0
    if (!x) viewport.scrollLeft = 0
    if (!y) viewport.scrollTop = 0
    measure()
  }
  function scrolled() {
    measure()
    options.onScrolled?.({ x: viewport.scrollLeft, y: viewport.scrollTop })
  }
  function wheel(event) {
    if (options.disabled || event.ctrlKey) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientHeight : 1
    const horizontalOnly = options.direction === "horizontal"
    const x = viewport.scrollLeft, y = viewport.scrollTop
    if (options.direction !== "vertical") viewport.scrollLeft += (event.deltaX || (horizontalOnly ? event.deltaY : 0)) * unit
    if (!horizontalOnly) viewport.scrollTop += event.deltaY * unit
    if (viewport.scrollLeft !== x || viewport.scrollTop !== y || options.overscroll !== "auto") event.preventDefault()
  }
  const observer = new ResizeObserver(measure)
  observer.observe(viewport)
  observer.observe(viewport.firstElementChild)
  viewport.addEventListener("scroll", scrolled)
  vertical.addEventListener("wheel", wheel, { passive: false })
  horizontal.addEventListener("wheel", wheel, { passive: false })
  return { update, destroy() {
    observer.disconnect()
    viewport.removeEventListener("scroll", scrolled)
    vertical.removeEventListener("wheel", wheel)
    horizontal.removeEventListener("wheel", wheel)
    yBar.destroy()
    xBar.destroy()
  } }
}
