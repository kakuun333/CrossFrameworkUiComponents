import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { mountTimePicker, type PickerOptions } from '../../../../skills/cross-framework-ui-components/scripts/preview/timePicker'
import '../../../../skills/cross-framework-ui-components/scripts/preview/time-picker.css'
import { ScrollField } from './ScrollField'

export type TimePickerProps = Partial<PickerOptions>

export function TimePicker({
  hour = 9, minute = 30, variant = 'scroll', format = 'twelve_hour', orientation = 'vertical',
  accessibleName = 'Select time', disabled = false, onTimeChanged, onValidityChanged,
}: TimePickerProps) {
  const host = useRef<HTMLDivElement>(null)
  const [picker, setPicker] = useState<ReturnType<typeof mountTimePicker>>()
  useLayoutEffect(() => {
    const view = mountTimePicker(host.current!)
    setPicker(view)
    return view.destroy
  }, [])
  useLayoutEffect(() => {
    picker?.update({ hour, minute, variant, format, orientation, accessibleName, disabled, onTimeChanged, onValidityChanged })
  })
  const twelve = format === 'twelve_hour'
  return (
    <div ref={host}>
      {picker && variant === 'scroll' && <>
        {createPortal(<ScrollField accessibleName="Hours" value={twelve ? hour % 12 || 12 : hour}
          minimum={twelve ? 1 : 0} maximum={twelve ? 12 : 23} minDigits={2} looping disabled={disabled}
          onValueChanged={({ value }) => picker.select(0, value)} />, picker.wheels[0])}
        {createPortal(<ScrollField accessibleName="Minutes" value={minute} minDigits={2} looping disabled={disabled}
          onValueChanged={({ value }) => picker.select(1, value)} />, picker.wheels[1])}
      </>}
    </div>
  )
}
