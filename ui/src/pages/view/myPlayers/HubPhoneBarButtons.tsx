import { useContext } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ButtonBase } from '@mui/material'
import HomeIcon from '@mui/icons-material/Home'
import MenuIcon from '@mui/icons-material/Menu'
import { PhoneBackSlotContext, PhoneMenuSlotContext } from '../phoneBackSlot'
import { creamAlpha } from '../../../brandTokens'
import { HUB } from './hubStyle'
import { hubPath } from './hubNav'

// docs/specs/162: the Player Hub's two phone top bar buttons. Home goes into the left slot, but only on a page that has no Back (a Back, where a
// page has one, owns that slot, and on Home itself there is none because it would do nothing: owner, 2026-12-07); Menu goes into the right slot on every page except the menu screen itself. Both are plain portals, so on a
// wide screen (no slots) nothing is drawn. The names are "Home" and "Menu"; Home is `aria-current="page"` while Home is showing, and its
// filled house icon with the word keeps it apart from the manager's "Club Home" icon at the right.
const barButtonSx = {
  minHeight: 44,
  px: 1.25,
  gap: 0.75,
  borderRadius: '8px',
  border: `1px solid ${creamAlpha(0.28)}`,
  fontFamily: HUB.display,
  fontWeight: 600,
  fontSize: 17,
  letterSpacing: '.1em',
  textTransform: 'uppercase',
  color: HUB.cream,
  '&[aria-current="page"]': { borderColor: HUB.gold, color: HUB.gold },
  '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
} as const

function BarButton({ label, icon, onClick, current }: { label: string; icon: ReactNode; onClick: () => void; current?: boolean }) {
  return (
    <ButtonBase aria-label={label} aria-current={current ? 'page' : undefined} onClick={onClick} sx={barButtonSx}>
      {icon}
      {label}
    </ButtonBase>
  )
}

export interface HubPhoneBarButtonsProps {
  playerKey: string
  // The page has a Back (it takes the left slot, so no Home button).
  hasBack: boolean
  // Home is the page showing.
  onHome: boolean
  // The full menu screen is showing (no Menu button there).
  onMenuScreen: boolean
  // Goes to a path through the Hub's leave guard.
  go: (to: string) => void
}

export function HubPhoneBarButtons({ playerKey, hasBack, onHome, onMenuScreen, go }: HubPhoneBarButtonsProps) {
  const backSlot = useContext(PhoneBackSlotContext)
  const menuSlot = useContext(PhoneMenuSlotContext)
  return (
    <>
      {backSlot && !hasBack && !onHome && createPortal(<BarButton label="Home" icon={<HomeIcon sx={{ fontSize: 20 }} />} current={onHome} onClick={() => go(hubPath(playerKey, 'home'))} />, backSlot)}
      {menuSlot && !onMenuScreen && createPortal(<BarButton label="Menu" icon={<MenuIcon sx={{ fontSize: 20 }} />} onClick={() => go(hubPath(playerKey, 'menu'))} />, menuSlot)}
    </>
  )
}
