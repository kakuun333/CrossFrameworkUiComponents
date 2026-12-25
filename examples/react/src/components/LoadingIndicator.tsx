import { useLayoutEffect, useRef } from 'react'
import { mountLoadingIndicator } from '../../../../skills/cross-framework-ui-components/scripts/preview/loadingIndicator.js'
import styles from './LoadingIndicator.module.css'

export interface LoadingIndicatorProps {
  active?: boolean
  variant?: 'default' | 'contained'
  accessibleName?: string
}

export function LoadingIndicator({
  active = true, variant = 'default', accessibleName = 'Loading',
}: LoadingIndicatorProps) {
  const shape = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (active && shape.current) return mountLoadingIndicator(shape.current)
  }, [active])

  if (!active) return null
  return (
    <span role="progressbar" aria-label={accessibleName} className={styles.indicator} data-variant={variant}>
      <span ref={shape} aria-hidden="true" />
    </span>
  )
}
