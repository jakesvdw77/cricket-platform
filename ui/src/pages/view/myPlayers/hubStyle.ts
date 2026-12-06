import { alpha } from '@mui/material/styles'
import { BRAND, FONT_DISPLAY, STATS_COLOUR, blackAlpha, darkMenuProps } from '../../../brandTokens'

// docs/specs/119 3C: the look of the player hub (a dark, console style screen on the cricket-scene backdrop).
// docs/specs/120: the colours and the (self-hosted) Barlow Condensed stack come from the shared brand tokens.
const { cream, gold, ink, sand } = BRAND
export const HUB = {
  cream,
  gold,
  ink,
  sand,
  line: alpha(cream, 0.28),
  lineSoft: alpha(cream, 0.14),
  muted: alpha(cream, 0.66),
  panelDark: blackAlpha(.30),
  display: FONT_DISPLAY,
}

export const hubHeading = {
  fontFamily: HUB.display,
  fontWeight: 600,
  fontSize: 20,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: HUB.sand,
  m: 0,
} as const

// docs/specs/121: the Hub's page heading (content panel) and its solid ground (about 92 percent opaque).
export const hubPageHeading = { ...hubHeading, fontSize: 26 } as const
export const HUB_GROUND = 'rgba(5, 30, 22, 0.92)'
// The same ground fully opaque, for a bar that content scrolls under (the phone's sticky pill row).
export const HUB_GROUND_SOLID = 'rgb(5, 31, 22)'

// The dark paper of a Hub dialog (a MUI Dialog's PaperProps.sx): solid Hub ground, cream text, hairline border.
export const hubDialogPaperSx = {
  bgcolor: HUB_GROUND_SOLID,
  color: HUB.cream,
  border: `1px solid ${HUB.line}`,
  borderRadius: '8px',
  backgroundImage: 'none',
} as const

export const hubGoldButton = {
  bgcolor: HUB.gold,
  color: HUB.ink,
  borderRadius: '4px',
  '&:hover': { bgcolor: alpha(HUB.gold, 0.85) },
  '&.Mui-disabled': { bgcolor: alpha(HUB.gold, 0.4), color: alpha(HUB.ink, 0.6) },
  '&.Mui-focusVisible, &:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 },
} as const

// The one framed icon button of a header row (owner, 2026-11-12): 36 px, the outline-button border and radius, cream glyph.
export const hubFramedIconSx = {
  // 44 px on a phone (a touch target), 36 px from sm up.
  width: { xs: 44, sm: 36 },
  height: { xs: 44, sm: 36 },
  color: HUB.cream,
  border: `1px solid ${HUB.line}`,
  borderRadius: '4px',
  bgcolor: blackAlpha(.28),
  '&:hover': { bgcolor: alpha(HUB.gold, 0.14) },
  '&.Mui-disabled': { opacity: 0.5, color: HUB.cream },
  '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
} as const

// Secondary buttons on the dark console (owner, 2026-11-06): the same look as the Season dropdown beside them, not a small gold outline:
// 44 px high, the cream hairline, the dark translucent fill, the display face. Gold stays for the filled primary (hubGoldButton) and for
// accents such as the active dot.
// The gold outline on the dark console (owner, 2026-11-12): the secondary action beside a gold primary, e.g. Live Score, Open Stream, Watch Stream.
export const hubGoldOutlineButton = {
  color: HUB.gold,
  borderColor: HUB.gold,
  bgcolor: 'transparent',
  borderRadius: '4px',
  whiteSpace: 'nowrap',
  '&:hover': { borderColor: HUB.gold, bgcolor: HUB.lineSoft },
  '&:focus-visible': { outline: `2px solid ${HUB.cream}`, outlineOffset: 2 },
} as const

export const hubOutlineButton = {
  color: HUB.cream,
  borderColor: HUB.line,
  bgcolor: blackAlpha(.28),
  borderRadius: '4px',
  alignSelf: 'flex-start',
  height: 44,
  minHeight: 44,
  px: 2,
  fontFamily: HUB.display,
  fontSize: 17,
  fontWeight: 600,
  letterSpacing: '0.06em',
  '&:hover': { borderColor: HUB.sand, bgcolor: blackAlpha(.4), backgroundImage: 'none' },
  '&.Mui-disabled': { bgcolor: blackAlpha(.2), borderColor: HUB.lineSoft, color: HUB.muted },
  '&:focus-visible': { outline: `2px solid ${HUB.gold}`, outlineOffset: 2 },
} as const

export const darkFieldSx = {
  color: HUB.cream,
  '& .MuiTypography-root': { color: 'inherit' },
  '& .MuiInputBase-root': { color: HUB.cream, bgcolor: blackAlpha(.28) },
  '& .MuiOutlinedInput-notchedOutline': { borderColor: HUB.line },
  '& .MuiInputBase-root:hover .MuiOutlinedInput-notchedOutline': { borderColor: HUB.sand },
  '& .MuiInputBase-root.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: HUB.gold, borderWidth: 2 },
  '& .MuiInputLabel-root': { color: HUB.muted },
  '& .MuiInputLabel-root.Mui-focused': { color: HUB.gold },
  '& .MuiInputBase-input.Mui-disabled': { WebkitTextFillColor: alpha(HUB.cream, 0.7) },
  '& .MuiInputLabel-root.Mui-disabled': { color: alpha(HUB.cream, 0.5) },
  '& .Mui-disabled .MuiOutlinedInput-notchedOutline': { borderStyle: 'dashed', borderColor: HUB.lineSoft },
  '& .MuiFormHelperText-root': { color: HUB.muted },
  '& .MuiFormHelperText-root.Mui-error': { color: BRAND.errorOnDark },
  '& .MuiSelect-icon': { color: HUB.cream },
  '& .MuiCheckbox-root': { color: HUB.muted },
  '& .MuiCheckbox-root.Mui-checked': { color: HUB.gold },
  '& .MuiButton-outlined': { color: HUB.cream, borderColor: HUB.line, bgcolor: blackAlpha(.28), '&:hover': { borderColor: HUB.sand, bgcolor: blackAlpha(.4), backgroundImage: 'none' }, '&.Mui-disabled': { bgcolor: blackAlpha(.2) } },
  '& .MuiInputBase-input:focus-visible, & .MuiCheckbox-root.Mui-focusVisible': { outline: 'none' },
} as const

export { darkMenuProps }

// One colour for each availability answer, used by every answer tag in the Hub (Availability pills, match rows).
export const ANSWER_TONES = {
  AVAILABLE: { label: 'Available', colour: STATS_COLOUR.good },
  UNAVAILABLE: { label: 'Unavailable', colour: STATS_COLOUR.bad },
  UNSURE: { label: 'Not Sure', colour: STATS_COLOUR.amber },
} as const

// docs/specs/169: the 44 px touch target on a phone; `sm` is the height from a tablet up (compact 32, form buttons 40).
export const hubTouchMinHeight = (sm: number) => ({ minHeight: { xs: 44, sm } })

// The reassurance shown wherever someone asks to be linked.
export const CLUB_APPROVES_COPY = 'The club approves every link, and it can take a little while.'
