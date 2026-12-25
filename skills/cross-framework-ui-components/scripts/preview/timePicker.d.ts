export interface TimeValue { hour: number, minute: number }

export interface PickerOptions extends TimeValue {
  variant: 'scroll' | 'dial' | 'input'
  format: 'twelve_hour' | 'twenty_four_hour'
  orientation: 'horizontal' | 'vertical'
  disabled: boolean
  accessibleName: string
  onTimeChanged?: (time: TimeValue) => void
  onValidityChanged?: (valid: boolean) => void
}

export function mountTimePicker(host: HTMLElement): {
  wheels: HTMLElement[]
  select(unit: 0 | 1, value: number): void
  update(props: PickerOptions): void
  destroy(): void
}
