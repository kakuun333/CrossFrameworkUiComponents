import { useEffect, useRef, useState } from 'react'
import { ButtonGroup } from './components/ButtonGroup'
import { IconButton } from './components/IconButton'
import { GridView } from './components/GridView'
import { LoadingIndicator } from './components/LoadingIndicator'
import refreshIcon from '../../../skills/cross-framework-ui-components/assets/icons/refresh.svg'
import { Carousel } from './components/Carousel'
import styles from './SettingsPanel.module.css'
import alpine from '../../../skills/cross-framework-ui-components/assets/components/layout/carousel/alpine.svg'
import dunes from '../../../skills/cross-framework-ui-components/assets/components/layout/carousel/dunes.svg'
import coast from '../../../skills/cross-framework-ui-components/assets/components/layout/carousel/coast.svg'
import night from '../../../skills/cross-framework-ui-components/assets/components/layout/carousel/night.svg'
import summit from '../../../skills/cross-framework-ui-components/assets/components/layout/carousel/summit.svg'

const covers = [
  { source: alpine, label: 'Alpine lake', aspectRatio: 1.5, altText: 'Pines beside a blue mountain lake' },
  { source: dunes, label: 'Dune sea', aspectRatio: 0.8, altText: 'A red sun above windswept dunes' },
  { source: coast, label: 'Sea cliffs', aspectRatio: 1.77, altText: 'A lighthouse on a rocky coast' },
  { source: night, label: 'Northern lights', aspectRatio: 0.65, altText: 'Green aurora over the fjord' },
  { source: summit, label: 'First light', aspectRatio: 1.15, altText: 'Sunrise on snow-covered peaks' },
]
const layouts = [
  ['multi_browse', 'Multi-browse'],
  ['uncontained', 'Uncontained'],
  ['uncontained_multi_aspect_ratio', 'Uncontained · Mixed ratios'],
  ['hero', 'Hero'],
  ['center_aligned_hero', 'Center-aligned hero'],
  ['full_screen', 'Full-screen'],
] as const

export function CoverGrid({ selected, onSelection }: { selected: string[], onSelection: (ids: string[]) => void }) {
  const [items] = useState(() => Array.from({ length: 10000 }, (_, i) => ({
    id: 'cover-' + i, label: 'Cover ' + (i + 1), source: covers[i % covers.length].source,
  })))
  return (
    <>
      <p aria-live="polite" className={styles.coverCount}>{selected.length} selected</p>
      <GridView items={items} selectionMode="multiple" selectedIds={selected}
        accessibleName="Covers" itemHeight={112} style={{ height: 240 }}
        onSelectedIdsChanged={({ selectedIds }) => onSelection(selectedIds)}
        renderItem={item => <div className={styles.coverTile}><img src={item.source} alt="" />{item.label}</div>} />
    </>
  )
}

export function CoverGallery({ onRefreshed }: { onRefreshed: (ok: boolean) => void }) {
  const [images, setImages] = useState(covers)
  const [refreshing, setRefreshing] = useState(false)
  const pending = useRef<AbortController | null>(null)
  const pullStart = useRef(0)
  useEffect(() => () => pending.current?.abort(), [])
  async function refresh() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setRefreshing(true)
    try {
      // Reload the local artwork. Keep the current gallery intact on failure.
      const updated = await Promise.all(covers.map(async cover => {
        const response = await fetch(cover.source, { cache: 'reload', signal: controller.signal })
        if (!response.ok) throw new Error('Cover unavailable')
        const image = new Image()
        image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(await response.text())
        await image.decode()
        return { ...cover, source: image.src }
      }))
      if (controller.signal.aborted) return
      setImages(updated)
      onRefreshed(true)
    } catch {
      if (!controller.signal.aborted) onRefreshed(false)
    } finally {
      if (!controller.signal.aborted) setRefreshing(false)
      controller.abort()
      pending.current = null
    }
  }
  const [choice, setChoice] = useState(0)
  const [index, setIndex] = useState(1)
  const [layout, title] = layouts[choice]
  return (
    <section aria-label="Profile covers" style={{ width: '100%' }}>
      <div className={styles.galleryHeader}>
        <h2 onPointerDown={event => {
          if (event.button !== 0 || !event.isPrimary) return
          pullStart.current = event.clientY
          event.currentTarget.setPointerCapture(event.pointerId)
        }} onPointerUp={event => {
          if (event.currentTarget.hasPointerCapture(event.pointerId) && event.clientY - pullStart.current >= 56) {
            void refresh()
          }
        }}>{title}</h2>
        <IconButton icon={refreshIcon} label="Refresh covers" color="standard" disabled={refreshing}
          onActivated={refresh} />
        <div style={{ width: 288 }}>
          <ButtonGroup accessibleName="Cover layout" selectionMode="none"
            items={[{ id: 'previous', label: 'Previous layout' }, { id: 'next', label: 'Next layout' }]}
            onItemActivated={({ itemId }) => setChoice(
              (choice + (itemId === 'next' ? 1 : layouts.length - 1)) % layouts.length
            )} />
        </div>
      </div>
      <div className={styles.covers}>
        <Carousel items={images} layout={layout} height={layout === 'full_screen' ? 260 : 200}
          accessibleName="Profile covers" currentIndex={index}
          onCurrentIndexChanged={({ currentIndex }) => setIndex(currentIndex)} />
        <LoadingIndicator variant="contained" active={refreshing} accessibleName="Refreshing covers" />
      </div>
    </section>
  )
}
