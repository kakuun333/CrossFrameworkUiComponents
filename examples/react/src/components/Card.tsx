import type { ReactNode } from 'react'
import styles from './Card.module.css'

export interface CardProps {
  variant?: 'elevated' | 'filled' | 'outlined'
  backgroundColor?: string
  backgroundImage?: string
  cornerRadius?: number
  padding?: number
  gap?: number
  children?: ReactNode
}

export function Card({
  variant = 'elevated',
  backgroundColor,
  backgroundImage = '',
  cornerRadius = 12,
  padding = 16,
  gap = 12,
  children,
}: CardProps) {
  return (
    <div
      role="group"
      data-variant={variant}
      className={styles.surface}
      style={{
        backgroundColor,
        backgroundImage: backgroundImage ? `url(${JSON.stringify(backgroundImage)})` : undefined,
        borderRadius: cornerRadius,
        padding: variant === 'outlined' ? Math.max(0, padding - 1) : padding,
      }}
    >
      <div className={styles.body} style={{ gap }}>{children}</div>
    </div>
  )
}
