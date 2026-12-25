import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import closeIcon from '../../../../skills/cross-framework-ui-components/assets/icons/close.svg'
import { Button } from './Button'
import { IconButton } from './IconButton'
import { containTab, outside } from './dialogFocus'
import styles from './Dialog.module.css'

export interface DialogProps {
  open: boolean
  variant?: 'basic' | 'full_screen'
  title: string
  text?: string
  confirmLabel?: string
  dismissLabel?: string
  confirmDisabled?: boolean
  children?: ReactNode
  onConfirmed: () => void
  onDismissed: () => void
}

export function Dialog({
  open, variant = 'basic', title, text, confirmLabel = 'Confirm', dismissLabel = 'Cancel',
  confirmDisabled = false, children, onConfirmed, onDismissed,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const dismiss = useRef<HTMLDivElement>(null)
  const fromBackdrop = useRef(false)
  const heading = useId()
  const description = useId()
  const full = variant === 'full_screen'

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    fromBackdrop.current = false
    dialog.showModal()
    dialog.querySelector(`.${styles.body}`)?.scrollTo(0, 0)
    dismiss.current?.querySelector('button')?.focus({ preventScroll: true })
    return () => dialog.close()
  }, [open, full])

  const confirm = <Button color="text" label={confirmLabel} disabled={confirmDisabled} onActivated={onConfirmed} />
  return (
    <dialog ref={ref} className={styles.dialog} data-variant={variant} aria-modal="true"
      aria-labelledby={heading} aria-describedby={text ? description : undefined}
      onCancel={event => { event.preventDefault(); onDismissed() }}
      onPointerDown={event => {
        fromBackdrop.current = !full && outside(event.currentTarget, event.clientX, event.clientY)
      }}
      onClick={event => {
        if (event.target === event.currentTarget && fromBackdrop.current &&
          outside(event.currentTarget, event.clientX, event.clientY)) onDismissed()
        fromBackdrop.current = false
      }}
      onKeyDown={containTab}>
      <header className={styles.header}>
        {full && <div ref={dismiss}>
          <IconButton color="standard" icon={closeIcon} label={dismissLabel} onActivated={onDismissed} />
        </div>}
        <h2 id={heading}>{title}</h2>
        {full && confirm}
      </header>
      <div className={styles.body}>
        {text && <p id={description}>{text}</p>}
        {children}
      </div>
      {!full && <div className={styles.actions} ref={dismiss}>
        <Button color="text" label={dismissLabel} onActivated={onDismissed} />
        {confirm}
      </div>}
    </dialog>
  )
}
