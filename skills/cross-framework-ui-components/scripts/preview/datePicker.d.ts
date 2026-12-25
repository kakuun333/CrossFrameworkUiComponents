export interface DateOptions {
  variant: 'docked' | 'modal' | 'modal_input'
  selectedDate: string
  today: string
  label: string
  disabled: boolean
  onChange: (date: string) => void
}
export function mountDatePicker(host: HTMLElement, calendarIcon: string, editIcon: string): {
  update(options: DateOptions): void
  destroy(): void
}
