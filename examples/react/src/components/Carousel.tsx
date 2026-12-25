import { useLayoutEffect, useRef } from 'react'
import { mountCarousel, type CarouselLayout } from '../../../../skills/cross-framework-ui-components/scripts/preview/carousel'
import '../../../../skills/cross-framework-ui-components/scripts/preview/carousel.css'
import { Image } from './Image'

export interface CarouselItem {
  source: string
  altText: string
  label?: string
  aspectRatio?: number
  video?: string
}

export interface CarouselProps {
  items: readonly CarouselItem[]
  layout?: CarouselLayout
  alignment?: 'start' | 'center'
  currentIndex?: number
  accessibleName?: string
  height?: number | string
  onCurrentIndexChanged?: (request: { currentIndex: number }) => void
}

export function Carousel({
  items, layout = 'multi_browse', alignment = 'start', currentIndex = 0,
  accessibleName = 'Gallery', height = layout === 'full_screen' ? '100%' : 200, onCurrentIndexChanged,
}: CarouselProps) {
  const surface = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof mountCarousel> | null>(null)
  const index = Math.max(0, Math.min(items.length - 1, Math.round(currentIndex)))

  useLayoutEffect(() => {
    const mounted = mountCarousel(surface.current!)
    controller.current = mounted
    return () => mounted.destroy()
  }, [])
  useLayoutEffect(() => {
    controller.current?.update({
      layout, alignment, index, ratios: items.map(item => item.aspectRatio ?? 1.25),
      onChange: currentIndex => onCurrentIndexChanged?.({ currentIndex }),
    })
  })

  return (
    <div ref={surface} className="material-carousel" data-layout={layout} style={{ height }}
      tabIndex={items.length ? 0 : -1} role="group" aria-roledescription="carousel"
      aria-label={accessibleName} aria-live="polite">
      {items.map(({ source, video, label, altText }, i) => (
        <div key={i} data-slide={i} role="group" aria-roledescription="slide"
          aria-current={index === i} aria-label={`${i + 1} of ${items.length}, ${altText}`}>
          {video ? (
            <video poster={source} src={video} muted playsInline loop preload="none" aria-hidden="true" />
          ) : <Image source={source} altText="" fit="cover" />}
          <span aria-hidden="true">{label}</span>
        </div>
      ))}
    </div>
  )
}
