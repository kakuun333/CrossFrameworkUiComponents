import { useState, type CSSProperties } from 'react'
import bookmarkOutline from '../../../../skills/cross-framework-ui-components/assets/icons/bookmark-outline.svg'
import bookmarkFilled from '../../../../skills/cross-framework-ui-components/assets/icons/bookmark-filled.svg'
import { TooltipButton } from './Tooltip'
import { pressFeedback } from './pressFeedback'
import styles from './IconButton.module.css'

const dimensions = {
  extra_small: { default: 32, narrow: 28, wide: 40, icon: 20, square: 12, pressed: 8, stroke: 1 },
  small: { default: 40, narrow: 32, wide: 52, icon: 24, square: 12, pressed: 8, stroke: 1 },
  medium: { default: 56, narrow: 48, wide: 72, icon: 24, square: 16, pressed: 12, stroke: 1 },
  large: { default: 96, narrow: 64, wide: 128, icon: 32, square: 28, pressed: 16, stroke: 2 },
  extra_large: { default: 136, narrow: 104, wide: 184, icon: 40, square: 28, pressed: 16, stroke: 3 },
}

export interface IconButtonProps {
  variant?: 'default' | 'toggle'
  label?: string
  icon?: string
  selectedIcon?: string
  selected?: boolean
  disabled?: boolean
  color?: 'filled' | 'tonal' | 'outlined' | 'standard'
  size?: keyof typeof dimensions
  width?: 'narrow' | 'default' | 'wide'
  shape?: 'round' | 'square'
  onActivated?: () => void
  onSelectedChanged?: (request: { selected: boolean }) => void
}

export function IconButton({
  variant = 'default', label = 'Bookmark', icon = bookmarkOutline, selectedIcon = bookmarkFilled,
  selected = false, disabled = false, color = 'filled', size = 'small', width = 'default',
  shape = 'round', onActivated, onSelectedChanged,
}: IconButtonProps) {
  const toggle = variant === 'toggle'
  const chosen = toggle && selected
  const [keyPressed, setKeyPressed] = useState(false)
  const metrics = dimensions[size]
  const round = (shape === 'round') !== chosen
  const surface = {
    width: metrics[width], height: metrics.default,
    '--radius': (round ? metrics.default / 2 : metrics.square) + 'px',
    '--pressed': metrics.pressed + 'px',
    '--stroke': metrics.stroke + 'px',
  } as CSSProperties

  return (
    <TooltipButton className={styles.button} tooltip={{ text: label }} aria-label={label}
      aria-pressed={toggle ? selected : undefined} disabled={disabled} data-color={color}
      data-key-pressed={keyPressed}
      onPointerDownCapture={pressFeedback.onPointerDown}
      onKeyDown={event => {
        if (event.key !== ' ' && event.key !== 'Enter') return
        if (event.repeat) return event.preventDefault()
        setKeyPressed(true)
        pressFeedback.onKeyDown(event)
      }}
      onKeyUp={() => setKeyPressed(false)}
      onBlurCapture={() => setKeyPressed(false)}
      onClick={() => {
        if (toggle) onSelectedChanged?.({ selected: !selected })
        else onActivated?.()
      }}>
      <span className={styles.surface} style={surface} aria-hidden="true">
        <i />
        <span className={styles.icon} style={{
          width: metrics.icon, height: metrics.icon, maskImage: `url("${chosen ? selectedIcon : icon}")`,
        }} />
      </span>
    </TooltipButton>
  )
}
