import { useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { Box, ButtonBase } from '@mui/material'
import { HUB } from './hubStyle'

// The Hub's tab row (plain text tabs, a gold underline on the open one; owner 2026-12-07) as a tablist (docs/specs/123, generalised for docs/specs/148): arrow keys wrap, roving tabindex, an optional count badge.
// `idPrefix` makes the tab and panel ids (`${idPrefix}-tab-x`, `${idPrefix}-panel-x`).
export const hubTabId = (idPrefix: string, id: string) => `${idPrefix}-tab-${id}`
export const hubPanelId = (idPrefix: string, id: string) => `${idPrefix}-panel-${id}`

export interface HubTabBarProps<T extends string> {
  tabs: readonly { id: T; label: string }[]
  value: T
  onChange: (tab: T) => void
  counts?: Partial<Record<T, number>>
  ariaLabel: string
  idPrefix: string
}

export function HubTabBar<T extends string>({ tabs, value, onChange, counts, ariaLabel, idPrefix }: HubTabBarProps<T>) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.id === value)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    onChange(next.id)
    refs.current[next.id]?.focus()
  }
  return (
    <Box
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      sx={{ display: 'flex', gap: 2.75, overflowX: 'auto', minWidth: 0, maxWidth: '100%', borderBottom: `1px solid ${HUB.lineSoft}`, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}
    >
      {tabs.map((tab) => {
        const selected = tab.id === value
        const count = counts?.[tab.id]
        return (
          <ButtonBase
            key={tab.id}
            ref={(node) => { refs.current[tab.id] = node }}
            role="tab"
            id={hubTabId(idPrefix, tab.id)}
            aria-selected={selected}
            aria-label={count !== undefined ? `${tab.label}, ${count}` : undefined}
            aria-controls={hubPanelId(idPrefix, tab.id)}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            sx={{
              flex: 'none',
              minHeight: 44,
              px: 0,
              gap: 1,
              fontFamily: 'inherit',
              fontWeight: 600,
              fontSize: 16,
              whiteSpace: 'nowrap',
              color: selected ? HUB.cream : HUB.muted,
              borderStyle: 'solid',
              borderWidth: '0 0 3px',
              borderColor: selected ? HUB.gold : 'transparent',
              '&:hover': { color: HUB.cream },
              '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
            }}
          >
            {tab.label}
            {count !== undefined && (
              <Box component="span" aria-hidden sx={{ fontSize: 12, fontWeight: 500, lineHeight: 1, color: HUB.muted }}>
                {count}
              </Box>
            )}
          </ButtonBase>
        )
      })}
    </Box>
  )
}
