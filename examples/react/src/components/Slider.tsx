import { useState } from 'react'
import styles from './Slider.module.css'

export interface SliderProps {
  variant?: 'standard' | 'centered' | 'range'
  value?: number
  startValue?: number
  endValue?: number
  minimum?: number
  maximum?: number
  /** Interior stops, excluding the endpoints. Zero allows continuous input. */
  steps?: number
  width?: number
  disabled?: boolean
  accessibleName?: string
  onValueChanged?: (request: { value: number }) => void
  onRangeChanged?: (request: { startValue: number, endValue: number }) => void
}

export function Slider({
  variant = 'standard', value = 50, startValue = 25, endValue = 75,
  minimum = 0, maximum = 100, steps = 0, width = 240,
  disabled = false, accessibleName = 'Slider', onValueChanged, onRangeChanged,
}: SliderProps) {
  // Keep the last handle through the exit animation, even after it loses focus.
  const [indicator, setIndicator] = useState({ first: false, shown: false })
  const dual = variant === 'range'
  const standard = variant === 'standard'
  const span = Math.max(0, maximum - minimum)
  const bounded = (v: number) => Math.max(minimum, Math.min(maximum, v))
  const start = bounded(startValue)
  const current = dual ? Math.max(start, bounded(endValue)) : bounded(value)
  const intervals = Math.max(0, Math.trunc(steps)) + 1
  const size = Math.max(48, width)
  const travel = size - 16
  const position = (v: number) => 8 + (span ? (v - minimum) / span * travel : 0)
  const thumb = position(current)
  const reference = standard ? 0 : dual ? position(start) : size / 2
  const left = Math.min(reference, thumb)
  const right = Math.max(reference, thumb)
  const showTicks = intervals > 1 && travel / intervals >= 8
  const stops = showTicks ? Array.from({ length: intervals + 1 }, (_, i) => i / intervals)
    : standard ? [1] : [0, 1]

  // Split hit testing halfway between thumbs. Both native inputs keep the full
  // travel distance so captured drags and keyboard increments use the same scale.
  function input(first: boolean) {
    const midpoint = (left + right) / 2
    const lower = dual && !first ? start : minimum
    const upper = first ? current : minimum + span
    const accepted = first ? start : current
    const finish = () => setIndicator(active =>
      active.first === first && active.shown ? { first, shown: false } : active)
    return (
      <input
        key={first ? 'start' : 'primary'}
        type="range"
        min={minimum}
        max={minimum + span}
        step={intervals > 1 && span ? span / intervals : 'any'}
        aria-label={dual ? accessibleName + (first ? ' start' : ' end') : accessibleName}
        aria-valuemin={lower}
        aria-valuemax={upper}
        value={accepted}
        disabled={disabled || !span}
        onPointerDown={event => {
          if (event.isPrimary && event.button === 0) setIndicator({ first, shown: true })
        }}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
        onBlur={finish}
        style={dual ? { clipPath: first ? `inset(0 ${size - midpoint}px 0 0)` : `inset(0 0 0 ${midpoint}px)` } : undefined}
        onChange={event => {
          const next = Math.max(lower, Math.min(upper, event.currentTarget.valueAsNumber))
          if (next === accepted) return
          if (!dual) onValueChanged?.({ value: next })
          else onRangeChanged?.({ startValue: first ? next : start, endValue: first ? current : next })
        }}
      />
    )
  }

  const from = dual || thumb < reference ? `calc(${left}px + var(--left-gap))` : left
  const to = dual || thumb > reference ? `calc(${size - right}px + var(--right-gap))` : size - right
  return (
    <span className={styles.slider} style={{ width: size }} data-variant={variant}>
      {dual && input(true)}
      {input(false)}
      <span className={styles.track} aria-hidden="true">
        {left > 14 && <span className={styles.before} style={{ width: `calc(${left}px - var(--left-gap))` }} />}
        {right - left > (standard ? 14 : dual ? 10 : 5) && (
          <span className={styles.active} style={{ left: from, right: to }} />
        )}
        {size - right > 14 && <span className={styles.after} style={{ left: `calc(${right}px + var(--right-gap))` }} />}
        {stops.map(fraction => {
          const x = 8 + travel * fraction
          return (standard || Math.abs(x - left) >= 8) && Math.abs(x - right) >= 8 && (
            <span key={fraction} className={styles.tick} data-filled={x > left && x < right} style={{ left: x - 2 }} />
          )
        })}
        {dual && <span className={styles.start} style={{ left }} />}
        <span className={styles.handle} style={{ left: thumb }} />
        <span
          className={styles.indicator}
          data-shown={indicator.shown && !disabled && span > 0}
          style={{ left: dual && indicator.first ? reference : thumb }}
        >
          {Math.round((dual && indicator.first ? start : current) * 100) / 100}
        </span>
      </span>
    </span>
  )
}
