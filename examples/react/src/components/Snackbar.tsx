import { useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { pressFeedback } from './pressFeedback'
import styles from './Snackbar.module.css'

export interface SnackbarProps {
  className?: string
  open?: boolean
  message?: string
  /** Change this to restart the timeout for identical consecutive messages. */
  messageId?: number
  durationMs?: number
  actionLabel?: string
  dismissLabel?: string
  onActionActivated?: () => void
  onDismissed?: () => void
}

export function Snackbar({
  className = '', open = true, message = 'Settings saved', messageId, durationMs = 4000, actionLabel = '',
  dismissLabel = 'Dismiss', onActionActivated, onDismissed,
}: SnackbarProps) {
  const surface = useRef<HTMLDivElement>(null)
  const persistent = durationMs <= 0
  const dismiss = useEffectEvent(() => onDismissed?.())
  // Freeze outgoing content. Only the latest request enters after both springs settle.
  const [shown, setShown] = useState<{ message: string, actionLabel: string, dismissLabel: string, persistent: boolean } | null>(null)
  const active = open && message === shown?.message
  useLayoutEffect(() => {
    if (open && (shown?.message === undefined || shown.message === message)) {
      setShown({ message, actionLabel, dismissLabel, persistent })
    }
  }, [open, shown?.message, message, actionLabel, dismissLabel, persistent])

  useLayoutEffect(() => {
    if (active || !surface.current) return
    const transitions = surface.current.getAnimations()
    if (!transitions.length) {
      setShown(null)
      return
    }
    let cancelled = false
    Promise.allSettled(transitions.map(animation => animation.finished)).then(() => {
      if (!cancelled) setShown(null)
    })
    return () => { cancelled = true }
  }, [active])

  useLayoutEffect(() => {
    const node = surface.current
    if (!node || !active || durationMs <= 0) return
    let timer: number | undefined
    function schedule() {
      window.clearTimeout(timer)
      if (actionLabel && node?.matches(':hover, :focus-within')) return
      timer = window.setTimeout(() => {
        cancel()
        dismiss()
      }, durationMs)
    }
    const events = ['mouseenter', 'mouseleave', 'focusin', 'focusout']
    function cancel() {
      window.clearTimeout(timer)
      for (const event of events) node?.removeEventListener(event, schedule)
    }
    for (const event of events) node.addEventListener(event, schedule)
    schedule()
    return cancel
  }, [active, message, messageId, durationMs, actionLabel])

  if (!shown) return null
  return (
    <div ref={surface} role="group" inert={!active} aria-hidden={!active} className={`${styles.surface} ${className}`}>
      <span className={styles.message} role="status" aria-atomic="true">{shown.message}</span>
      {shown.actionLabel && <button type="button" className={styles.action} {...pressFeedback}
        onClick={active ? onActionActivated : undefined}><i aria-hidden="true" />{shown.actionLabel}</button>}
      {shown.persistent && <button type="button" aria-label={shown.dismissLabel} {...pressFeedback}
        className={styles.dismiss} onClick={active ? onDismissed : undefined}><i aria-hidden="true" /></button>}
    </div>
  )
}
