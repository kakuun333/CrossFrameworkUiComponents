import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { mountGridView, type GridOptions, type GridWindow } from '../../../../skills/cross-framework-ui-components/scripts/preview/gridView'
import '../../../../skills/cross-framework-ui-components/scripts/preview/grid-view.css'

export interface GridViewItem { id: string; label: string }
export interface GridViewProps<T extends GridViewItem = GridViewItem> extends Partial<Omit<GridOptions, 'items'>> {
  items: readonly T[]
  renderItem?: (item: T, index: number, selected: boolean) => ReactNode
  className?: string
  style?: CSSProperties
}

export function GridView<T extends GridViewItem>({
  items, columns = 0, minItemWidth = 120, itemHeight = 96, columnGap = 12, rowGap = 12,
  selectionMode = 'single', selectedIds = [], accessibleName = 'Gallery', onSelectedIdsChanged,
  renderItem, className, style,
}: GridViewProps<T>) {
  const host = useRef<HTMLDivElement>(null)
  const grid = useRef<ReturnType<typeof mountGridView> | null>(null)
  const [frame, setFrame] = useState<GridWindow>({ start: 0, end: 0, prefix: '' })
  useLayoutEffect(() => {
    const control = mountGridView(host.current!, next => setFrame(old =>
      old.start === next.start && old.end === next.end && old.prefix === next.prefix ? old : next))
    grid.current = control
    return () => control.destroy()
  }, [])
  useLayoutEffect(() => {
    grid.current?.update({ items, columns, minItemWidth, itemHeight, columnGap, rowGap, selectionMode,
      selectedIds, accessibleName, onSelectedIdsChanged })
  }, [items, columns, minItemWidth, itemHeight, columnGap, rowGap, selectionMode, selectedIds,
    accessibleName, onSelectedIdsChanged])
  useLayoutEffect(() => grid.current?.syncFocus(), [frame, items])
  const selected = new Set(selectedIds)
  return (
    <div ref={host} className={['material-grid-view', className].filter(Boolean).join(' ')}
      style={{ height: 320, ...style }}>
      <div>
        {items.slice(frame.start, frame.end).map((item, offset) => {
          const index = frame.start + offset
          const chosen = selected.has(item.id)
          return (
            <div key={item.id} id={frame.prefix + index} role="option" data-index={index}
              aria-selected={chosen} aria-label={item.label} aria-posinset={index + 1} aria-setsize={items.length}>
              {renderItem ? renderItem(item, index, chosen) : item.label}
            </div>
          )
        })}
      </div>
    </div>
  )
}
