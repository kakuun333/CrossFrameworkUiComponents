import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import backIcon from '../../../../skills/cross-framework-ui-components/assets/icons/arrow-back.svg'
import closeIcon from '../../../../skills/cross-framework-ui-components/assets/icons/close.svg'
import { Button } from './Button'
import { Divider } from './Divider'
import { IconButton } from './IconButton'
import { containTab, outside } from './dialogFocus'
import styles from './SideSheet.module.css'

export interface SideSheetProps {
  open: boolean
  variant?: 'standard' | 'modal'
  title: string
  showBack?: boolean
  backLabel?: string
  closeLabel?: string
  actionLabel?: string
  children?: ReactNode
  onBackRequested?: () => void
  onActionActivated?: () => void
  onDismissed: () => void
}

export function SideSheet(props: SideSheetProps) {
  return <SheetFrame {...props} />
}

export function SheetFrame({
  open, variant = 'standard', title, showBack = false, backLabel = 'Back', closeLabel = 'Close',
  actionLabel, children, onBackRequested, onDismissed, onActionActivated, handle, className,
}: SideSheetProps & { handle?: ReactNode, className?: string }) {
  const sheet = useRef<HTMLDialogElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const backdropPress = useRef(false)
  const heading = useId()
  const modal = variant === 'modal'

  useLayoutEffect(() => {
    const node = sheet.current
    if (!node || !open) return
    if (modal) node.showModal()
    else node.show()
    return () => node.close()
  }, [open, modal])

  useLayoutEffect(() => {
    if (!open) return
    body.current?.scrollTo(0, 0)
    sheet.current?.querySelector<HTMLButtonElement>('header button')?.focus({ preventScroll: true })
  }, [open, showBack])

  return (
    <dialog ref={sheet} className={className ?? styles.sheet} aria-labelledby={heading} aria-modal={modal}
      onCancel={event => { event.preventDefault(); onDismissed() }}
      onKeyDown={event => {
        if (event.defaultPrevented) return
        if (modal) containTab(event)
        else if (event.key === 'Escape') onDismissed()
      }}
      onPointerDown={event => {
        backdropPress.current = modal && outside(event.currentTarget, event.clientX, event.clientY)
      }}
      onClick={event => {
        if (backdropPress.current && event.target === event.currentTarget &&
          outside(event.currentTarget, event.clientX, event.clientY)) onDismissed()
        backdropPress.current = false
      }}>
      {handle}
      {!handle && !modal && <Divider orientation="vertical" className={styles.edge} />}
      <header className={styles.header}>
        {showBack && <IconButton color="standard" label={backLabel} icon={backIcon}
          onActivated={onBackRequested} />}
        <h2 id={heading}>{title}</h2>
        <IconButton color="standard" label={closeLabel} icon={closeIcon} onActivated={onDismissed} />
      </header>
      <div className={styles.body} ref={body}>{children}</div>
      {actionLabel && <footer className={styles.footer}>
        <Button color="tonal" label={actionLabel} onActivated={onActionActivated} />
      </footer>}
    </dialog>
  )
}
