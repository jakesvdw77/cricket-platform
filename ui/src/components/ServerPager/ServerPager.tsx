import { Box, Typography } from '@mui/material'
import { Button } from '../Button'

export interface ServerPagerProps {
  // The current page, 0-based like a Spring Data Page. The caller keeps it in the address and passes it back through onPageChange.
  page: number
  totalPages: number
  totalElements: number
  size: number
  onPageChange: (page: number) => void
  testId?: string
}

// docs/specs/161-communication.md: the Previous / Next pager under a list the SERVER pages (Communication in the manager app, Notifications in
// the Player Hub). It only displays and reports the page the caller owns: the rows themselves are always one server page, never sliced in the
// browser. Nothing is rendered for an empty list.
export function ServerPager({ page, totalPages, totalElements, size, onPageChange, testId = 'server-pager' }: ServerPagerProps) {
  if (totalElements <= 0) return null
  const pages = Math.max(totalPages, 1)
  const first = page * size + 1
  const last = Math.min((page + 1) * size, totalElements)
  return (
    <Box
      data-testid={testId}
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: { xs: 1, sm: 2 },
      }}
    >
      <Typography variant="body2" color="text.secondary" data-testid={`${testId}-range`}>
        {`${first} to ${last} of ${totalElements}`}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Button size="compact" variant="secondary" disabled={page <= 0} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }} aria-live="polite">
          {`Page ${page + 1} of ${pages}`}
        </Typography>
        <Button size="compact" variant="secondary" disabled={page + 1 >= pages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </Box>
    </Box>
  )
}
