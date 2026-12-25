export interface ScrollOptions {
  disabled: boolean
  interactive: boolean
  trackVisibility: boolean
  accessibleName: string
}
export interface BarOptions extends ScrollOptions {
  orientation: 'vertical' | 'horizontal'
  position: number
  viewportFraction: number
  length: number
  controls?: string
  onPositionChanged: (position: number, dragging: boolean) => void
}
export interface ViewOptions extends ScrollOptions {
  direction: 'vertical' | 'horizontal' | 'both'
  scrollbarVisibility: 'always' | 'auto' | 'hidden'
  scrollbarPlacement: 'overlay' | 'reserved'
  scrollBehavior: 'instant' | 'smooth'
  overscroll: 'auto' | 'contain' | 'none'
  onScrolled?: (offset: { x: number, y: number }) => void
}
interface Mount<T> { update(options: T): void; destroy(): void }
export function mountScrollbar(rail: HTMLElement): Mount<BarOptions>
export function mountPopupScrollbar(viewport: HTMLElement): { destroy(): void }
export function mountScrollView(host: HTMLElement): Mount<ViewOptions>
