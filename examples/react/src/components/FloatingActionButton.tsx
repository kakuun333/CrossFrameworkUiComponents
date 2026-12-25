import editIcon from '../../../../skills/cross-framework-ui-components/assets/icons/edit.svg'
import { pressFeedback } from './pressFeedback'
import { TooltipButton } from './Tooltip'
import styles from './FloatingActionButton.module.css'

export interface FloatingActionButtonProps {
  variant?: 'fab' | 'medium' | 'large'
  label?: string
  icon?: string
  shown?: boolean
  className?: string
  onActivated?: () => void
}

// Keep the anchor mounted so rapid visibility changes reverse the current spring.
export function FloatingActionButton({
  variant = 'fab', label = 'Edit', icon = editIcon, shown = true, className, onActivated,
}: FloatingActionButtonProps) {
  return (
    <div className={[styles.anchor, className].filter(Boolean).join(' ')} inert={!shown}
      aria-hidden={!shown} data-variant={variant}>
      <TooltipButton key={String(shown)} className={styles.button} aria-label={label} tooltip={{ text: label }}
        disabled={!shown} onClick={onActivated} onPointerDownCapture={pressFeedback.onPointerDown}
        onKeyDown={event => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          if (event.repeat) return event.preventDefault()
          pressFeedback.onKeyDown(event)
        }}>
        <i aria-hidden="true" />
        <span aria-hidden="true" style={{ maskImage: `url("${icon}")` }} />
      </TooltipButton>
    </div>
  )
}
