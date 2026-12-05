import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, Box, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, ToggleButton, Typography, useMediaQuery } from '@mui/material'
import { useTheme } from '@mui/material/styles'
import CloseIcon from '@mui/icons-material/Close'
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined'
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined'
import type { TeamManagerMatchDto, TeamManagerSquadDto } from '../../../api/teamManagerApi'
import { Button } from '../../../components/Button'
import { CompactSwitch } from '../../../components/CompactSwitch'
import { CompactToggleGroup } from '../../../components/CompactToggleGroup'
import { TeamSheetPosterPreview } from '../../../components/TeamSheetDialog/TeamSheetPosterPreview'
import { downloadFile } from '../../../utils/share/downloadFile'
import { generateTeamSheetPdf } from '../../../utils/share/printableTeamSheetPdf'
import { POSTER_ROWS_PER_PAGE, sheetPages } from '../../../utils/teamSheet'
import { teamManagerSheetFileName, teamManagerSheetSpec } from '../../../utils/teamManagerSheet'
import type { TeamManagerSheetMode } from '../../../utils/teamManagerSheet'

export interface TeamManagerSheetDialogProps {
  open: boolean
  onClose: () => void
  // The match page passes its match; the Squad page passes only the squad.
  match?: TeamManagerMatchDto
  squad?: TeamManagerSquadDto
  // Standing managers only: also offer Whole Squad and Blank. An on-the-day manager gets Selected Side alone, with no switch.
  allowSquadModes: boolean
}

const LABELS: Record<TeamManagerSheetMode, string> = { side: 'Selected Side', squad: 'Whole Squad', blank: 'Blank' }

// How long a Print tab keeps its object URL before it is released.
const PRINT_URL_LIFETIME_MS = 60_000

// docs/specs/164-team-manager.md (Print Team Sheet): spec 153's Poster sheet from the data the Team Manager view already loaded. The
// Poster style with the Bat Pos (no Bowl) and Comment columns on, Pre-Mark off. Names are full names (a printed sheet). Nothing is stored.
export function TeamManagerSheetDialog({ open, onClose, match, squad, allowSquadModes }: TeamManagerSheetDialogProps) {
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))

  const modes = useMemo<TeamManagerSheetMode[]>(() => {
    if (!allowSquadModes || !squad) return ['side']
    return match ? ['side', 'squad', 'blank'] : ['squad', 'blank']
  }, [allowSquadModes, squad, match])
  const [chosen, setChosen] = useState<TeamManagerSheetMode>('side')
  const mode: TeamManagerSheetMode = modes.includes(chosen) ? chosen : modes[0]

  // Fill Batting Order on: the saved batting order, positions printed. Off: the same side alphabetically (surname, then first name), the
  // twelfth man last, and no positions.
  const [fillBatting, setFillBatting] = useState(true)
  const fill = mode === 'side' && fillBatting
  const baseSpec = useMemo(() => teamManagerSheetSpec(mode, match, squad), [mode, match, squad])
  const spec = useMemo(() => {
    if (!baseSpec || mode !== 'side' || fillBatting) return baseSpec
    const byName = (a: { firstName: string; lastName: string }, b: { firstName: string; lastName: string }) =>
      a.lastName.localeCompare(b.lastName, undefined, { sensitivity: 'base' }) || a.firstName.localeCompare(b.firstName, undefined, { sensitivity: 'base' })
    const batting = baseSpec.players.filter((player) => !player.twelfth).sort(byName)
    return { ...baseSpec, players: [...batting, ...baseSpec.players.filter((player) => player.twelfth)] }
  }, [baseSpec, mode, fillBatting])
  const noSide = mode === 'side' && !spec
  const fileName = useMemo(() => (spec ? teamManagerSheetFileName(mode, spec, match) : 'Team Sheet.pdf'), [mode, spec, match])
  const preMark = useMemo(() => ({ captain: false, keeper: false }), [])
  // The Bowl column is left out of this sheet altogether.

  const [result, setResult] = useState<{ file: File | null; error: string | null }>({ file: null, error: null })
  useEffect(() => {
    if (!open || !spec) {
      setResult({ file: null, error: null })
      return
    }
    let cancelled = false
    setResult({ file: null, error: null })
    generateTeamSheetPdf([spec], { preMark, extraLines: mode !== 'side', style: 'poster', batBowl: true, bowl: false, fillBatting: fill, playingBox: mode !== 'side', comment: true, fileName })
      .then((file) => !cancelled && setResult({ file, error: null }))
      .catch(() => !cancelled && setResult({ file: null, error: 'The PDF could not be created. Try again.' }))
    return () => {
      cancelled = true
    }
  }, [open, spec, mode, preMark, fileName, fill])

  // Print opens the PDF in a new tab; the object URLs it makes are released after a minute and, at the latest, when the dialog closes.
  const printUrls = useRef<Set<string>>(new Set())
  const releasePrintUrls = useCallback(() => {
    printUrls.current.forEach((url) => URL.revokeObjectURL(url))
    printUrls.current.clear()
  }, [])
  useEffect(() => {
    if (!open) releasePrintUrls()
  }, [open, releasePrintUrls])
  useEffect(() => releasePrintUrls, [releasePrintUrls])

  const print = () => {
    if (!result.file) return
    const url = URL.createObjectURL(result.file)
    printUrls.current.add(url)
    window.open(url, '_blank')
    setTimeout(() => {
      URL.revokeObjectURL(url)
      printUrls.current.delete(url)
    }, PRINT_URL_LIFETIME_MS)
  }

  const pages = spec ? sheetPages(spec.players, mode !== 'side' ? 2 : 0, POSTER_ROWS_PER_PAGE).length : 1
  const empty = mode !== 'side' && spec !== null && spec.players.length === 0

  return (
    <Dialog open={open} onClose={onClose} fullScreen={phone} fullWidth maxWidth="md" aria-labelledby="team-manager-sheet-title">
      <DialogTitle id="team-manager-sheet-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pr: 1 }}>
        <Box component="span">Print Team Sheet</Box>
        <IconButton aria-label="Close" onClick={onClose} sx={{ width: 44, height: 44 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 }, pb: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {modes.length > 1 && (
          <CompactToggleGroup<TeamManagerSheetMode> value={mode} onChange={setChosen} ariaLabel="Sheet type" fullWidthOnPhone>
            {modes.map((value) => (
              <ToggleButton key={value} value={value} aria-label={LABELS[value]}>
                {LABELS[value]}
              </ToggleButton>
            ))}
          </CompactToggleGroup>
        )}
        {mode === 'side' && !noSide && <CompactSwitch label="Fill Batting Order" checked={fillBatting} onChange={setFillBatting} />}
        {noSide ? (
          <Alert severity="info" data-testid="team-manager-sheet-skipped">
            Skipped, no side selected yet.
          </Alert>
        ) : empty ? (
          <Alert severity="info">This team has no players in its squad yet.</Alert>
        ) : spec ? (
          <Box sx={{ minWidth: 0, overflow: 'auto' }}>
            <TeamSheetPosterPreview spec={spec} preMark={preMark} extraLines={mode !== 'side'} batBowl bowl={false} fillBatting={fill} playingBox={mode !== 'side'} comment pageCount={pages} />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, textAlign: 'center' }} data-testid="team-manager-sheet-ready">
              {result.file ? `${fileName}. The preview shows the first page.` : (result.error ?? 'Preparing the PDF...')}
            </Typography>
          </Box>
        ) : null}
        {result.error && (
          <Typography variant="body2" color="error" role="alert">
            {result.error}
          </Typography>
        )}
      </DialogContent>
      <DialogActions sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, px: { xs: 2, sm: 3 }, pt: 1.5, pb: 'max(12px, env(safe-area-inset-bottom))', borderTop: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Button size="compact" startIcon={<PrintOutlinedIcon />} disabled={!result.file || empty} onClick={print}>
          Print
        </Button>
        <Button size="compact" variant="secondary" startIcon={<FileDownloadOutlinedIcon />} disabled={!result.file || empty} onClick={() => result.file && downloadFile(result.file)}>
          Download PDF
        </Button>
        <Button size="compact" variant="secondary" onClick={onClose} sx={{ ml: 'auto' }}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  )
}
