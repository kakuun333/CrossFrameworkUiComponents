import { useLayoutEffect, useRef } from 'react'
import styles from './Checkbox.module.css'

export interface CheckboxProps {
  checked?: boolean
  indeterminate?: boolean
  disabled?: boolean
  error?: boolean
  accessibleName?: string
  onCheckedChanged?: (request: { checked: boolean }) => void
}

export function Checkbox({
  checked = false,
  indeterminate = false,
  disabled = false,
  error = false,
  accessibleName = 'Checkbox',
  onCheckedChanged,
}: CheckboxProps) {
  const target = useRef<HTMLButtonElement>(null)
  const selection = indeterminate ? 'mixed' : checked ? 'true' : 'false'
  const previous = useRef({ selection, disabled })
  useLayoutEffect(() => {
    // Enter mixed with a complete dash. Morph only when coming from a check.
    const button = target.current!
    button.toggleAttribute('data-snap', previous.current.disabled)
    button.toggleAttribute('data-snap-mark', previous.current.selection === 'false' && selection === 'mixed')
    previous.current = { selection, disabled }
  }, [selection, disabled])

  return (
    <button
      ref={target}
      type="button"
      role="checkbox"
      className={styles.target}
      aria-label={accessibleName}
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-invalid={error}
      disabled={disabled}
      onPointerDown={event => {
        if (event.button === 0) event.currentTarget.setAttribute('data-pointer-focus', '')
      }}
      onBlur={event => event.currentTarget.removeAttribute('data-pointer-focus')}
      onKeyDown={event => event.currentTarget.removeAttribute('data-pointer-focus')}
      onClick={() => onCheckedChanged?.({ checked: indeterminate || !checked })}
    >
      <span className={styles.box} aria-hidden="true">
        <span className={styles.fill}>
          <svg viewBox="0 0 18 18" fill="none" strokeWidth="2">
            <path d={indeterminate ? 'M4 9 L7 9 L14 9' : checked ? 'M3 9 L7 13 L15 5' : 'M3 9 L7 13 L7 13'} />
          </svg>
        </span>
      </span>
    </button>
  )
}
