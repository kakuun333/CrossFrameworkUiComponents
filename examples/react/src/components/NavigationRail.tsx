import { pressFeedback } from './pressFeedback'
import home from '../../../../skills/cross-framework-ui-components/assets/icons/home.svg'
import menu from '../../../../skills/cross-framework-ui-components/assets/icons/menu.svg'
import profile from '../../../../skills/cross-framework-ui-components/assets/icons/person.svg'
import audio from '../../../../skills/cross-framework-ui-components/assets/icons/volume.svg'
import demos from '../../../../skills/cross-framework-ui-components/assets/icons/widgets.svg'
import more from '../../../../skills/cross-framework-ui-components/assets/icons/options-horizontal.svg'
import { Badge, type BadgeProps } from './Badge'
import styles from './NavigationRail.module.css'

export interface NavigationDestination {
  id: string
  label: string
  icon: string
  disabled?: boolean
  badge?: BadgeProps & { description: string }
}

export interface NavigationRailProps {
  destinations?: readonly NavigationDestination[]
  selectedId?: string
  expanded?: boolean
  accessibleName?: string
  onSelectedIdChanged?: (request: { selectedId: string }) => void
  onExpandedChanged?: (request: { expanded: boolean }) => void
}

const defaults: NavigationDestination[] = [
  { id: 'home', label: 'Home', icon: home, badge: { variant: 'small', description: 'New activity' } },
  { id: 'profile', label: 'Profile', icon: profile,
    badge: { variant: 'large', label: '8', description: '8 notifications' } },
  { id: 'audio', label: 'Audio', icon: audio,
    badge: { variant: 'large', label: '999+', description: 'Over 999 notifications' } },
  { id: 'demos', label: 'Demos', icon: demos },
  { id: 'more', label: 'More', icon: more, disabled: true },
]

function Icon({ source }: { source: string }) {
  return <span aria-hidden="true" className={styles.icon} style={{ maskImage: `url("${source}")` }} />
}

export function NavigationRail({
  destinations = defaults, selectedId = 'home', expanded = false, accessibleName = 'Main navigation',
  onSelectedIdChanged, onExpandedChanged,
}: NavigationRailProps) {
  return (
    <nav className={styles.rail} aria-label={accessibleName} data-expanded={expanded}>
      <button type="button" {...pressFeedback} className={styles.menu} aria-expanded={expanded}
        aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'}
        onClick={() => onExpandedChanged?.({ expanded: !expanded })}>
        <span className={styles.pill} aria-hidden="true"><i /></span>
        <Icon source={menu} />
      </button>
      <div className={styles.items}>
        {destinations.map(({ id, icon, label, disabled, badge }) => (
          <button type="button" {...pressFeedback} key={id} disabled={disabled} className={styles.item}
            aria-current={id === selectedId ? 'page' : undefined}
            aria-description={badge?.description}
            onClick={() => {
              if (id !== selectedId) onSelectedIdChanged?.({ selectedId: id })
            }}>
            <span className={styles.pill} aria-hidden="true"><i /></span>
            <Icon source={icon} />
            <span className={styles.label}>{label}</span>
            <span className={styles.inlineLabel} aria-hidden="true">{label}</span>
            {badge && <Badge variant={badge.variant} label={badge.label} />}
          </button>
        ))}
      </div>
    </nav>
  )
}
