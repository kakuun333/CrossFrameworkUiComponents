// Shared SVG renderer for the component preview and the React adapter.
const defaults = {
  primary: 'var(--color-primary)', track: 'var(--color-secondary-container)',
  stroke: 4, gap: 4, stop: 4, diameter: 40, wave_diameter: 48, wave_height: 10,
  linear_amplitude: 3, circular_amplitude: 1.6, linear_wavelength: 40,
  indeterminate_wavelength: 20, circular_wavelength: 15,
  linear_cycle: 1750, circular_cycle: 6000, wave_period: 1000,
}
const tau = 2 * Math.PI
const clamp = x => Math.min(1, Math.max(0, x))
const cubic = (t, a, b) => t * (3 * (1 - t) * ((1 - t) * a + t * b) + t * t)

// Invert the time coordinate of a Material cubic Bezier.
function ease(x, x1, y1, x2, y2) {
  if (x <= 0 || x >= 1) return clamp(x)
  let low = 0, high = 1
  for (let i = 0; i < 14; i++) {
    const t = (low + high) / 2
    if (cubic(t, x1, x2) < x) low = t
    else high = t
  }
  return cubic((low + high) / 2, y1, y2)
}

function path(from, to, density, point) {
  if (to <= from) return ''
  const count = Math.max(1, Math.ceil((to - from) * density))
  let result = ''
  for (let i = 0; i <= count; i++) {
    const [x, y] = point(from + (to - from) * i / count)
    result += (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2)
  }
  return result
}

function linear({ width, height, indeterminate, tokens: t }, value, amplitude, time) {
  const y = height / 2, cap = t.stroke / 2, end = width - cap
  const gap = t.stroke + t.gap
  const wavelength = indeterminate ? t.indeterminate_wavelength : t.linear_wavelength
  const line = (a, b) => path(a, b, 0, x => [x, y])
  let active = '', track = '', cursor = cap
  function segment(a, b) {
    const left = Math.max(cap, a * width), right = Math.min(end, b * width)
    if (right <= left) return
    track += line(cursor, left - gap)
    active += path(left, right, amplitude ? 16 / wavelength : 0, x => [
      x, y + amplitude * t.linear_amplitude * Math.sin(tau * (x / wavelength - time / t.wave_period)),
    ])
    cursor = right + gap
  }
  if (indeterminate) {
    const cycle = time % t.linear_cycle
    const edge = (delay, duration) => ease((cycle - delay) / duration, .3, 0, .8, .15)
    // Visit the trailing segment first so the intervening track can be drawn once.
    segment(edge(900, 850), edge(650, 850))
    segment(edge(250, 1000), edge(0, 1000))
  } else segment(0, value)
  return [track + line(cursor, end), active]
}

function circular({ width, indeterminate, wavy, tokens: t }, value, amplitude, time) {
  const center = width / 2
  const radius = center - t.stroke / 2 - (wavy ? t.circular_amplitude : 0)
  const perimeter = tau * radius, waves = Math.round(perimeter / t.circular_wavelength)
  let start = -.25, sweep = value
  if (indeterminate) {
    const cycle = time % t.circular_cycle
    const turn = ease((cycle % 1500) / 300, .05, .7, .1, 1)
    start += cycle / 2000 + (Math.floor(cycle / 1500) + turn) / 4
    const eased = ease((cycle % 3000) / 3000, .2, 0, 0, 1)
    sweep = .1 + .77 * (cycle < 3000 ? eased : 1 - eased)
  }
  const arc = (from, to, height) => path(from, to, 128, f => {
    const r = radius + height * Math.sin(tau * (waves * f - time / t.wave_period))
    const angle = tau * (start + f)
    return [center + r * Math.cos(angle), center + r * Math.sin(angle)]
  })
  const gap = Math.min(sweep, (t.stroke + t.gap) / perimeter)
  return [indeterminate && !wavy ? '' : arc(sweep + gap, 1 - gap, 0), arc(0, sweep, amplitude * t.circular_amplitude)]
}

export function mountProgressIndicator(host) {
  const create = tag => document.createElementNS('http://www.w3.org/2000/svg', tag)
  const svg = create('svg'), track = create('path'), active = create('path'), stop = create('circle')
  svg.setAttribute('aria-hidden', 'true')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.style.display = 'block'
  svg.append(track, active, stop)
  host.append(svg)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let config, frame, started = performance.now()
  let level = 0, amplitude = 0, fromLevel = 0, fromAmplitude = 0
  let levelTime = 0, amplitudeTime = 0

  function paint(now) {
    cancelAnimationFrame(frame)
    const { ring, progress, indeterminate, target } = config
    const p = reduced.matches ? 1 : clamp((now - levelTime) / 500)
    const a = reduced.matches ? 1 : clamp((now - amplitudeTime) / 500)
    level = p === 1 ? progress : fromLevel + (progress - fromLevel) * p
    const eased = target ? ease(a, .2, 0, 0, 1) : ease(a, .3, 0, .8, .15)
    amplitude = a === 1 ? target : fromAmplitude + (target - fromAmplitude) * eased
    const time = reduced.matches ? 800 : Math.max(0, now - started)
    const [rest, filled] = (ring ? circular : linear)(config, level, amplitude, time)
    track.setAttribute('d', rest)
    active.setAttribute('d', filled)
    if (!reduced.matches && (indeterminate || amplitude || amplitude !== target || level !== progress)) {
      frame = requestAnimationFrame(paint)
    }
  }

  function update({ variant, progress, indeterminate, wavy, linearWidth, tokens = defaults }) {
    const ring = variant === 'circular'
    const side = wavy ? tokens.wave_diameter : tokens.diameter
    const width = ring ? side : Math.max(tokens.stroke, linearWidth)
    const height = ring ? side : wavy ? tokens.wave_height : tokens.stroke
    progress = Number.isFinite(progress) ? clamp(progress) : 0
    const target = Number(wavy && (indeterminate || (progress > .1 && progress < .95)))
    const now = performance.now()
    if (!config || config.indeterminate !== indeterminate || config.ring !== ring) {
      started = now
      level = fromLevel = progress
      amplitude = fromAmplitude = target
    } else {
      if (progress !== config.progress) {
        fromLevel = level
        levelTime = now
      }
      if (target !== config.target) {
        fromAmplitude = wavy ? amplitude : 0
        amplitudeTime = now
      }
    }
    config = { ring, progress, indeterminate, wavy, width, height, tokens, target }
    svg.setAttribute('width', width)
    svg.setAttribute('height', height)
    svg.setAttribute('stroke-width', tokens.stroke)
    svg.style.transform = !ring && getComputedStyle(host).direction === 'rtl' ? 'scaleX(-1)' : ''
    track.setAttribute('stroke', tokens.track)
    active.setAttribute('stroke', tokens.primary)
    stop.setAttribute('fill', tokens.primary)
    stop.setAttribute('cx', width - tokens.stop / 2)
    stop.setAttribute('cy', height / 2)
    stop.setAttribute('r', ring || indeterminate ? 0 : tokens.stop / 2)
    host.setAttribute('aria-valuemin', '0')
    host.setAttribute('aria-valuemax', '1')
    if (indeterminate) host.removeAttribute('aria-valuenow')
    else host.setAttribute('aria-valuenow', progress)
    paint(now)
  }

  const preferenceChanged = () => paint(performance.now())
  reduced.addEventListener('change', preferenceChanged)
  return { update, destroy() {
    cancelAnimationFrame(frame)
    reduced.removeEventListener('change', preferenceChanged)
    svg.remove()
  } }
}
