import type { Meta, StoryObj } from '@storybook/react-vite'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { ConsentGate } from './ConsentGate'

const meta: Meta<typeof ConsentGate> = {
  title: 'Components/ConsentGate',
  component: ConsentGate,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof ConsentGate>

// A signed-out visitor (no Keycloak session in Storybook): the gate does nothing and shows the page.
export const SignedOutShowsThePage: Story = {
  render: () => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ConsentGate>
          <p>The page</p>
        </ConsentGate>
      </MemoryRouter>
    </QueryClientProvider>
  ),
}
