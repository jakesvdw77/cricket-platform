import { useContext } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Box, ButtonBase, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import MenuIcon from '@mui/icons-material/Menu'
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined'
import { useLocation } from 'react-router-dom'
import { Button } from '../../../components/Button'
import { AccountShell } from '../AccountShell'
import { PhoneBackSlotContext } from '../phoneBackSlot'
import { HUB, HUB_GROUND, HUB_GROUND_SOLID, hubOutlineButton } from './hubStyle'
import { blackAlpha } from '../../../brandTokens'
import { HubFooter } from './HubFooter'
import { HubHeaderProvider, bandTitle, useHubHeaderState } from './HubPageHeader'
import { PEEK_EASE, PEEK_IN_MS, PEEK_OUT_MS, VEIL_IN_MS, VEIL_OUT_MS, useHubMenuAutoCollapse } from './useHubMenuAutoCollapse'

const MENU_WIDTH = 300

// docs/specs/119 3C: the dark console frame shared by the player hub, the picker and Find players: a title bar, an optional
// menu column on the left (desktop) or above (phone), the panel with the cricket scene, and an optional footer bar.
// Nothing opens over it; a sub-view replaces the panel and offers Back.
export interface HubFrameProps {
  title: ReactNode
  menu?: ReactNode
  footer?: ReactNode
  children?: ReactNode
  maxWidth?: number
  testId?: string
  // Kept for a screen that wants no band on a phone; the Player Hub pages no longer use it (the band is the phone header too).
  phoneTitle?: 'slim' | 'hidden'
  // 'solid' (default) puts a mostly opaque dark ground behind the content so text is not fought by the page backdrop;
  // 'clear' lets the backdrop show through (sparse screens such as the player picker).
  panel?: 'solid' | 'clear'
  // docs/specs/121, opt-in (the Player Hub only; the picker and Find players keep their own height): the console fills the
  // window (24 px clear at the bottom from sm, the whole screen on a phone, minimum 560 px), is min(1560px, 92vw) wide, the
  // menu column (260 px from sm, 300 px from md) and the content scroll independently, the content ground is the solid
  // HUB_GROUND, and the footer is pinned (56 px high, safe-area padding). With `fill` the caller decides what shows: `menu`
  // and `children` side by side, or `hideContent` to give the whole body to the menu (a phone's menu screens).
  // Owner, 2026-11-06: 1 is the usual look, lower lets the page backdrop show through (the player picker uses 0.4).
  glass?: number
  fill?: boolean
  hideContent?: boolean
  // A strip pinned to the top of the scrolling content (the phone's pill row), bleeding to the content edges.
  stickyTop?: ReactNode
  // Stats pages: a tight content area (12 px 16 px from md) so the first row of cards is on screen without scrolling.
  dense?: boolean
  // docs/specs/162: portal-only elements that fill the shell's phone top bar slots (HubPhoneBarButtons). Rendered inside the shell, draws nothing itself.
  barButtons?: ReactNode
  // Owner, 2026-12-05: the menu starts on the icon rail (unpinned), still one click away; the Team Manager and Scorer consoles have one entry.
  menuCollapsedByDefault?: boolean
}

export function HubFrame({ title, menu, footer, children, maxWidth = 1320, testId, phoneTitle = 'slim', panel = 'solid', glass = 1, fill = false, hideContent = false, stickyTop, dense = false, barButtons, menuCollapsedByDefault = false }: HubFrameProps) {
  const header = useHubHeaderState()
  const a = (v: number) => (v * glass).toFixed(3)
  const twoColumns = Boolean(menu) && !hideContent
  // docs/specs/145 decision 12: from md up, on a content page (never the phone's main menu screen), the menu column collapses to an icon rail.
  const wide = useMediaQuery(useTheme().breakpoints.up('md'))
  const { pathname } = useLocation()
  const autoCollapse = useHubMenuAutoCollapse(fill && twoColumns && wide, pathname, menuCollapsedByDefault)
  const railed = autoCollapse.collapsed
  const columns = fill
    ? { xs: 'minmax(0, 1fr)', sm: twoColumns ? '260px minmax(0, 1fr)' : 'minmax(0, 1fr)', md: twoColumns ? (railed ? 'minmax(0, 1fr)' : `${MENU_WIDTH}px minmax(0, 1fr)`) : 'minmax(0, 1fr)' }
    : { xs: 'minmax(0, 1fr)', md: menu ? 'minmax(250px, 36%) minmax(0, 1fr)' : 'minmax(0, 1fr)' }
  const content = (
    <Box
      component="section"
      aria-live="polite"
      sx={{
        position: 'relative',
        overflowX: 'hidden',
        overflowY: fill ? 'auto' : 'hidden',
        // No browser scrollbar on the dark console (owner, 2026-11-06): a bright default track beside dark panels looked wrong. Scrolling by
        // wheel, trackpad, touch and keyboard is unchanged; the Results page has its own floating section arrows.
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        minHeight: 0,
        bgcolor: panel === 'solid' ? `rgba(5, 30, 22, ${a(fill ? 0.92 : 0.88)})` : 'transparent',
        p: { xs: '16px 16px', md: dense ? '12px 16px' : '36px 40px' },
        minWidth: 0,
      }}
    >
      {/* Phone: the pill row is a SOLID bar (nothing scrolls through it) with a hairline under it. */}
      {stickyTop && <Box sx={{ position: 'sticky', top: 0, zIndex: 8, mx: -2, mt: -2, mb: 2, minWidth: 0, bgcolor: HUB_GROUND_SOLID, borderBottom: `1px solid ${HUB.line}` }}>{stickyTop}</Box>}
      <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, gap: { xs: 2.25, md: dense ? 1.5 : 3.25 } }}>{children}</Box>
    </Box>
  )

  return (
    <HubHeaderProvider value={header.value}>
    <AccountShell
      bare
      fill={fill}
      maxWidth={fill ? { xs: '100%', sm: 'min(1560px, 92vw)' } : maxWidth}
      testId={testId}
    >
      <Box
        sx={{
          border: `1px solid ${HUB.line}`,
          borderRadius: '6px',
          overflow: 'hidden',
          // Translucent so the page's own cricket-scene backdrop shows through (no scene of its own).
          background: `linear-gradient(180deg, rgba(10,51,34,${a(0.78)}) 0%, rgba(7,42,28,${a(0.82)}) 55%, rgba(5,32,26,${a(0.88)}) 100%)`,
          backdropFilter: 'blur(1.5px)',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          minWidth: 0,
          maxWidth: '100%',
          gridTemplateRows: 'auto minmax(0, 1fr) auto',
          ...(fill && {
            // 56 px header, 8 px above and 12 px below from sm; a phone's console is the whole screen under the header.
            height: { xs: 'calc(100vh - 56px)', sm: 'max(560px, calc(100vh - 76px))' },
            minHeight: 560,
            '@supports (height: 100dvh)': { height: { xs: 'calc(100dvh - 56px)', sm: 'max(560px, calc(100dvh - 76px))' } },
            borderRadius: { xs: 0, sm: '6px' },
            borderWidth: { xs: 0, sm: 1 },
          }),
        }}
      >
        {/* docs/specs/145 decision 15: the fixed page header. A HubPageHeader draws into the slot; `title` is the fallback text. */}
        <Box sx={{ gridRow: 1, minHeight: { xs: 56, md: 64 }, boxSizing: 'border-box', px: { xs: 2, md: 2.5 }, borderBottom: `1px solid ${HUB.line}`, display: { xs: phoneTitle === 'hidden' ? 'none' : 'flex', sm: 'flex' }, alignItems: 'center', minWidth: 0 }}>
          {railed && (
            <ButtonBase
              aria-label="Open menu"
              aria-haspopup="true"
              aria-expanded={autoCollapse.peek}
              data-testid="hub-menu-button"
              onMouseEnter={autoCollapse.hoverOpenPeek}
              onMouseLeave={() => {
                autoCollapse.cancelHoverOpen()
                autoCollapse.closePeek()
              }}
              onFocus={autoCollapse.openPeek}
              onClick={autoCollapse.togglePeek}
              sx={{ flex: 'none', width: 44, height: 44, mr: 1.75, borderRadius: '4px', border: `1px solid ${HUB.line}`, bgcolor: blackAlpha(0.28), color: HUB.cream, '&:hover': { borderColor: HUB.sand, bgcolor: blackAlpha(0.4) }, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
            >
              <MenuIcon />
            </ButtonBase>
          )}
          <Box ref={header.setSlot} sx={{ display: 'flex', alignItems: 'center', flex: 1, minWidth: 0 }}>
            {!header.claimed && (
              <Typography component="h1" noWrap sx={bandTitle}>
                {title}
              </Typography>
            )}
          </Box>
        </Box>

        {/* Explicit rows: a hidden title bar (phone) must not let the body and the footer slip up a row, or the footer would float. */}
        <Box sx={{ gridRow: 2, display: 'grid', gridTemplateColumns: columns, position: 'relative', ...(fill ? { gridTemplateRows: 'minmax(0, 1fr)', minHeight: 0 } : { minHeight: { md: 'max(560px, calc(100vh - 450px))' } }), minWidth: 0 }}>
          {fill && menu ? (
            <Box
              data-testid="hub-menu-column"
              data-collapsed={railed}
              {...(autoCollapse.active ? autoCollapse.columnProps : {})}
              sx={{
                minHeight: 0,
                minWidth: 0,
                overflow: 'hidden',
                borderRight: { xs: 0, sm: `1px solid ${HUB.line}` },
                display: 'flex',
                flexDirection: 'column',
                ...(railed
                  ? {
                      // Collapsed: the menu is a panel OVER the content (nothing reflows), faded in by the menu button's hover, click or focus.
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      left: 0,
                      width: MENU_WIDTH,
                      zIndex: 7,
                      bgcolor: 'rgba(5, 30, 22, 0.98)',
                      boxShadow: '12px 0 32px rgba(0,0,0,0.45)',
                      // A slide: the panel glides in from the left edge over PEEK_IN_MS with an even ease and slides back out over PEEK_OUT_MS.
                      opacity: autoCollapse.peek ? 1 : 0,
                      transform: autoCollapse.peek ? 'translateX(0)' : 'translateX(-100%)',
                      visibility: autoCollapse.peek ? 'visible' : 'hidden',
                      '@media (prefers-reduced-motion: no-preference)': {
                        transition: autoCollapse.peek
                          ? `transform ${PEEK_IN_MS}ms ${PEEK_EASE}, opacity ${PEEK_IN_MS * 0.7}ms ease`
                          : `transform ${PEEK_OUT_MS}ms ${PEEK_EASE}, opacity ${PEEK_OUT_MS}ms ease 80ms, visibility 0s linear ${PEEK_OUT_MS + 80}ms`,
                      },
                    }
                  : { position: 'relative' }),
              }}
            >
              <Box
                sx={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  overflowX: 'hidden',
                  scrollbarWidth: 'none',
                  '&::-webkit-scrollbar': { display: 'none' },
                  display: 'flex',
                  flexDirection: 'column',
                  background: `linear-gradient(180deg, transparent, ${blackAlpha(0.18)})`,
                }}
              >
                {menu}
                {/* Flexible space under the menu, as in the mockup. */}
                <Box aria-hidden sx={{ flex: 1, display: { xs: 'none', sm: 'block' }, borderTop: `1px solid ${HUB.line}`, bgcolor: blackAlpha(0.22) }} />
              </Box>
              {autoCollapse.active && (
                <ButtonBase
                  aria-label={railed ? 'Keep menu open' : 'Collapse menu'}
                  title={railed ? 'Keep menu open' : 'Collapse menu'}
                  onClick={(event) => {
                    event.stopPropagation()
                    if (railed) autoCollapse.pin()
                    else autoCollapse.toggle()
                  }}
                  sx={{ position: 'absolute', top: 10, left: 10, zIndex: 2, width: 32, height: 32, borderRadius: '50%', border: `1px solid ${HUB.line}`, bgcolor: blackAlpha(0.4), color: HUB.cream, '&:hover': { bgcolor: blackAlpha(0.6) }, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
                >
                  {railed ? <PushPinOutlinedIcon fontSize="small" /> : <ChevronLeftIcon />}
                </ButtonBase>
              )}
            </Box>
          ) : (
            menu
          )}
          {!hideContent && content}
          {/* docs/specs/145 decision 12: the dissolve that hides the layout swap when the menu opens or closes (see useHubMenuAutoCollapse). */}
          {autoCollapse.active && (
            <Box
              aria-hidden
              data-testid="hub-menu-veil"
              sx={{
                position: 'absolute',
                inset: 0,
                zIndex: 6,
                pointerEvents: autoCollapse.veil === 'idle' ? 'none' : 'auto',
                bgcolor: HUB_GROUND,
                opacity: autoCollapse.veil === 'in' ? 1 : 0,
                transition: autoCollapse.veil === 'in' ? `opacity ${VEIL_IN_MS}ms ease-in` : autoCollapse.veil === 'out' ? `opacity ${VEIL_OUT_MS}ms ease-out` : 'none',
              }}
            />
          )}
        </Box>

        {/* docs/specs/146: the footer band holds the Back slot and, on a Player Hub page with something to show, the scoreboard ticker. */}
        <FrameFooter back={footer} fill={fill} />
        {barButtons}
      </Box>
    </AccountShell>
    </HubHeaderProvider>
  )
}

// On a phone the shell (which this frame renders, so the slot is read from inside it) offers a slot in its top bar: Back goes there and the
// footer is left to the ticker (owner, 2026-11-17).
function FrameFooter({ back, fill }: { back?: ReactNode; fill: boolean }) {
  const backSlot = useContext(PhoneBackSlotContext)
  return (
    <>
      <HubFooter back={backSlot && back ? undefined : back} fill={fill} compact={Boolean(backSlot)} />
      {backSlot && back ? createPortal(back, backSlot) : null}
    </>
  )
}

// The footer's Back slot.
export function HubFooterButton({ onClick, children, icon }: { onClick: () => void; children: string; icon?: ReactNode }) {
  return (
    <ButtonBase
      onClick={onClick}
      aria-label={children}
      sx={{ minHeight: 44, gap: 1.25, fontFamily: HUB.display, fontWeight: 600, fontSize: 20, letterSpacing: '.12em', textTransform: 'uppercase', color: HUB.cream, '&.Mui-focusVisible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 } }}
    >
      {icon ?? <ArrowBackIcon sx={{ fontSize: 20 }} />}
      {/* On a small phone the footer just says Back (owner, 2026-11-16); the full label stays its accessible name. */}
      <Box component="span" aria-hidden sx={{ display: 'none', '@media (max-width: 599.95px)': { display: 'inline' } }}>
        Back
      </Box>
      <Box component="span" sx={{ '@media (max-width: 599.95px)': { display: 'none' } }}>
        {children}
      </Box>
    </ButtonBase>
  )
}

// Outlined Back at the top left of the panel. Not used inside the Player Hub (docs/specs/121: the footer is the one Back).
export function HubBackButton({ onClick, children = 'Back' }: { onClick: () => void; children?: ReactNode }) {
  return (
    <Box>
      <Button variant="secondary" size="compact" startIcon={<ArrowBackIcon />} onClick={onClick} sx={hubOutlineButton}>
        {children}
      </Button>
    </Box>
  )
}
