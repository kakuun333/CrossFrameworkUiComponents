import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { mountScrollView, type ViewOptions } from '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar'
import '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar.css'
import './motion.css'

export interface ScrollViewProps extends Partial<ViewOptions> {
  children?: ReactNode
  className?: string
  style?: CSSProperties
}

export function ScrollView({
  direction = 'vertical', scrollbarVisibility = 'always', scrollbarPlacement = 'overlay',
  scrollBehavior = 'smooth', overscroll = 'auto', disabled = false, interactive = true,
  trackVisibility = true, accessibleName = 'Scroll area', onScrolled, children, className, style,
}: ScrollViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<ReturnType<typeof mountScrollView> | null>(null)
  useLayoutEffect(() => {
    const mounted = mountScrollView(host.current!)
    view.current = mounted
    return () => mounted.destroy()
  }, [])
  useLayoutEffect(() => {
    view.current?.update({ direction, scrollbarVisibility, scrollbarPlacement, scrollBehavior, overscroll,
      disabled, interactive, trackVisibility, accessibleName, onScrolled })
  })
  return (
    <div ref={host} className={['material-scroll-view', className].filter(Boolean).join(' ')} style={style}>
      <div><div style={{ width: direction === 'vertical' ? '100%' : 'max-content', minWidth: '100%',
        display: 'flow-root' }}>{children}</div></div>
      <div /><div />
    </div>
  )
}
