import { useLayoutEffect, useRef } from 'react'
import calendarIcon from '../../../../skills/cross-framework-ui-components/assets/icons/calendar.svg'
import editIcon from '../../../../skills/cross-framework-ui-components/assets/icons/edit.svg'
import { mountDatePicker, type DateOptions } from '../../../../skills/cross-framework-ui-components/scripts/preview/datePicker'
import '../../../../skills/cross-framework-ui-components/scripts/preview/date-picker.css'

export interface DatePickerProps extends Partial<Omit<DateOptions, 'onChange'>> {
  onSelectedDateChanged?: (event: { selectedDate: string }) => void
}

export function DatePicker({
  variant = 'docked', label = 'Date', today = '', selectedDate = '', disabled = false, onSelectedDateChanged,
}: DatePickerProps) {
  const host = useRef<HTMLDivElement>(null)
  const picker = useRef<ReturnType<typeof mountDatePicker> | null>(null)
  useLayoutEffect(() => {
    const mounted = mountDatePicker(host.current!, calendarIcon, editIcon)
    picker.current = mounted
    return () => mounted.destroy()
  }, [])
  useLayoutEffect(() => {
    picker.current?.update({ variant, label, today, selectedDate, disabled,
      onChange: date => onSelectedDateChanged?.({ selectedDate: date }) })
  }, [variant, label, today, selectedDate, disabled, onSelectedDateChanged])

  return <div ref={host} style={{ width: 'min(100%, 240px)' }} />
}
