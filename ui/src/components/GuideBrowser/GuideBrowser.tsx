import { Box, ToggleButton, Typography } from '@mui/material'
import { useSearchParams } from 'react-router-dom'
import { CompactToggleGroup } from '../CompactToggleGroup'
import { GuideCard } from '../GuideCard'
import { GUIDE_ROLE_PARAMS, audienceFromParam, groupGuides, guideAudienceLabel, guidesFor, paramForAudience } from '../../api/tutorialsApi'
import type { Guide, GuideAudience } from '../../api/tutorialsApi'

export interface GuideBrowserProps {
  guides: Guide[]
}

const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2 } as const

// docs/specs/167-tutorial-guides.md "Role choices": a row of choices (All and one per role, each with its guide count, a role with
// no guide disabled as "Coming soon") above the cards. The choice lives in the address (?for=team-manager) so a link can point at one role.
export function GuideBrowser({ guides }: GuideBrowserProps) {
  const [params, setParams] = useSearchParams()
  const requested = audienceFromParam(params.get('for'))
  const selected: GuideAudience | null = requested && guidesFor(guides, requested).length > 0 ? requested : null

  const choose = (value: string) => {
    const next = new URLSearchParams(params)
    const param = value === 'all' ? undefined : paramForAudience(value as GuideAudience)
    if (param) next.set('for', param)
    else next.delete('for')
    setParams(next, { replace: true, preventScrollReset: true })
  }

  const shown = selected ? [{ audience: selected, label: guideAudienceLabel(selected), guides: guidesFor(guides, selected) }] : groupGuides(guides)

  return (
    <Box data-testid="guide-browser">
      <Box sx={{ mb: 2, overflowX: 'auto' }}>
        <CompactToggleGroup value={selected ?? 'all'} onChange={choose} ariaLabel="Guides for">
          <ToggleButton value="all">{`All (${guides.length})`}</ToggleButton>
          {GUIDE_ROLE_PARAMS.map(({ audience }) => {
            const count = guidesFor(guides, audience).length
            const label = guideAudienceLabel(audience)
            return (
              <ToggleButton key={audience} value={audience} disabled={count === 0} aria-label={count === 0 ? `${label}, Coming soon` : `${label}, ${count}`}>
                {count === 0 ? `${label} · Coming soon` : `${label} (${count})`}
              </ToggleButton>
            )
          })}
        </CompactToggleGroup>
      </Box>
      {shown.map((group) => (
        <Box key={group.audience} data-testid={`guide-group-${group.audience}`} sx={{ '& + &': { mt: 4 } }}>
          {shown.length > 1 && (
            <Typography component="h3" variant="h6" sx={{ mb: 1.5 }}>
              {group.label}
            </Typography>
          )}
          <Box sx={gridSx}>
            {group.guides.map((guide, index) => (
              <GuideCard key={guide.id} guide={guide} pageHref={`/guides/${guide.id}`} startHere={Boolean(selected) && index === 0} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  )
}
