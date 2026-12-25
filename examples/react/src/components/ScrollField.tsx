import { useLayoutEffect, useRef, useState } from 'react'
import styles from './ScrollField.module.css'

export interface ScrollFieldProps {
  value?: number
  minimum?: number
  maximum?: number
  step?: number
  looping?: boolean
  size?: 'small' | 'medium' | 'large'
  minDigits?: number
  disabled?: boolean
  accessibleName?: string
  onValueChanged?: (request: { value: number }) => void
}

const pitch = 52

// Browsers can still select the transparent value of a read-only text input.
function clearScrollSelection(input: HTMLInputElement) {
  if (input.readOnly && input.selectionStart !== input.selectionEnd) input.setSelectionRange(0, 0)
}

export function ScrollField({
  value = 30, minimum = 0, maximum = 59, step = 1, looping = false,
  size = 'small', minDigits = 1, disabled = false, accessibleName = 'Value', onValueChanged,
}: ScrollFieldProps) {
  const field = useRef<HTMLInputElement>(null)
  const wheel = useRef(0)
  const snap = useRef<{ next: number, distance: number } | null>(null)
  const drag = useRef<{ id: number, start: number } | null>(null)
  const [offset, setOffset] = useState(0)
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null
  const invalid = ![minimum, maximum, step, value].every(Number.isInteger)
    || minimum < 0 || maximum > 9999 || step < 1 || maximum < minimum
  const blocked = disabled || invalid
  const count = invalid ? 1 : Math.floor((maximum - minimum) / step) + 1
  const wrap = looping && count > 1
  const clamp = (n: number) => Math.min(count - 1, Math.max(0, n))
  const index = invalid ? 0 : clamp(Math.round((value - minimum) / step))
  const at = (i: number) => minimum + ((i % count + count) % count) * step
  const format = (n: number) => String(n).padStart(Math.min(4, minDigits), '0')

  function move(delta: number, distance = Math.sign(delta) * pitch) {
    const next = at(wrap ? index + delta : clamp(index + delta))
    if (!blocked && next !== value) {
      snap.current = { next, distance }
      onValueChanged?.({ value: next })
    }
  }

  useLayoutEffect(() => {
    const pending = snap.current
    snap.current = null
    if (!pending || pending.next !== value || blocked || editing || !pending.distance
        || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rows = field.current!.parentElement!.querySelectorAll('span')
    const animations = Array.from(rows, row =>
      row.animate({ transform: [`translateY(${pending.distance}px)`, 'translateY(0)'] },
        { duration: 150, easing: 'ease-out' }))
    return () => animations.forEach(animation => animation.cancel())
  }, [value, editing, blocked])

  function finish() {
    if (draft === null) return
    setDraft(null)
    const n = Number(draft)
    if (!blocked && /^\d{1,4}$/.test(draft) && n >= minimum && n <= maximum
        && (n - minimum) % step === 0 && n !== value) onValueChanged?.({ value: n })
  }

  useLayoutEffect(() => {
    clearScrollSelection(field.current!)
    if (blocked) {
      const id = drag.current?.id
      if (id !== undefined && field.current?.hasPointerCapture(id)) field.current.releasePointerCapture(id)
      drag.current = null
      wheel.current = 0
      setOffset(0)
      setDraft(null)
    } else if (editing && draft === format(at(index))) {
      field.current?.select()
    }
  }, [editing, blocked])

  // A non-passive listener keeps the page still while the wheel turns.
  useLayoutEffect(() => {
    const input = field.current!
    function scroll(event: WheelEvent) {
      if (blocked || editing || !event.deltaY || event.ctrlKey) return
      event.preventDefault()
      wheel.current += event.deltaMode ? Math.sign(event.deltaY) : Math.max(-1, Math.min(1, event.deltaY / 32))
      if (Math.abs(wheel.current) >= 1) {
        move(Math.sign(wheel.current))
        wheel.current = 0
      }
    }
    input.addEventListener('wheel', scroll, { passive: false })
    return () => input.removeEventListener('wheel', scroll)
  })

  const shift = Math.round(offset / pitch)
  return (
    <div className={styles.field} data-size={size} data-disabled={blocked}>
      {!editing && [-2, -1, 0, 1, 2].map(slot => {
        const i = index + shift + slot
        if (!wrap && (i < 0 || i >= count)) return null
        const distance = (slot + shift) * pitch - offset
        const weight = Math.max(0, 1 - Math.abs(distance / pitch))
        return <span key={slot} aria-hidden="true" data-active={weight >= 0.5}
          style={{ translate: `0 ${distance}px`, fontSize: 45 + 12 * weight, fontWeight: 400 + 100 * weight }}>
          {format(at(i))}
        </span>
      })}
      <input ref={field} type="text" inputMode="numeric" role="spinbutton" aria-label={accessibleName}
        aria-valuemin={minimum} aria-valuemax={at(count - 1)} aria-valuenow={at(index)}
        value={draft ?? format(at(index))} disabled={blocked} readOnly={!editing}
        onSelect={event => clearScrollSelection(event.currentTarget)}
        onChange={event => { if (!blocked) setDraft(event.target.value) }} onBlur={finish}
        onKeyDown={event => {
          if (blocked) return
          if (editing) {
            if (event.key === 'Escape') setDraft(null)
            else if (event.key === 'Enter') finish()
            else return
          } else {
            switch (event.key) {
              case 'ArrowUp': move(1); break
              case 'ArrowDown': move(-1); break
              case 'Home': move(-index); break
              case 'End': move(count - 1 - index); break
              case 'Enter': case ' ': setDraft(format(at(index))); break
              default:
                if (!/^\d$/.test(event.key) || event.ctrlKey || event.metaKey) return
                setDraft(event.key)
            }
          }
          event.preventDefault()
        }}
        onPointerDown={event => {
          if (editing || !event.isPrimary || event.button !== 0) return
          event.preventDefault()
          if (blocked) return
          event.currentTarget.focus()
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { id: event.pointerId, start: event.clientY }
        }}
        onPointerMove={event => {
          if (blocked || drag.current?.id !== event.pointerId) return
          const delta = drag.current.start - event.clientY
          setOffset(wrap ? delta : (clamp(index + delta / pitch) - index) * pitch)
        }}
        onPointerUp={event => {
          if (blocked || drag.current?.id !== event.pointerId) return
          const delta = drag.current.start - event.clientY
          drag.current = null
          setOffset(0)
          if (Math.abs(delta) >= 5) {
            const steps = Math.round(delta / pitch)
            const distance = wrap ? delta : (clamp(index + delta / pitch) - index) * pitch
            move(steps, (wrap ? steps : clamp(index + steps) - index) * pitch - distance)
          } else {
            const y = event.clientY - event.currentTarget.getBoundingClientRect().top
            if (y < 34 || y >= 86) move(y < 34 ? -1 : 1)
            else setDraft(format(at(index)))
          }
        }}
        onLostPointerCapture={() => { drag.current = null; setOffset(0) }}
      />
    </div>
  )
}
