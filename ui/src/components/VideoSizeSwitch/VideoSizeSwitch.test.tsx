import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { VideoSizeSwitch } from './VideoSizeSwitch'

describe('VideoSizeSwitch', () => {
  it('shows which size is playing and asks for the other', () => {
    const onChange = vi.fn()
    render(<VideoSizeSwitch value="desktop" onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Desktop' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Phone' }))
    expect(onChange).toHaveBeenCalledWith('phone')
  })
})
