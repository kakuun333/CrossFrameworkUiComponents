import styles from './Switch.module.css'

export interface SwitchProps {
  checked?: boolean
  disabled?: boolean
  accessibleName?: string
  onCheckedChanged?: (request: { checked: boolean }) => void
}

export function Switch({
  checked = false,
  disabled = false,
  accessibleName = 'Switch',
  onCheckedChanged,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      className={styles.track}
      aria-label={accessibleName}
      aria-description="Switches between checked and unchecked states."
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChanged?.({ checked: !checked })}
    >
      <span aria-hidden="true" className={styles.thumb} />
    </button>
  )
}
