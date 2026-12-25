function ripple(button: HTMLElement, x?: number, y?: number) {
  if (button.matches(':disabled') || button.ariaDisabled === 'true' || button.closest('[inert]') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const wave = button.querySelector('i')!
  const box = wave.parentElement!.getBoundingClientRect()
  // Keep the hit point in local coordinates even while the surface scales.
  wave.style.left = x == null ? '50%' : Math.max(0, Math.min(100, (x - box.left) * 100 / box.width)) + '%'
  wave.style.top = y == null ? '50%' : Math.max(0, Math.min(100, (y - box.top) * 100 / box.height)) + '%'
  wave.getAnimations().forEach(animation => animation.cancel())
  wave.animate({
    scale: [0, 1], opacity: [0.14, 0.14, 0],
  }, { duration: 320, easing: 'ease-out' })
}

export const pressFeedback = {
  onPointerDown(event: React.PointerEvent<HTMLElement>) {
    if (event.button === 0) ripple(event.currentTarget, event.clientX, event.clientY)
  },
  onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) ripple(event.currentTarget)
  },
}
