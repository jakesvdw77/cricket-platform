import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DeviceFrame } from './DeviceFrame'
import { useVideoShape } from './useVideoShape'

function Player({ src, listedWide }: { src: string; listedWide?: boolean }) {
  const { wide, readShape } = useVideoShape(src, listedWide)
  return (
    <DeviceFrame wide={wide}>
      <video data-testid="video" src={src} onLoadedMetadata={readShape} />
    </DeviceFrame>
  )
}

function load(width: number, height: number) {
  const video = screen.getByTestId('video')
  Object.defineProperty(video, 'videoWidth', { value: width, configurable: true })
  Object.defineProperty(video, 'videoHeight', { value: height, configurable: true })
  fireEvent.loadedMetadata(video)
}

describe('DeviceFrame', () => {
  it('is upright until the video says it is wide, and again for the next video, keeping the same element', () => {
    const { rerender } = render(<Player src="a.mp4" />)
    const video = screen.getByTestId('video')
    expect(screen.getByTestId('device-frame')).toHaveAttribute('data-shape', 'upright')
    load(1920, 1080)
    expect(screen.getByTestId('device-frame')).toHaveAttribute('data-shape', 'wide')
    rerender(<Player src="b.mp4" />)
    expect(screen.getByTestId('device-frame')).toHaveAttribute('data-shape', 'upright')
    expect(screen.getByTestId('video')).toBe(video)
    load(780, 1688)
    expect(screen.getByTestId('device-frame')).toHaveAttribute('data-shape', 'upright')
  })

  it('takes the listed shape before the video loads, and the measured one after', () => {
    const { rerender } = render(<Player src="a.mp4" listedWide />)
    const frame = () => screen.getByTestId('device-frame')
    expect(frame()).toHaveAttribute('data-shape', 'wide')
    load(0, 0)
    expect(frame()).toHaveAttribute('data-shape', 'wide')
    load(780, 1688)
    expect(frame()).toHaveAttribute('data-shape', 'upright')
    rerender(<Player src="b.mp4" listedWide />)
    expect(frame()).toHaveAttribute('data-shape', 'wide')
  })
})
