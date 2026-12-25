import { useLayoutEffect, useRef } from 'react'
import { mountScrollbar, type BarOptions } from '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar'
import '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar.css'
import './motion.css'

export interface ScrollbarProps extends Omit<Partial<BarOptions>, 'onPositionChanged'> {
  onPositionChanged?: (request: { position: number }) => void
}

export function Scrollbar({
  orientation = 'vertical', position = 0, viewportFraction = .25, length = 240,
  disabled = false, interactive = true, trackVisibility = true, accessibleName = 'Scroll',
  controls, onPositionChanged,
}: ScrollbarProps) {
  const rail = useRef<HTMLDivElement>(null)
  const bar = useRef<ReturnType<typeof mountScrollbar> | null>(null)
  useLayoutEffect(() => {
    const mounted = mountScrollbar(rail.current!)
    bar.current = mounted
    return () => mounted.destroy()
  }, [])
  useLayoutEffect(() => {
    bar.current?.update({ orientation, position, viewportFraction, length, disabled, interactive,
      trackVisibility, accessibleName, controls, onPositionChanged: value => onPositionChanged?.({ position: value }) })
  })
  return <div ref={rail} />
}
