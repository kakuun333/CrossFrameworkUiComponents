import type { KeyboardEvent } from 'react'

export function outside(dialog: HTMLDialogElement, x: number, y: number) {
  const box = dialog.getBoundingClientRect()
  return x < box.left || x >= box.right || y < box.top || y >= box.bottom
}

export function containTab(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return
  const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(
    'button, input, select, textarea, a[href], [tabindex], [contenteditable="true"]',
  )).filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length)
  const first = stops[0]
  const last = stops[stops.length - 1]
  if (document.activeElement === (event.shiftKey ? first : last)) {
    event.preventDefault()
    ;(event.shiftKey ? last : first).focus()
  }
}
