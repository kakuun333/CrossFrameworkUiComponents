export interface GridOptions {
  items: readonly {id: string, label: string}[]
  columns: number
  minItemWidth: number
  itemHeight: number
  columnGap: number
  rowGap: number
  selectionMode: 'single' | 'multiple'
  selectedIds: readonly string[]
  accessibleName: string
  onSelectedIdsChanged?: (event: {selectedIds: string[]}) => void
}

export interface GridWindow {
  start: number
  end: number
  prefix: string
}

export function mountGridView(host: HTMLElement, draw: (frame: GridWindow) => void): {
  update(options: GridOptions): void
  syncFocus(): void
  destroy(): void
}
