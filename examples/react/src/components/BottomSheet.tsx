import { useLayoutEffect, useRef } from 'react'
import { bindSheetHandle } from '../../../../skills/cross-framework-ui-components/scripts/preview/bottomSheet'
import { SheetFrame, type SideSheetProps } from './SideSheet'
import './motion.css'
import styles from './BottomSheet.module.css'

export interface BottomSheetProps extends SideSheetProps {
  handleLabel?: string
}

export function BottomSheet({ handleLabel = 'Resize sheet', ...props }: BottomSheetProps) {
  const handle = useRef<HTMLButtonElement>(null)
  const dismiss = useRef(props.onDismissed)
  useLayoutEffect(() => { dismiss.current = props.onDismissed })
  useLayoutEffect(() => {
    const grip = handle.current
    const panel = grip?.closest('dialog')
    if (!props.open || !panel || !grip) return
    return bindSheetHandle(panel, grip, props.variant === 'modal', () => dismiss.current()).destroy
  }, [props.open, props.variant, props.showBack])

  return <SheetFrame {...props} className={styles.sheet} handle={
    <button ref={handle} type="button" className={styles.handle} aria-label={handleLabel} />
  } />
}
