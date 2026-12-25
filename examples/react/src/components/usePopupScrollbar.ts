import { useLayoutEffect, type RefObject } from 'react'
import { mountPopupScrollbar } from '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar'
import '../../../../skills/cross-framework-ui-components/scripts/preview/scrollbar.css'

export function usePopupScrollbar(viewport: RefObject<HTMLElement | null>, open: boolean) {
  useLayoutEffect(() => {
    if (!open || !viewport.current) return
    return mountPopupScrollbar(viewport.current).destroy
  }, [viewport, open])
}
