import { useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes } from 'react'
import styles from './Tooltip.module.css'

export interface TooltipProps {
  open?: boolean
  variant?: 'plain' | 'rich'
  text?: string
  title?: string
  actionLabel?: string
  onActionActivated?: () => void
}

export function Tooltip({
  open = true, variant = 'plain', text = 'Follow the system theme', title, actionLabel, onActionActivated,
}: TooltipProps) {
  const rich = variant === 'rich'
  const actionable = rich && !!actionLabel
  return (
    <div className={styles[variant]} data-open={open} inert={!open} role={actionable ? 'dialog' : 'tooltip'}
      aria-label={actionable ? title || text : undefined}>
      {rich && title && <strong>{title}</strong>}
      <div>{text}</div>
      {actionable && <button type="button" onClick={onActionActivated}>{actionLabel}</button>}
    </div>
  )
}

// Keep the overlay outside layout and clipping, while inheriting the anchor's theme.
export function TooltipButton({ tooltip, onClick, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & {
  tooltip: Omit<TooltipProps, 'open'>
}) {
  const id = useId()
  const anchor = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const held = useRef(false)
  const [phase, setPhase] = useState<'hidden' | 'open' | 'closing'>('hidden')
  const open = phase === 'open'
  const pinned = useRef(false)
  const rich = tooltip.variant === 'rich'

  function cancel() {
    window.clearTimeout(timer.current)
  }

  function close() {
    cancel()
    pinned.current = false
    setPhase(current => current === 'open' ? 'closing' : current)
  }

  function leave() {
    cancel()
    if (!pinned.current && !anchor.current?.matches(':focus-visible') && !popup.current?.matches(':focus-within')) {
      timer.current = window.setTimeout(close, 150)
    }
  }

  function blur(event: React.FocusEvent) {
    if (event.relatedTarget !== anchor.current && !popup.current?.contains(event.relatedTarget)) close()
  }

  useLayoutEffect(() => cancel, [])
  useLayoutEffect(() => {
    if (phase !== 'closing') return
    // Keep the top layer mounted during exit. A reversal cancels this cleanup.
    const animations = popup.current!.getAnimations({ subtree: true })
    if (!animations.length) {
      setPhase('hidden')
      return
    }
    let cancelled = false
    Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
      if (!cancelled) setPhase('hidden')
    })
    return () => { cancelled = true }
  }, [phase])

  useLayoutEffect(() => {
    if (!open) return
    const target = anchor.current!
    const layer = popup.current!
    function position() {
      const rect = target.getBoundingClientRect()
      const { offsetWidth: width, offsetHeight: height } = layer
      const x = rect.left + (rect.width - width) / 2
      const y = rect.top >= height + 12 ? rect.top - height - 4 : rect.bottom + 4
      layer.style.left = Math.max(8, Math.min(innerWidth - width - 8, x)) + 'px'
      layer.style.top = Math.max(8, Math.min(innerHeight - height - 8, y)) + 'px'
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      if (layer.contains(document.activeElement)) target.focus()
      close()
    }
    function outside(event: PointerEvent) {
      if (!event.composedPath().includes(layer) && !event.composedPath().includes(target)) close()
    }
    if (!layer.matches(':popover-open')) layer.showPopover()
    position()
    const observer = new ResizeObserver(position)
    observer.observe(layer)
    observer.observe(target)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside, true)
    }
  }, [open])

  return (
    <>
      <button {...button} type="button" ref={anchor}
        aria-describedby={open ? id : undefined}
        aria-expanded={rich ? open : undefined}
        onPointerEnter={event => {
          cancel()
          if (event.pointerType === 'mouse' && !open && !button.disabled) {
            if (phase === 'closing') setPhase('open')
            else timer.current = window.setTimeout(() => setPhase('open'), 500)
          }
        }}
        onPointerLeave={event => { if (event.pointerType === 'mouse') leave() }}
        onPointerDown={event => {
          cancel()
          held.current = false
          if (!button.disabled && event.pointerType !== 'mouse') {
            timer.current = window.setTimeout(() => {
              held.current = true
              pinned.current = rich
              setPhase('open')
            }, 500)
          }
        }}
        onPointerUp={() => {
          cancel()
          if (held.current && !rich) timer.current = window.setTimeout(close, 1500)
        }}
        onPointerCancel={close}
        onContextMenu={event => { if (held.current) event.preventDefault() }}
        onFocus={event => {
          if (event.currentTarget.matches(':focus-visible')) {
            cancel()
            setPhase('open')
          }
        }}
        onBlur={blur}
        onClick={event => {
          if (held.current && event.detail !== 0) return
          if (rich && !pinned.current) {
            cancel()
            pinned.current = true
            setPhase('open')
          } else close()
          onClick?.(event)
        }}
      />
      {phase !== 'hidden' && (
        <div id={id} popover="manual" inert={!open} className={styles.overlay} ref={popup}
          onPointerEnter={cancel} onPointerLeave={leave} onBlur={blur}>
          <Tooltip {...tooltip} open={open} onActionActivated={() => {
            anchor.current?.focus()
            close()
            tooltip.onActionActivated?.()
          }} />
        </div>
      )}
    </>
  )
}
