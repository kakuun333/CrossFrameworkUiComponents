import { useLayoutEffect, useRef } from 'react'
import dragHandle from '../../../../skills/cross-framework-ui-components/assets/icons/drag-handle.svg'
import { mountListReorder, type ListMove } from '../../../../skills/cross-framework-ui-components/scripts/preview/listReorder'
import { IconButton } from './IconButton'
import { pressFeedback } from './pressFeedback'
import './motion.css'
import '../../../../skills/cross-framework-ui-components/scripts/preview/lists.css'

export interface ListEntry {
  id: string
  headline: string
  overline?: string
  supportingText?: string
  leadingIcon?: string
  trailingText?: string
  actionIcon?: string
  actionLabel?: string
  disabled?: boolean
}

export interface ListsProps {
  items: readonly ListEntry[]
  variant?: 'standard' | 'segmented'
  selectedId?: string
  accessibleName?: string
  reorderable?: boolean
  handleLabel?: string
  onItemReordered?: (event: ListMove) => void
  onItemActivated?: (event: { itemId: string }) => void
  onActionActivated?: (event: { itemId: string }) => void
}

export function Lists({
  items, variant = 'standard', selectedId = '', accessibleName = 'Tracks', onItemActivated, onActionActivated,
  reorderable = false, handleLabel = 'Reorder', onItemReordered,
}: ListsProps) {
  const list = useRef<HTMLUListElement>(null)
  const reorder = useRef<ReturnType<typeof mountListReorder> | null>(null)
  useLayoutEffect(() => {
    if (!reorderable) return
    const control = mountListReorder(list.current!)
    reorder.current = control
    return () => {
      control.destroy()
      reorder.current = null
    }
  }, [reorderable])
  useLayoutEffect(() => reorder.current?.update(onItemReordered))
  return (
    <ul ref={list} className="material-lists" data-variant={variant} aria-label={accessibleName}>
      {items.map(({ id, headline, overline, supportingText, leadingIcon, trailingText,
        actionIcon, actionLabel, disabled }) => (
        <li key={id} data-id={id} data-selected={selectedId === id} data-lines={1 + Number(!!overline) + Number(!!supportingText)}>
          <button type="button" className="list-body" disabled={disabled} aria-pressed={selectedId === id}
            {...pressFeedback} onClick={() => onItemActivated?.({ itemId: id })}>
            <i aria-hidden="true" />
            {leadingIcon && <span className="list-icon" aria-hidden="true"
              style={{ maskImage: 'url(' + JSON.stringify(leadingIcon) + ')' }} />}
            <span className="list-copy">
              {overline && <span className="list-overline">{overline}</span>}
              <span className="list-headline">{headline}</span>
              {supportingText && <span className="list-supporting">{supportingText}</span>}
            </span>
            {trailingText && <span className="list-trailing">{trailingText}</span>}
          </button>
          {actionIcon && actionLabel && <IconButton icon={actionIcon} label={actionLabel}
            color="standard" disabled={disabled} onActivated={() => onActionActivated?.({ itemId: id })} />}
          {reorderable && <button type="button" className="list-action list-handle" disabled={disabled}
            aria-label={handleLabel + ' ' + headline} aria-keyshortcuts="ArrowUp ArrowDown">
            <span className="list-icon" aria-hidden="true" style={{ maskImage: 'url(' + JSON.stringify(dragHandle) + ')' }} />
          </button>}
        </li>
      ))}
    </ul>
  )
}
