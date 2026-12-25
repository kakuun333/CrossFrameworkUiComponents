export type CarouselLayout = 'multi_browse' | 'uncontained' | 'uncontained_multi_aspect_ratio'
  | 'hero' | 'center_aligned_hero' | 'full_screen'
export function mountCarousel(root: HTMLElement): {
  update(options: {
    layout: CarouselLayout
    alignment: 'start' | 'center'
    ratios: number[]
    index: number
    onChange: (index: number) => void
  }): void
  destroy(): void
}
