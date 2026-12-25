import check from '../../../../skills/cross-framework-ui-components/assets/icons/check.svg'
import { pressFeedback } from './pressFeedback'
import styles from './ExtendedFab.module.css'

export interface ExtendedFabProps {
  variant?: 'small' | 'medium' | 'large'
  label?: string
  icon?: string
  expanded?: boolean
  disabled?: boolean
  onActivated?: () => void
}

export function ExtendedFab({
  variant = 'small', label = 'Save changes', icon = check, expanded = true, disabled = false, onActivated,
}: ExtendedFabProps) {
  return (
    <button type="button" className={styles.button} data-variant={variant} data-expanded={expanded}
      aria-label={label} title={expanded ? undefined : label} disabled={disabled}
      onClick={() => onActivated?.()} onPointerDown={pressFeedback.onPointerDown}
      onKeyDown={event => {
        if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
        else pressFeedback.onKeyDown(event)
      }}>
      <i aria-hidden="true" />
      <span aria-hidden="true" className={styles.icon} style={{ maskImage: `url("${icon}")` }} />
      <span aria-hidden="true" className={styles.caption}>{label}</span>
    </button>
  )
}
