import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react'
import demos from '../../../../skills/cross-framework-ui-components/assets/icons/widgets.svg'
import save from '../../../../skills/cross-framework-ui-components/assets/icons/check.svg'
import edit from '../../../../skills/cross-framework-ui-components/assets/icons/person.svg'
import { pressFeedback } from './pressFeedback'
import styles from './FabMenu.module.css'

export interface FabMenuItem { id: string, label: string, icon: string }

export interface FabMenuProps {
  expanded: boolean
  size?: 'default' | 'medium' | 'large'
  color?: 'primary' | 'secondary' | 'tertiary'
  items?: readonly FabMenuItem[]
  accessibleName?: string
  closeLabel?: string
  bottomInset?: number
  onExpandedChanged: (request: { expanded: boolean }) => void
  onItemActivated?: (event: { itemId: string }) => void
}

const shortcuts = [
  { id: 'demos', label: 'Demos', icon: demos },
  { id: 'save', label: 'Save changes', icon: save },
  { id: 'edit', label: 'Edit profile', icon: edit },
]

// Rounded count thresholds of the critically damped Slow Effects spring (k = 800).
const stagger = [
  [34, 95], [26, 59, 114], [22, 46, 75, 128], [19, 39, 59, 86, 138], [17, 34, 50, 69, 95, 146],
]

export function FabMenu({
  items = shortcuts, size = 'default', color = 'primary', expanded, bottomInset = 16,
  accessibleName = 'Quick actions', closeLabel = 'Close quick actions', onExpandedChanged, onItemActivated,
}: FabMenuProps) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const pending = useRef<number | null>(null)
  const valid = items.length >= 2 && items.length <= 6 && new Set(items.map(item => item.id)).size === items.length &&
    items.every(({ id, label, icon }) => id.trim() && label.trim() && icon.trim())

  function focusItem(index: number) {
    const row = menu.current?.querySelectorAll('button')[index]
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'nearest' })
  }

  useLayoutEffect(() => {
    if (!expanded || !menu.current) return
    menu.current.scrollTop = menu.current.scrollHeight
    if (pending.current != null) focusItem(pending.current)
    pending.current = null
  }, [expanded, valid])

  function close() {
    trigger.current?.focus({ preventScroll: true })
    onExpandedChanged({ expanded: false })
  }

  if (!valid) return null
  return (
    <div className={styles.fab} data-size={size} data-color={color} data-expanded={expanded}
      style={{ '--inset': bottomInset + 'px' } as CSSProperties}
      onKeyDown={event => {
        const key = event.key
        if (key === 'Escape' && expanded) {
          event.preventDefault()
          event.stopPropagation()
          close()
        } else if (key === 'Tab' && expanded) {
          close()
        } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) {
          event.preventDefault()
          const current = Array.from(menu.current!.querySelectorAll('button')).indexOf(event.target as HTMLButtonElement)
          const n = items.length
          const next = key === 'Home' ? 0 : key === 'End' ? n - 1 :
            key === 'ArrowDown' ? (current + 1) % n : current <= 0 ? n - 1 : current - 1
          if (expanded) focusItem(next)
          else {
            pending.current = next
            onExpandedChanged({ expanded: true })
          }
        } else if (event.repeat && (key === 'Enter' || key === ' ')) event.preventDefault()
      }}>
      {expanded && <div className={styles.outside} aria-hidden="true" onClick={close} />}
      <button ref={trigger} type="button" className={styles.trigger} aria-haspopup="menu"
        aria-expanded={expanded} aria-controls={id} aria-label={expanded ? closeLabel : accessibleName}
        {...pressFeedback} onClick={event => {
          if (expanded) close()
          else {
            pending.current = event.detail === 0 ? items.length - 1 : null
            onExpandedChanged({ expanded: true })
          }
        }}>
        <i aria-hidden="true" /><span aria-hidden="true" />
      </button>
      <div className={styles.menu} ref={menu} role="menu" aria-label={accessibleName}
        id={id} inert={!expanded} aria-hidden={!expanded}>
        {items.map(({ id, label, icon }, index) => (
          <div key={id} className={styles.row} role="none">
            <button role="menuitem" type="button" tabIndex={-1} {...pressFeedback}
              style={{ '--delay': stagger[items.length - 2][expanded ? items.length - 1 - index : index] + 'ms' } as CSSProperties}
              onClick={() => {
                if (!expanded) return
                close()
                onItemActivated?.({ itemId: id })
              }}>
              <i aria-hidden="true" />
              <span aria-hidden="true" style={{ maskImage: `url("${icon}")` }} />
              <b>{label}</b>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
