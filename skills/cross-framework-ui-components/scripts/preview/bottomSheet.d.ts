export function bindSheetHandle(panel: HTMLElement, handle: HTMLElement, modal: boolean, dismiss: () => void): {
  refresh(): void
  destroy(): void
}
