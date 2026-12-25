export interface ProgressOptions {
  variant: 'linear' | 'circular'
  progress: number
  indeterminate: boolean
  wavy: boolean
  linearWidth: number
}
export function mountProgressIndicator(host: HTMLElement): {
  update(options: ProgressOptions): void
  destroy(): void
}
