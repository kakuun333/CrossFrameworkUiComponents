import { createRoot } from 'react-dom/client'
import { Card, type CardProps } from '../src/components/Card'
import { Carousel, type CarouselProps } from '../src/components/Carousel'
import { Button, type ButtonProps } from '../src/components/Button'
import { ButtonGroup, type ButtonGroupProps } from '../src/components/ButtonGroup'
import { ExtendedFab, type ExtendedFabProps } from '../src/components/ExtendedFab'
import { DatePicker, type DatePickerProps } from '../src/components/DatePicker'
import { ProgressIndicator, type ProgressIndicatorProps } from '../src/components/ProgressIndicator'
import { FabMenu, type FabMenuProps } from '../src/components/FabMenu'
import { Lists, type ListsProps } from '../src/components/Lists'
import { GridView, type GridViewProps } from '../src/components/GridView'
import { Divider, type DividerProps } from '../src/components/Divider'
import { LoadingIndicator, type LoadingIndicatorProps } from '../src/components/LoadingIndicator'
import { IconButton, type IconButtonProps } from '../src/components/IconButton'
import { FloatingActionButton, type FloatingActionButtonProps } from '../src/components/FloatingActionButton'
import { Checkbox, type CheckboxProps } from '../src/components/Checkbox'
import { RadioButton, type RadioButtonProps } from '../src/components/RadioButton'
import { NavigationRail, type NavigationRailProps } from '../src/components/NavigationRail'
import { Slider, type SliderProps } from '../src/components/Slider'
import { Snackbar, type SnackbarProps } from '../src/components/Snackbar'
import { ScrollField, type ScrollFieldProps } from '../src/components/ScrollField'
import { ExposedDropdownMenu, type ExposedDropdownMenuProps } from '../src/components/ExposedDropdownMenu'
import { Search, type SearchProps } from '../src/components/Search'
import { SplitButton, type SplitButtonProps } from '../src/components/SplitButton'
import { Switch, type SwitchProps } from '../src/components/Switch'
import { Image, type ImageProps } from '../src/components/Image'
import { TextField, type TextFieldProps } from '../src/components/TextField'
import { VerticalMenuButton, type VerticalMenuProps } from '../src/components/VerticalMenu'

const container = document.createElement('div')
document.body.replaceChildren(container)
const root = createRoot(container)
let instance = 0

export function renderProgressExamples() {
  root.render(
    <main style={{ display: 'grid', gap: 20, padding: 32, color: 'var(--color-on-surface)',
      background: 'var(--color-surface)', font: '500 14px/20px Inter, sans-serif' }}>
      <strong style={{ fontSize: 22, lineHeight: '28px' }}>Progress indicators</strong>
      {[false, true].map(indeterminate => (
        <Card key={String(indeterminate)} variant="elevated" padding={24} gap={20}>
          <strong style={{ fontSize: 16 }}>{indeterminate ? 'Indeterminate' : 'Determinate · 65%'}</strong>
          {[false, true].map(wavy => (
            <div key={String(wavy)} style={{ display: 'grid', gridTemplateColumns: '80px 240px 48px',
              gap: 32, alignItems: 'center', justifyItems: 'center', minHeight: 48 }}>
              <span style={{ justifySelf: 'start' }}>{wavy ? 'Wavy' : 'Standard'}</span>
              <ProgressIndicator wavy={wavy} indeterminate={indeterminate} />
              <ProgressIndicator variant="circular" wavy={wavy} indeterminate={indeterminate} />
            </div>
          ))}
        </Card>
      ))}
    </main>
  )
}

export function renderExtendedFabExamples() {
  const variants = ['small', 'medium', 'large'] as const
  root.render(
    <main style={{ display: 'grid', gridTemplateColumns: '100px 280px 108px', gap: '28px 24px',
      padding: 36, alignItems: 'center', justifyItems: 'center', background: 'var(--color-surface)',
      color: 'var(--color-on-surface-variant)', font: '500 14px/20px Inter, sans-serif' }}>
      <strong>Extended FAB</strong><span>Expanded</span><span>Collapsed</span>
      {variants.map(variant => (
        <div key={variant} style={{ display: 'contents' }}>
          <span style={{ textTransform: 'capitalize' }}>{variant}</span>
          <ExtendedFab variant={variant} />
          <ExtendedFab variant={variant} expanded={false} />
        </div>
      ))}
    </main>
  )
}

export function renderSplitButtonExamples() {
  const sizes = ['extra_small', 'small', 'medium', 'large', 'extra_large'] as const
  const colors = ['filled', 'tonal', 'elevated', 'outlined', 'filled'] as const
  root.render(
    <main style={{ display: 'grid', gridTemplateColumns: '80px 352px 352px', gap: 20,
      alignItems: 'center', justifyItems: 'start', padding: 32, background: 'var(--color-surface)',
      color: 'var(--color-on-surface-variant)', font: '500 14px/20px Inter, sans-serif' }}>
      <strong>Size</strong><strong>Enabled</strong><strong>Disabled</strong>
      {sizes.map((size, index) => (
        <div key={size} style={{ display: 'contents' }}>
          <span>{['XS', 'S', 'M', 'L', 'XL'][index]}</span>
          <SplitButton size={size} color={colors[index]} />
          <SplitButton size={size} color={colors[index]} disabled />
        </div>
      ))}
    </main>
  )
}

// Render all combinations together so their spacing and contrast can be compared.
export function renderMaterialExamples() {
  const cards = ['elevated', 'filled', 'outlined'] as const
  const colors = ['elevated', 'filled', 'tonal', 'outlined', 'text'] as const
  root.render(
    <main style={{ display: 'flex', gap: 24, padding: 32, background: 'var(--color-surface)',
      color: 'var(--color-on-surface)', font: '500 14px/20px Inter, sans-serif' }}>
      {cards.map((variant, index) => (
        <Card key={variant} variant={variant} padding={24} gap={16}>
          <div style={{ textTransform: 'capitalize', color: 'var(--color-on-surface-variant)' }}>{variant} card</div>
          <strong style={{ fontSize: 20, lineHeight: '28px' }}>
            {['Default', 'Toggle · Off', 'Toggle · On'][index]}
          </strong>
          {colors.map(color => (
            <Button key={color} label={color[0].toUpperCase() + color.slice(1)}
              variant={index ? 'toggle' : 'default'} selected={index === 2} color={color} />
          ))}
        </Card>
      ))}
    </main>,
  )
}

export const events: Array<string | { selectedDate: string } | { selectedIds: string[] } | { currentIndex: number } | { itemId: string } | { selectedId: string } | { expanded: boolean } | { startValue: number, endValue: number } | { checked: boolean } | { selected: boolean } | { value: string | number }> = []

type Cases =
  | ['Carousel', CarouselProps]
  | ['Card', CardProps]
  | ['Image', ImageProps]
  | ['Button', ButtonProps]
  | ['ButtonGroup', ButtonGroupProps]
  | ['ExtendedFab', ExtendedFabProps]
  | ['ProgressIndicator', ProgressIndicatorProps]
  | ['FabMenu', FabMenuProps]
  | ['Lists', ListsProps]
  | ['GridView', GridViewProps]
  | ['Divider', DividerProps]
  | ['LoadingIndicator', LoadingIndicatorProps]
  | ['IconButton', IconButtonProps]
  | ['FloatingActionButton', FloatingActionButtonProps]
  | ['Checkbox', CheckboxProps]
  | ['RadioButton', RadioButtonProps]
  | ['NavigationRail', NavigationRailProps]
  | ['Slider', SliderProps]
  | ['Snackbar', SnackbarProps]
  | ['ScrollField', ScrollFieldProps]
  | ['DatePicker', DatePickerProps]
  | ['ExposedDropdownMenu', ExposedDropdownMenuProps]
  | ['Search', SearchProps]
  | ['SplitButton', SplitButtonProps]
  | ['Switch', SwitchProps]
  | ['TextField', TextFieldProps]
  | ['VerticalMenu', VerticalMenuProps]

export function renderCase(...args: [...Cases, boolean]) {
  const [name, props, fresh] = args
  events.length = 0
  if (fresh) instance++
  if (name === 'Carousel') {
    root.render(<Carousel key={instance} {...props} onCurrentIndexChanged={event => events.push(event)} />)
  } else if (name === 'FloatingActionButton') {
    root.render(<FloatingActionButton key={instance} {...props} onActivated={() => events.push('activated')} />)
  } else if (name === 'DatePicker') {
    root.render(<DatePicker key={instance} {...props} onSelectedDateChanged={event => events.push(event)} />)
  } else if (name === 'ProgressIndicator') {
    root.render(<ProgressIndicator key={instance} {...props} />)
  } else if (name === 'ExtendedFab') {
    root.render(<ExtendedFab key={instance} {...props} onActivated={() => events.push('activated')} />)
  } else if (name === 'ButtonGroup') {
    root.render(<ButtonGroup key={instance} {...props}
      onSelectedIdsChanged={event => events.push(event)} onItemActivated={event => events.push(event)} />)
  } else if (name === 'FabMenu') {
    root.render(<FabMenu key={instance} {...props} onExpandedChanged={event => events.push(event)}
      onItemActivated={event => events.push(event)} />)
  } else if (name === 'Divider') {
    root.render(<div key={instance} style={{ width: 240, height: 120 }}><Divider {...props} /></div>)
  } else if (name === 'Lists') {
    root.render(<div key={instance} style={{ minHeight: 56 }}>
      <Lists {...props} onItemActivated={event => events.push(event)}
        onItemReordered={event => events.push(event)}
        onActionActivated={({ itemId }) => events.push('action-' + itemId)} />
    </div>)
  } else if (name === 'GridView') {
    root.render(<GridView key={instance} {...props} onSelectedIdsChanged={event => events.push(event)} />)
  } else if (name === 'LoadingIndicator') {
    root.render(<div key={instance} style={{ minHeight: 48 }}><LoadingIndicator {...props} /></div>)
  } else if (name === 'IconButton') {
    root.render(<IconButton key={instance} {...props} onActivated={() => events.push('activated')}
      onSelectedChanged={event => events.push(event)} />)
  } else if (name === 'ExposedDropdownMenu') {
    root.render(<div style={{ padding: 24 }}>
      <ExposedDropdownMenu key={instance} {...props} onSelectedIdChanged={event => events.push(event)} />
    </div>)
  } else if (name === 'VerticalMenu') {
    root.render(<VerticalMenuButton key={instance} {...props}
      onItemActivated={event => events.push(event)} onDismissed={() => events.push('dismissed')} />)
  } else if (name === 'NavigationRail') {
    root.render(<NavigationRail key={instance} {...props}
      onSelectedIdChanged={event => events.push(event)}
      onExpandedChanged={event => events.push(event)} />)
  } else if (name === 'SplitButton') {
    root.render(<SplitButton key={instance} {...props} onActivated={() => events.push('activated')}
      onItemActivated={event => events.push(event)} />)
  } else if (name === 'Search') {
    root.render(<Search key={instance} {...props} onSubmitted={({ query }) => events.push(query)} />)
  } else if (name === 'ScrollField') {
    root.render(<ScrollField key={instance} {...props} onValueChanged={event => events.push(event)} />)
  } else if (name === 'Snackbar') {
    root.render(<Snackbar key={instance} {...props} onActionActivated={() => events.push('action')}
      onDismissed={() => events.push('dismissed')} />)
  } else if (name === 'Slider') {
    root.render(<Slider key={instance} {...props}
      onValueChanged={event => events.push(event)}
      onRangeChanged={event => events.push(event)} />)
  } else if (name === 'RadioButton') {
    root.render(<RadioButton key={instance} {...props} onSelectedChanged={event => events.push(event)} />)
  } else if (name === 'Card') {
    root.render(<Card key={instance} {...props}><span>a</span><span>b</span></Card>)
  } else if (name === 'Image') {
    root.render(<Image key={instance} {...props} />)
  } else if (name === 'TextField') {
    root.render(<TextField key={instance} {...props} onValueChanged={event => events.push(event)} />)
  } else if (name === 'Checkbox') {
    root.render(<Checkbox key={instance} {...props} onCheckedChanged={event => events.push(event)} />)
  } else if (name === 'Switch') {
    root.render(<Switch key={instance} {...props} onCheckedChanged={event => events.push(event)} />)
  } else {
    root.render(<Button key={instance} {...props} onActivated={() => events.push('activated')}
      onSelectedChanged={event => events.push(event)} />)
  }
}
