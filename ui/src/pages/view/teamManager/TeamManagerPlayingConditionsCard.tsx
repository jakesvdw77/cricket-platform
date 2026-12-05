import { useState } from 'react'
import { Box, Typography } from '@mui/material'
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined'
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import { Button } from '../../../components/Button'
import type { TeamManagerPlayingConditionsDto } from '../../../api/teamManagerApi'
import { generatePlayingConditionsSummaryPdf } from '../../../utils/playingConditionsSummaryPdf'
import { resolvePlayingConditionsPayload } from '../../../utils/playingConditions'
import { triggerDownload } from '../../../utils/triggerDownload'
import { HubLeagueConditions, emptyLine } from '../myPlayers/HubLeagueTabs'
import { LinkButton } from '../myPlayers/HubSocialLinks'
import { HUB, hubOutlineButton } from '../myPlayers/hubStyle'
import { isHttps } from '../myPlayers/leagueFormat'
import { StatusChip, TeamManagerCard } from './TeamManagerCard'
import { conditionsFileName, downloadRemoteFile } from './utils/teamManagerFormat'

// docs/specs/164 rules 6 and 7 (very important to the captain): the league's playing conditions as the Hub's own tiles, with three compact
// buttons: View Full Document (the uploaded PDF in a new tab), Download PDF (the same file saved) and Download Summary (the one-page summary the
// manager side also makes). A button appears only when it can work. A friendly (no league) and a league with nothing set each say so in words.
export const NO_LEAGUE_TEXT = 'This match has no league'
export const NO_CONDITIONS_FOR_LEAGUE_TEXT = 'No playing conditions have been set for this league'

const buttonSx = [hubOutlineButton, { minHeight: 44 }] as never

export function TeamManagerPlayingConditionsCard({ playingConditions, id }: { playingConditions?: TeamManagerPlayingConditionsDto | null; id?: string }) {
  const [busy, setBusy] = useState<'pdf' | 'summary' | null>(null)
  const leagueName = playingConditions?.leagueName ?? null
  const seasonLabel = playingConditions?.seasonLabel ?? null
  const conditions = playingConditions?.conditions ?? null
  const chip = leagueName ? <StatusChip label={[leagueName, seasonLabel].filter(Boolean).join(' · ')} /> : undefined

  if (!leagueName) {
    return (
      <TeamManagerCard title="Playing Conditions" id={id} testId="playing-conditions-card">
        <Box sx={{ p: 2 }}><Box sx={emptyLine}>{NO_LEAGUE_TEXT}</Box></Box>
      </TeamManagerCard>
    )
  }

  const rawDocument = conditions?.documentUrl
  const documentUrl = isHttps(rawDocument) ? rawDocument.trim() : null
  const payload = resolvePlayingConditionsPayload(conditions)

  const downloadPdf = async () => {
    if (!documentUrl) return
    setBusy('pdf')
    const saved = await downloadRemoteFile(documentUrl, conditionsFileName(leagueName, seasonLabel))
    // A blocked fetch (the document's host refuses cross-site reads) still gets the manager the file: open it instead.
    if (!saved) window.open(documentUrl, '_blank', 'noopener,noreferrer')
    setBusy(null)
  }

  const downloadSummary = async () => {
    if (!payload) return
    setBusy('summary')
    try {
      const url = await generatePlayingConditionsSummaryPdf(leagueName, seasonLabel ?? '', payload)
      triggerDownload(url, `Playing Conditions Summary - ${conditionsFileName(leagueName, seasonLabel).replace(/^Playing Conditions - /, '')}`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <TeamManagerCard title="Playing Conditions" chip={chip} id={id} testId="playing-conditions-card">
      <Box sx={{ p: 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
        {/* The Hub's own tiles; its single Open PDF link is left out here because the three buttons below replace it. */}
        <HubLeagueConditions conditions={conditions ? { ...conditions, documentUrl: null } : null} emptyText={NO_CONDITIONS_FOR_LEAGUE_TEXT} />
        {(documentUrl || payload) && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {documentUrl && <LinkButton href={documentUrl} icon={<DescriptionOutlinedIcon />}>View Full Document</LinkButton>}
            {documentUrl && (
              <Button variant="secondary" size="compact" startIcon={<PictureAsPdfOutlinedIcon />} onClick={downloadPdf} disabled={busy !== null} sx={buttonSx}>
                Download PDF
              </Button>
            )}
            {payload && (
              <Button variant="secondary" size="compact" startIcon={<DownloadOutlinedIcon />} onClick={downloadSummary} disabled={busy !== null} sx={buttonSx}>
                Download Summary
              </Button>
            )}
          </Box>
        )}
        {busy && <Typography role="status" sx={{ fontSize: 14, color: HUB.muted }}>Preparing the file</Typography>}
      </Box>
    </TeamManagerCard>
  )
}
