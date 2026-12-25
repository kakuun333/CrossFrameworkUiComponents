import styles from './Divider.module.css'

export interface DividerProps {
  orientation?: 'horizontal' | 'vertical'
  insetStart?: number
  insetEnd?: number
  className?: string
}

export function Divider({ orientation = 'horizontal', insetStart = 0, insetEnd = 0, className }: DividerProps) {
  const start = Math.max(0, insetStart)
  const end = Math.max(0, insetEnd)
  return (
    <span className={[styles.divider, className].filter(Boolean).join(' ')}
      aria-hidden="true" data-orientation={orientation}>
      <span style={orientation === 'vertical'
        ? { insetBlockStart: start, insetBlockEnd: end }
        : { insetInlineStart: start, insetInlineEnd: end }} />
    </span>
  )
}
