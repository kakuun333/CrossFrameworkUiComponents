import styles from './RadioButton.module.css'

export interface RadioButtonProps {
  selected?: boolean
  disabled?: boolean
  accessibleName?: string
  name?: string
  onSelectedChanged?: (request: { selected: true }) => void
}

export function RadioButton({
  selected = false, disabled = false, accessibleName = 'Option', name, onSelectedChanged,
}: RadioButtonProps) {
  return (
    <input
      className={styles.radio}
      type="radio"
      name={name}
      aria-label={accessibleName}
      checked={selected}
      disabled={disabled}
      onPointerDown={event => {
        if (event.button === 0) event.currentTarget.setAttribute('data-pointer-focus', '')
      }}
      onBlur={event => event.currentTarget.removeAttribute('data-pointer-focus')}
      onKeyDown={event => event.currentTarget.removeAttribute('data-pointer-focus')}
      onChange={() => { if (!selected) onSelectedChanged?.({ selected: true }) }}
    />
  )
}
