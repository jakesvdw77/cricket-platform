import { useCallback, useEffect, useRef, useState } from 'react'
import { Box, ButtonBase } from '@mui/material'
import { alpha } from '@mui/material/styles'
import type { HubNavItem } from './hubNav'
import { HUB } from './hubStyle'
import { blackAlpha } from '../../../brandTokens'
import { PulseDot } from '../../../components/RecordCard/RecordCard'

// Phone only: a parent's sub menu as a horizontally scrollable row under the title. Real buttons, the open page has
// aria-current="page", a Soon item is dashed and muted. Scrolls the selected pill into view on mount and on change.
// A pill may carry a small count badge and the pulsing live dot (the Matches pills).
export type HubPillItem = HubNavItem & { count?: number; live?: boolean }

// Owner, 2026-12-07 (docs/mockups/hub-tabs-and-filters-round1-mockup.html, Option 1): two looks, no pills.
//  - 'tabs' (level 1, the default): plain text tabs, a gold underline on the open one, 44 px high.
//  - 'segmented' (level 2, the default when `compact`): ONE connected segmented control, 32 px high with a 44 px touch target, counts in
//    muted text inside each segment, the open segment gold filled.
export interface HubPillStripProps {
  label: string
  items: HubPillItem[]
  selectedId?: string
  onSelect: (item: HubNavItem) => void
  // The slim filter row of the stats and list pages: no bar behind it and no rule under it. Draws the segmented look unless `variant` says otherwise.
  compact?: boolean
  variant?: 'tabs' | 'segmented'
}

export function HubPillStrip({ label, items, selectedId, onSelect, compact = false, variant }: HubPillStripProps) {
  const segmented = (variant ?? (compact ? 'segmented' : 'tabs')) === 'segmented'
  const listRef = useRef<HTMLDivElement>(null)
  // A fade on the right edge while more items are scrolled out of sight, so a cut item reads as "scroll", not as clipped.
  const [moreRight, setMoreRight] = useState(false)
  const measure = useCallback(() => {
    const list = listRef.current
    if (list) setMoreRight(list.scrollLeft + list.clientWidth < list.scrollWidth - 2)
  }, [])

  useEffect(() => {
    const list = listRef.current
    const selected = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!list || !selected) return
    // Scroll the strip itself (not the page) so the selected item is centred where it can be.
    list.scrollLeft = selected.offsetLeft - (list.clientWidth - selected.offsetWidth) / 2
    measure()
  }, [selectedId, measure])

  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [measure, items.length])

  const fade = moreRight ? { maskImage: 'linear-gradient(to right, black calc(100% - 28px), transparent)', WebkitMaskImage: 'linear-gradient(to right, black calc(100% - 28px), transparent)' } : {}
  const buttons = items.map((item) => {
    const selected = item.id === selectedId
    const dashed = Boolean(item.soon) && !selected
    return (
      <ButtonBase
        key={item.id}
        onClick={() => onSelect(item)}
        aria-current={selected ? 'page' : undefined}
        sx={
          segmented
            ? {
                position: 'relative',
                flex: '1 0 auto',
                height: 32,
                px: 1.5,
                gap: 0.75,
                fontFamily: 'inherit',
                fontWeight: 600,
                fontSize: 14,
                whiteSpace: 'nowrap',
                borderStyle: dashed ? 'dashed' : 'solid',
                borderWidth: '0 0 0 1px',
                borderColor: HUB.line,
                '&:first-of-type': { borderLeftWidth: 0 },
                color: selected ? HUB.ink : dashed ? HUB.muted : HUB.cream,
                bgcolor: selected ? HUB.gold : 'transparent',
                '&::after': { content: '""', position: 'absolute', left: 0, right: 0, top: -6, bottom: -6 },
                '&:hover': { bgcolor: selected ? HUB.gold : alpha(HUB.gold, 0.12) },
                '&.Mui-focusVisible': { outline: `2px solid ${HUB.cream}`, outlineOffset: -2 },
              }
            : {
                flex: 'none',
                minHeight: 44,
                px: 0,
                fontFamily: 'inherit',
                fontWeight: 600,
                fontSize: 16,
                whiteSpace: 'nowrap',
                borderStyle: dashed ? 'dashed' : 'solid',
                borderWidth: '0 0 3px',
                borderColor: selected ? HUB.gold : dashed ? HUB.line : 'transparent',
                color: selected ? HUB.cream : HUB.muted,
                '&:hover': { color: HUB.cream },
                '&.Mui-focusVisible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 },
              }
        }
      >
        {item.live && <PulseDot />}
        {item.live && <Box component="span" sx={{ width: 6 }} />}
        {item.label}
        {item.count !== undefined && (
          <Box
            component="span"
            data-testid="pill-count"
            sx={{ ml: 0.75, fontSize: 12, fontWeight: 500, lineHeight: 1, color: selected && segmented ? alpha(HUB.ink, 0.7) : HUB.muted }}
          >
            {item.count}
          </Box>
        )}
      </ButtonBase>
    )
  })

  return (
    <Box component="nav" aria-label={label} sx={{ minWidth: 0, maxWidth: '100%' }}>
      <Box
        ref={listRef}
        onScroll={measure}
        sx={{
          position: 'relative',
          display: 'flex',
          minWidth: 0,
          maxWidth: '100%',
          WebkitOverflowScrolling: 'touch',
          overscrollBehaviorX: 'contain',
          ...fade,
          overflowX: 'auto',
          scrollbarWidth: 'none',
          '&::-webkit-scrollbar': { display: 'none' },
          ...(segmented
            ? { py: '6px' }
            : { gap: 2.75, borderBottom: `1px solid ${HUB.lineSoft}`, ...(compact ? { px: 0 } : { px: 2, bgcolor: blackAlpha(0.2) }) }),
        }}
      >
        {segmented ? (
          <Box sx={{ display: 'flex', width: { xs: '100%', md: 'fit-content' }, minWidth: 'max-content', border: `1px solid ${HUB.line}`, borderRadius: '6px', overflow: 'hidden', bgcolor: blackAlpha(0.28) }}>{buttons}</Box>
        ) : (
          buttons
        )}
      </Box>
    </Box>
  )
}
