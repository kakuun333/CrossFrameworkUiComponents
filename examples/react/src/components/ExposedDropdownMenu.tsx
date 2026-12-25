import { useLayoutEffect, useRef, useState } from 'react'
import { TextField } from './TextField'
import { useMenuLayer, VerticalMenu, type VerticalMenuItem } from './VerticalMenu'
import menuStyles from './VerticalMenu.module.css'
import styles from './ExposedDropdownMenu.module.css'

export interface ExposedDropdownMenuProps {
  mode?: 'read_only' | 'editable'
  label?: string
  items?: readonly VerticalMenuItem[]
  selectedId?: string
  emptyText?: string
  disabled?: boolean
  onSelectedIdChanged?: (request: { selectedId: string }) => void
}

const defaults = [1, 2, 3].map(n => ({ id: 'item_' + n, label: 'Item ' + n }))

export function ExposedDropdownMenu({
  mode = 'read_only', label = 'Label', items = defaults, selectedId = 'item_2',
  emptyText = 'No matches', disabled = false, onSelectedIdChanged,
}: ExposedDropdownMenuProps) {
  const anchor = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const { phase, setPhase, open, popup, id } = useMenuLayer(anchor, disabled, true)
  const editable = mode === 'editable'
  const [draft, setDraft] = useState<string | null>(null)
  const [cursor, setCursor] = useState<string>()
  const previous = useRef({ mode, selectedId })
  const value = items.find(item => item.id === selectedId)?.label ?? ''
  const query = draft?.toLowerCase()
  const rows = query ? items.filter(item => item.label.toLowerCase().includes(query)) : items
  const enabled = rows.filter(item => !item.disabled)
  const active = enabled.find(item => item.id === (cursor ?? (query ? undefined : selectedId))) ?? enabled[0]
  const activeId = active && id + '-' + rows.indexOf(active)

  useLayoutEffect(() => {
    if (open && (previous.current.mode !== mode || previous.current.selectedId !== selectedId)) {
      setPhase('closing')
    }
    previous.current = { mode, selectedId }
  }, [mode, selectedId, open, setPhase])

  useLayoutEffect(() => {
    if (!open) {
      setDraft(null)
      setCursor(undefined)
    } else if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' })
    }
  }, [open, activeId, draft])

  function show() {
    setPhase('first')
    if (editable) input.current?.select()
  }

  function choose(next: string) {
    setPhase('closing')
    if (next !== selectedId) onSelectedIdChanged?.({ selectedId: next })
  }

  function navigate(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    const { key } = event
    if (key === 'Tab' || key === 'Escape') {
      if (!open) return
      setPhase('closing')
      if (key === 'Tab') return
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (!open) show()
      else if (active) {
        const index = enabled.indexOf(active) + (key === 'ArrowDown' ? 1 : -1)
        setCursor(enabled[(index + enabled.length) % enabled.length].id)
      }
    } else if (key === 'Enter' || (!editable && key === ' ')) {
      if (!event.repeat) {
        if (!open) show()
        else if (active) choose(active.id)
      }
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div ref={anchor} className={styles.anchor}>
      <TextField label={label} disabled={disabled} readOnly={!editable}
        value={open && editable ? draft ?? value : value}
        inputProps={{
          ref: input, role: 'combobox', autoComplete: 'off',
          'aria-expanded': open, 'aria-controls': open ? id : undefined,
          'aria-autocomplete': editable ? 'list' : 'none',
          'aria-activedescendant': open ? activeId : undefined,
          onKeyDown: navigate,
          onClick: () => {
            if (!open) show()
            else if (!editable) setPhase('closing')
          },
          onBlur: () => { if (open) setPhase('closing') },
        }}
        onValueChanged={({ value }) => {
          setDraft(value)
          setCursor(undefined)
          setPhase('first')
        }} />
      <button type="button" className={styles.arrow} aria-label={label} aria-expanded={open}
        tabIndex={-1} disabled={disabled} onMouseDown={event => event.preventDefault()}
        onClick={() => {
          input.current?.focus()
          if (open) setPhase('closing')
          else show()
        }} />
      {phase && (
        <div popover="manual" ref={popup} className={menuStyles.layer} inert={!open}>
          <VerticalMenu open={open} items={rows} accessibleName={label}
            listbox={{ id, selectedId, activeId: active?.id, emptyText }}
            onItemActivated={({ itemId }) => choose(itemId)} />
        </div>
      )}
    </div>
  )
}
