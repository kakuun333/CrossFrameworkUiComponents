import { useState } from 'react'
import styles from './Button.module.css'

export interface ButtonProps {
  variant?: 'default' | 'toggle'
  color?: 'elevated' | 'filled' | 'tonal' | 'outlined' | 'text'
  selected?: boolean
  label?: string
  disabled?: boolean
  onActivated?: () => void
  onSelectedChanged?: (request: { selected: boolean }) => void
}

export function Button({
  variant = 'default', color = 'filled', selected = false, label = 'Confirm', disabled = false,
  onActivated, onSelectedChanged,
}: ButtonProps) {
  const [pressed, setPressed] = useState(false)
  const release = () => setPressed(false)

  return (
    <button
      type="button"
      className={styles.button}
      aria-label={label}
      aria-pressed={variant === 'toggle' ? selected : undefined}
      disabled={disabled}
      data-color={color}
      data-pressed={pressed && !disabled}
      onPointerDown={event => { if (!disabled && event.button === 0) setPressed(true) }}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onBlur={release}
      onKeyDown={event => {
        if (event.key === ' ' || event.key === 'Enter') {
          if (event.repeat) event.preventDefault()
          else setPressed(true)
        }
      }}
      onKeyUp={release}
      onClick={() => {
        if (variant === 'toggle') onSelectedChanged?.({ selected: !selected })
        else onActivated?.()
      }}
    >
      <span className={styles.caption} aria-hidden="true">{label}</span>
    </button>
  )
}
