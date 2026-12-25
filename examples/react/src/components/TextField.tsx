import { useId } from 'react'
import styles from './TextField.module.css'

export interface TextFieldProps {
  value?: string
  label?: string
  variant?: 'outlined' | 'filled'
  placeholder?: string
  supportingText?: string
  errorText?: string
  readOnly?: boolean
  disabled?: boolean
  inputProps?: Omit<React.ComponentPropsWithRef<'input'>, 'value' | 'onChange' | 'id' | 'type' | 'disabled' | 'readOnly'>
  onValueChanged?: (request: { value: string }) => void
}

export function TextField({
  value = '',
  label = 'Label',
  variant = 'outlined',
  placeholder = '',
  supportingText = '',
  errorText = '',
  readOnly = false,
  disabled = false,
  inputProps,
  onValueChanged,
}: TextFieldProps) {
  const id = useId()
  const message = errorText || supportingText

  return (
    <div className={styles.field} data-variant={variant} data-disabled={disabled}>
      <input
        {...inputProps}
        id={id}
        type="text"
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={!!errorText}
        aria-describedby={message ? id + '-message' : undefined}
        onChange={event => {
          if (!disabled && !readOnly) onValueChanged?.({ value: event.currentTarget.value })
        }}
      />
      <label htmlFor={id} data-floating={value !== ''}>{label}</label>
      {variant === 'outlined' && (
        <fieldset aria-hidden="true">
          <legend>{label}</legend>
        </fieldset>
      )}
      {message && <div id={id + '-message'} className={styles.message}>{message}</div>}
    </div>
  )
}
