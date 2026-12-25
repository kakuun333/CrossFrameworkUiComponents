import { Button } from './Button'
import { nextSelection } from '../../../../skills/cross-framework-ui-components/scripts/preview/buttonGroup'
import './motion.css'
import '../../../../skills/cross-framework-ui-components/scripts/preview/button-group.css'

export interface ButtonGroupItem {
  id: string
  label: string
  disabled?: boolean
}

export interface ButtonGroupProps {
  items?: readonly ButtonGroupItem[]
  variant?: 'standard' | 'connected'
  size?: 'xs' | 's' | 'm' | 'l' | 'xl'
  selectionMode?: 'none' | 'single' | 'multiple'
  selectedIds?: readonly string[]
  selectionRequired?: boolean
  disabled?: boolean
  accessibleName?: string
  onSelectedIdsChanged?: (request: { selectedIds: string[] }) => void
  onItemActivated?: (event: { itemId: string }) => void
}

const alignment = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
]

export function ButtonGroup({
  items = alignment, variant = 'standard', size = 's', selectionMode = 'single', selectedIds = [],
  selectionRequired = false, disabled = false, accessibleName = 'Alignment',
  onSelectedIdsChanged, onItemActivated,
}: ButtonGroupProps) {
  function activate(id: string) {
    if (selectionMode === 'none') return onItemActivated?.({ itemId: id })
    const next = nextSelection(selectedIds, id, selectionMode, selectionRequired)
    if (next) onSelectedIdsChanged?.({ selectedIds: next })
  }

  return (
    <div className="material-button-group" role="group" aria-label={accessibleName}
      aria-disabled={disabled} data-size={size} data-variant={variant}>
      {items.map(item => (
        <Button key={item.id} label={item.label} disabled={disabled || item.disabled}
          variant={selectionMode === 'none' ? 'default' : 'toggle'} color="tonal"
          selected={selectedIds.includes(item.id)}
          onActivated={() => activate(item.id)} onSelectedChanged={() => activate(item.id)} />
      ))}
    </div>
  )
}
