import styles from './Badge.module.css'

export interface BadgeProps {
  variant?: 'small' | 'large'
  label?: string
}

const characters = new Intl.Segmenter()

export function Badge({ variant = 'small', label = '8' }: BadgeProps) {
  const text = Number(label) > 999 ? '999+' : label
  const large = variant === 'large' && text !== '' && [...characters.segment(text)].length <= 4
  return (
    <span className={styles.badge} data-variant={large ? 'large' : 'small'} aria-hidden="true">
      {large && text}
    </span>
  )
}
