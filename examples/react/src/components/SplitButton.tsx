import { type CSSProperties } from 'react'
import { VerticalMenuButton, type VerticalMenuItem } from './VerticalMenu'
import { pressFeedback } from './pressFeedback'
import styles from './SplitButton.module.css'

const sizes = {
  extra_small: [32, 48, 12, 10, 22, 4, 8, 14, 20],
  small: [40, 48, 16, 12, 22, 4, 12, 14, 20],
  medium: [56, 56, 24, 24, 26, 4, 12, 16, 24],
  large: [96, 96, 48, 48, 38, 8, 20, 24, 32],
  extra_large: [136, 136, 64, 64, 50, 12, 20, 32, 40],
}

export interface SplitButtonProps {
  label?: string
  menuLabel?: string
  items?: readonly VerticalMenuItem[]
  disabled?: boolean
  color?: 'filled' | 'tonal' | 'elevated' | 'outlined'
  size?: keyof typeof sizes
  onActivated?: () => void
  onItemActivated?: (request: { itemId: string }) => void
}

const defaults = [
  { id: 'home', label: 'Save and go home' },
  { id: 'profile', label: 'Save and open profile' },
]

export function SplitButton({
  label = 'Save', menuLabel = 'More save options', items = defaults,
  size = 'small', color = 'filled', disabled = false, onActivated, onItemActivated,
}: SplitButtonProps) {
  const [height, width, start, end, icon, inner, pressed, font, line] = sizes[size]
  const metrics = {
    '--height': height + 'px', '--width': width + 'px', '--start': start + 'px', '--end': end + 'px',
    '--icon': icon + 'px', '--inner': inner + 'px', '--pressed': pressed + 'px',
    fontSize: font, lineHeight: line + 'px',
  } as CSSProperties
  return (
    <div role="group" aria-label={label} data-color={color} className={styles.split} style={metrics}>
      <button className={styles.primary} type="button" disabled={disabled}
        {...pressFeedback} onClick={onActivated} onKeyDown={event => {
          if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault()
          else pressFeedback.onKeyDown(event)
        }}>
        <i aria-hidden="true" /><span>{label}</span>
      </button>
      <VerticalMenuButton className={styles.more} items={items} disabled={disabled}
        accessibleName={menuLabel} onItemActivated={onItemActivated}>
        <span aria-hidden="true" />
      </VerticalMenuButton>
    </div>
  )
}
