import { useLayoutEffect, useRef } from 'react'
import {
  mountProgressIndicator, type ProgressOptions,
} from '../../../../skills/cross-framework-ui-components/scripts/preview/progressIndicator'

export interface ProgressIndicatorProps extends Partial<ProgressOptions> {
  accessibleName?: string
}

export function ProgressIndicator({
  variant = 'linear', progress = .65, indeterminate = false, wavy = false,
  linearWidth = 240, accessibleName = 'Loading',
}: ProgressIndicatorProps) {
  const host = useRef<HTMLDivElement>(null)
  const renderer = useRef<ReturnType<typeof mountProgressIndicator> | null>(null)
  useLayoutEffect(() => {
    const mounted = mountProgressIndicator(host.current!)
    renderer.current = mounted
    return () => mounted.destroy()
  }, [])
  useLayoutEffect(() => {
    renderer.current?.update({ variant, progress, indeterminate, wavy, linearWidth })
  }, [variant, progress, indeterminate, wavy, linearWidth])

  return <div ref={host} role="progressbar" aria-label={accessibleName} style={{ width: 'fit-content' }} />
}
