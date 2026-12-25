import { useId, useLayoutEffect, useRef, useState } from 'react'
import check from '../../../../skills/cross-framework-ui-components/assets/icons/check.svg'
import copy from '../../../../skills/cross-framework-ui-components/assets/icons/restore.svg'
import settings from '../../../../skills/cross-framework-ui-components/assets/icons/settings.svg'
import styles from './VerticalMenu.module.css'
import { pressFeedback } from './pressFeedback'
import { Divider } from './Divider'
import { usePopupScrollbar } from './usePopupScrollbar'

export interface VerticalMenuItem {
  id: string
  label: string
  icon?: string
  disabled?: boolean
  dividerBefore?: boolean
}

export interface VerticalMenuProps {
  open?: boolean
  items?: readonly VerticalMenuItem[]
  accessibleName?: string
  onItemActivated?: (event: { itemId: string }) => void
  onDismissed?: () => void
}

const defaults: VerticalMenuItem[] = [
  { id: 'save', label: 'Save changes', icon: check },
  { id: 'copy', label: 'Save a copy', icon: copy, disabled: true },
  { id: 'reset', label: 'Reset settings', icon: settings, dividerBefore: true },
]

// Holding Enter must not activate the next control after focus moves.
function repeatedPress(event: React.KeyboardEvent) {
  if (!event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return false
  event.preventDefault()
  return true
}

const menuFeedback = {
  onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button === 0) event.currentTarget.setAttribute('data-pointer-focus', '')
    pressFeedback.onPointerDown(event)
  },
  onKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    event.currentTarget.removeAttribute('data-pointer-focus')
    pressFeedback.onKeyDown(event)
  },
  onBlur(event: React.FocusEvent<HTMLButtonElement>) {
    event.currentTarget.removeAttribute('data-pointer-focus')
  },
}

// A scripted focus transfer can retain :focus-visible from the previous keyboard interaction.
function transferFocus(target?: HTMLButtonElement | null) {
  if (!target) return
  target.toggleAttribute('data-pointer-focus', document.activeElement?.hasAttribute('data-pointer-focus') ?? false)
  target.focus()
}

export function VerticalMenu({
  open = true, items = defaults, accessibleName = 'Project actions', onItemActivated, onDismissed, listbox,
}: VerticalMenuProps & { listbox?: { id: string, selectedId: string, activeId?: string, emptyText: string } }) {
  const menu = useRef<HTMLDivElement>(null)
  usePopupScrollbar(menu, open)
  return (
    <div ref={menu} className={styles.menu} id={listbox?.id} role={listbox ? 'listbox' : 'menu'}
      aria-label={accessibleName} inert={!open} aria-hidden={!open}
      onMouseDown={event => { if (listbox) event.preventDefault() }}
      onKeyDown={event => {
        if (!open || repeatedPress(event)) return
        const rows = Array.from(event.currentTarget.querySelectorAll('button'))
        const current = rows.indexOf(event.target as HTMLButtonElement)
        const last = rows.length - 1
        let next
        switch (event.key) {
          case 'ArrowDown': next = current === last ? 0 : current + 1; break
          case 'ArrowUp': next = current <= 0 ? last : current - 1; break
          case 'Home': next = 0; break
          case 'End': next = last; break
          case 'Escape':
            event.preventDefault()
            event.stopPropagation()
            onDismissed?.()
            return
          default: return
        }
        event.preventDefault()
        rows[next]?.focus()
      }}>
      {listbox && !items.length && <div className={styles.empty} role="status">{listbox.emptyText}</div>}
      {items.map(({ id, label, disabled, icon, dividerBefore }, index) => (
        <button key={id} type="button" role={listbox ? 'option' : 'menuitem'}
          id={listbox && listbox.id + '-' + index} tabIndex={!listbox && index === 0 ? 0 : -1}
          aria-selected={listbox && listbox.selectedId === id} data-active={listbox && listbox.activeId === id}
          aria-disabled={disabled}
          {...menuFeedback}
          onClick={() => { if (open && !disabled) onItemActivated?.({ itemId: id }) }}>
          <i aria-hidden="true" />
          {dividerBefore && index > 0 && <Divider className={styles.groupDivider} />}
          {(listbox?.selectedId === id || icon) && <span aria-hidden="true" className={styles.icon}
            style={{ maskImage: `url("${listbox?.selectedId === id ? check : icon}")` }} />}
          <span className={styles.label}>{label}</span>
        </button>
      ))}
    </div>
  )
}

// Listboxes keep focus on their text field. Action menus transfer it to a row.
export function useMenuLayer(anchor: React.RefObject<HTMLElement | null>, disabled: boolean, listbox = false) {
  const popup = useRef<HTMLDivElement>(null)
  const id = useId()
  const [phase, setPhase] = useState<'first' | 'last' | 'closing' | null>(null)
  const open = !disabled && (phase === 'first' || phase === 'last')

  useLayoutEffect(() => {
    if (!phase) return
    if (!open) {
      // Only the surface transitions gate removal. A new opening cancels this cleanup.
      const surface = popup.current!.firstElementChild!
      const transitions = surface.getAnimations()
      if (!transitions.length) {
        setPhase(null)
        return
      }
      let cancelled = false
      Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
        if (!cancelled) setPhase(null)
      })
      return () => { cancelled = true }
    }
    const trigger = anchor.current!
    const layer = popup.current!
    const menu = layer.firstElementChild as HTMLElement
    function position() {
      const rect = trigger.getBoundingClientRect()
      const gap = listbox ? 0 : 4
      if (listbox) layer.style.width = Math.min(rect.width, innerWidth - 16) + 'px'
      const above = rect.top - 8 - gap
      const below = innerHeight - rect.bottom - 8 - gap
      const placeAbove = below < Math.min(menu.scrollHeight, 304) && above > below
      menu.style.maxHeight = Math.min(304, placeAbove ? above : below) + 'px'
      const left = Math.min(innerWidth - layer.offsetWidth - 8, rect.right - layer.offsetWidth)
      const top = placeAbove ? rect.top - layer.offsetHeight - gap : rect.bottom + gap
      const x = Math.max(8, left)
      const y = Math.max(8, top)
      layer.style.left = x + 'px'
      layer.style.top = y + 'px'
      // Project both anchor edges onto the unscaled menu, then use their midpoint.
      const project = (edge: number) => Math.max(0, Math.min(layer.offsetWidth, edge - x))
      menu.style.transformOrigin = (project(rect.left) + project(rect.right)) / 2 + 'px ' +
        (placeAbove ? '100%' : '0%')
    }
    function outside(event: Event) {
      if (!event.composedPath().includes(layer) && !event.composedPath().includes(trigger)) {
        setPhase('closing')
      }
    }
    if (!layer.matches(':popover-open')) layer.showPopover()
    position()
    if (!listbox) transferFocus(menu.querySelector<HTMLButtonElement>(`button:${phase}-child`))
    const observer = new ResizeObserver(position)
    observer.observe(layer)
    observer.observe(trigger)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
    }
  }, [open, phase, anchor, listbox])
  return { phase, setPhase, open, popup, id }
}

export function VerticalMenuButton({
  items = defaults, accessibleName = 'Project actions', onItemActivated, onDismissed,
  disabled = false, className = styles.trigger, children,
}: Omit<VerticalMenuProps, 'open'> & { disabled?: boolean, className?: string, children?: React.ReactNode }) {
  const anchor = useRef<HTMLButtonElement>(null)
  const { phase, setPhase, open, popup, id } = useMenuLayer(anchor, disabled || !items.length)

  function close() {
    setPhase('closing')
    transferFocus(anchor.current)
  }

  return (
    <>
      <button className={className} type="button" ref={anchor} disabled={disabled || !items.length}
        onPointerDown={menuFeedback.onPointerDown}
        onBlur={menuFeedback.onBlur}
        aria-label={accessibleName} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => setPhase(open ? 'closing' : 'first')}
        onKeyDown={event => {
          if (repeatedPress(event)) return
          menuFeedback.onKeyDown(event)
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            setPhase(event.key === 'ArrowDown' ? 'first' : 'last')
          }
        }}><i aria-hidden="true" />{children}</button>
      {phase && (
        <div popover="manual" id={id} ref={popup} className={styles.layer} inert={!open}
          onKeyDown={event => { if (event.key === 'Tab') close() }}>
          <VerticalMenu open={open} items={items} accessibleName={accessibleName}
            onDismissed={() => { close(); onDismissed?.() }}
            onItemActivated={event => { close(); onItemActivated?.(event) }} />
        </div>
      )}
    </>
  )
}
