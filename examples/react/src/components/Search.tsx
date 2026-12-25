import { useId, useRef, useState } from 'react'
import magnifier from '../../../../skills/cross-framework-ui-components/assets/icons/search.svg'
import close from '../../../../skills/cross-framework-ui-components/assets/icons/close.svg'
import { pressFeedback } from './pressFeedback'
import { usePopupScrollbar } from './usePopupScrollbar'
import styles from './Search.module.css'

export interface SearchProps {
  variant?: 'bar' | 'app_bar'
  query?: string
  placeholder?: string
  suggestions?: readonly string[]
  showLeadingIcon?: boolean
  showScrim?: boolean
  trailingIcon?: string
  trailingLabel?: string
  emptyText?: string
  onQueryChanged?: (request: { query: string }) => void
  onSubmitted?: (request: { query: string }) => void
  onTrailingActivated?: () => void
}

const defaults = ['Profile name', 'Email', 'Notifications', 'Audio mode', 'Volume', 'Balance', 'Range']

function Icon({ source }: { source: string }) {
  return <span className={styles.icon} aria-hidden="true" style={{ maskImage: `url("${source}")` }} />
}

export function Search({
  variant = 'bar', query = '', placeholder = 'Search settings', suggestions = defaults,
  showLeadingIcon = true, showScrim = false, trailingIcon, trailingLabel = 'Search options', emptyText = 'No results',
  onQueryChanged, onSubmitted, onTrailingActivated,
}: SearchProps) {
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState(false)
  usePopupScrollbar(list, expanded)
  const [active, setActive] = useState<string>()
  const matches = suggestions.filter(label => label.toLowerCase().includes(query.toLowerCase()))
  const current = active === undefined ? -1 : matches.indexOf(active)

  function show(next: boolean) {
    setActive(undefined)
    setExpanded(next)
  }

  function submit(value: string) {
    if (!value) return
    show(false)
    onSubmitted?.({ query: value })
  }

  function move(delta: number) {
    setExpanded(true)
    if (!matches.length) return
    const next = current < 0 ? (delta > 0 ? 0 : matches.length - 1)
      : (current + delta + matches.length) % matches.length
    setActive(matches[next])
    requestAnimationFrame(() => list.current?.children[next]?.scrollIntoView({ block: 'nearest' }))
  }

  const trailing = trailingIcon && (
    <button type="button" {...pressFeedback} aria-label={trailingLabel} onClick={() => {
      show(false)
      onTrailingActivated?.()
    }}>
      <i aria-hidden="true" /><Icon source={trailingIcon} />
    </button>
  )

  return (
    <div role="search" aria-label={placeholder} className={styles.search} data-variant={variant}
      data-expanded={expanded} data-scrim={showScrim}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) show(false) }}
      onKeyDown={event => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape') {
          event.preventDefault()
          show(false)
        }
      }}>
      {showScrim && <div aria-hidden="true" className={styles.scrim} onPointerDown={() => show(false)} />}
      <div className={styles.field} data-inline={!!trailing && variant === 'bar'} onClick={event => {
        if (!(event.target as Element).closest('button')) {
          input.current?.focus()
          show(true)
        }
      }}>
        {showLeadingIcon && <Icon source={magnifier} />}
        <input ref={input} type="search" role="combobox" autoComplete="off" enterKeyHint="search"
          data-clear={!!query} aria-label={placeholder} placeholder={placeholder} value={query}
          aria-expanded={expanded} aria-controls={expanded ? listId : undefined} aria-autocomplete="list"
          aria-activedescendant={expanded && current >= 0 ? `${listId}-${current}` : undefined}
          onFocus={() => show(true)}
          onChange={event => {
            show(true)
            onQueryChanged?.({ query: event.target.value })
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              move(event.key === 'ArrowDown' ? 1 : -1)
            } else if (event.key === 'Enter') {
              event.preventDefault()
              if (!event.repeat) submit(matches[current] ?? query)
            }
          }}
        />
        <button type="button" className={styles.clear} disabled={!query} aria-hidden={!query}
          {...pressFeedback} aria-label="Clear search" onClick={() => {
          input.current?.focus()
          show(true)
          onQueryChanged?.({ query: '' })
        }}><i aria-hidden="true" /><Icon source={close} /></button>
        {variant === 'bar' && trailing}
      </div>
      {variant === 'app_bar' && trailing}
      <div className={styles.clip} inert={!expanded} aria-hidden={!expanded}>
        <div className={styles.results} id={listId} role="listbox" aria-label="Search suggestions"
          ref={list} onMouseDown={event => event.preventDefault()}>
          {matches.map((phrase, index) => (
            <div key={phrase} role="option" id={`${listId}-${index}`} aria-selected={current === index}
              {...pressFeedback} onClick={() => submit(phrase)}>
              <i aria-hidden="true" />
              <Icon source={magnifier} /><span>{phrase}</span>
            </div>
          ))}
          {!matches.length && <div role="status">{emptyText}</div>}
        </div>
      </div>
    </div>
  )
}
