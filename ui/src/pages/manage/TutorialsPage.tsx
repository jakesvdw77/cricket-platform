import { Box, CircularProgress, Typography } from '@mui/material'
import { EmptyState } from '../../components/EmptyState'
import { GuideCard } from '../../components/GuideCard'
import { ManageScreenHeader } from '../../components/ManageScreenHeader'
import { compareGuides, groupGuides, guidesByPrimary, useGuides } from '../../api/tutorialsApi'
import type { Guide } from '../../api/tutorialsApi'

// docs/specs/167-tutorial-guides.md rule 5: the club manager's Tutorials page (Help menu). "For You" is what a club manager needs first:
// the club manager guides, then the team manager and scorer guides they hand to the people they assign. "All Guides" is every guide,
// grouped by topic when the list names topics, else by audience.

const gridSx = { display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' }, gap: 2 } as const

const OTHER_TOPIC = 'Other'

export interface GuideSection {
  key: string
  title: string
  guides: Guide[]
}

export function forYouGuides(guides: Guide[]): Guide[] {
  return [...guidesByPrimary(guides, 'CLUB_MANAGER'), ...guidesByPrimary(guides, 'TEAM_MANAGER'), ...guidesByPrimary(guides, 'SCORER')]
}

export function allGuideSections(guides: Guide[]): GuideSection[] {
  if (guides.some((guide) => guide.topic)) {
    const topics = new Map<string, Guide[]>()
    for (const guide of [...guides].sort(compareGuides)) {
      const topic = guide.topic ?? OTHER_TOPIC
      topics.set(topic, [...(topics.get(topic) ?? []), guide])
    }
    // Named topics in the order of their first guide; the guides without a topic last.
    return [...topics.entries()]
      .sort(([a], [b]) => (a === OTHER_TOPIC ? 1 : b === OTHER_TOPIC ? -1 : 0))
      .map(([topic, list]) => ({ key: `topic-${topic}`, title: topic, guides: list }))
  }
  return groupGuides(guides).map((group) => ({ key: `audience-${group.audience}`, title: group.label, guides: group.guides }))
}

function Cards({ guides }: { guides: Guide[] }) {
  return (
    <Box sx={gridSx}>
      {guides.map((guide) => (
        <GuideCard key={guide.id} guide={guide} pageHref={`/guides/${guide.id}`} />
      ))}
    </Box>
  )
}

export default function TutorialsPage() {
  const { data: guides = [], isLoading } = useGuides()
  const forYou = forYouGuides(guides)

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, md: 2 } }}>
      <ManageScreenHeader title="Tutorials" />

      {isLoading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress aria-label="Loading tutorials" />
        </Box>
      )}

      {!isLoading && guides.length === 0 && <EmptyState title="No tutorials yet" description="Short how-to videos will appear here." />}

      {forYou.length > 0 && (
        <Box component="section" aria-labelledby="tutorials-for-you" data-testid="tutorials-for-you">
          <Typography id="tutorials-for-you" component="h2" variant="h6" sx={{ mb: 1.5 }}>
            For You
          </Typography>
          <Cards guides={forYou} />
        </Box>
      )}

      {guides.length > 0 && (
        <Box component="section" aria-labelledby="tutorials-all" data-testid="tutorials-all">
          <Typography id="tutorials-all" component="h2" variant="h6" sx={{ mb: 1.5 }}>
            All Guides
          </Typography>
          {allGuideSections(guides).map((section) => (
            <Box key={section.key} data-testid={section.key} sx={{ '& + &': { mt: 3 } }}>
              <Typography component="h3" variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
                {section.title}
              </Typography>
              <Cards guides={section.guides} />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}
