import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ServerPager } from './ServerPager'
import type { ServerPagerProps } from './ServerPager'

const meta: Meta<typeof ServerPager> = {
  title: 'Components/ServerPager',
  component: ServerPager,
  args: { page: 0, totalPages: 7, totalElements: 134, size: 20, onPageChange: () => {} },
}
export default meta

type Story = StoryObj<typeof ServerPager>

export const FirstPage: Story = {}

export const MiddlePage: Story = { args: { page: 3 } }

export const LastPage: Story = { args: { page: 6 } }

export const SinglePage: Story = { args: { page: 0, totalPages: 1, totalElements: 8 } }

// Never rendered when there is nothing to page.
export const Empty: Story = { args: { page: 0, totalPages: 0, totalElements: 0 } }

// The page is owned by the caller (the address, in the app); here a little state stands in for it.
function InteractivePager(args: ServerPagerProps) {
  const [page, setPage] = useState(0)
  return <ServerPager {...args} page={page} onPageChange={setPage} />
}

export const Interactive: Story = {
  render: (args) => <InteractivePager {...args} />,
}
