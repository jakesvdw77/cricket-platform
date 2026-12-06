import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SafeMarkdown } from './SafeMarkdown'

// docs/specs/168: the consent text is rendered as React text nodes only; nothing in it can inject markup.
describe('SafeMarkdown', () => {
  it('renders one paragraph per line and bold text', () => {
    const { container } = render(<SafeMarkdown source={'First line\n\nSecond **strong** line'} />)
    expect(container.querySelectorAll('p')).toHaveLength(2)
    expect(container.querySelector('strong')).toHaveTextContent('strong')
  })

  it('renders headings, bulleted lists, checkbox-style bullets and numbered lists', () => {
    const { container } = render(<SafeMarkdown source={'## Terms\n- one\n- two\n- [ ] ticked later\n1. first\n2. second'} />)
    expect(screen.getByRole('heading', { name: 'Terms' })).toBeInTheDocument()
    const lists = container.querySelectorAll('ul, ol')
    expect(lists).toHaveLength(2)
    const items = Array.from(container.querySelectorAll('ul li')).map((li) => li.textContent)
    expect(items).toEqual(['one', 'two', 'ticked later'])
    expect(container.querySelector('ol')?.querySelectorAll('li')).toHaveLength(2)
  })

  it.each([
    ['https://example.com/a', 'https://example.com/a'],
    ['http://example.com', 'http://example.com'],
    ['mailto:help@example.com', 'mailto:help@example.com'],
    ['/privacy', '/privacy'],
  ])('renders %s as a link', (href, expected) => {
    render(<SafeMarkdown source={`See [the link](${href}) now`} />)
    const link = screen.getByRole('link', { name: 'the link' })
    expect(link).toHaveAttribute('href', expected)
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it.each(['javascript:void0', 'data:text/html,hi', '//evil.example.com', '/\\evil.example.com', 'ftp://x.example.com'])('shows %s as plain text, not a link', (href) => {
    render(<SafeMarkdown source={`See [the link](${href}) now`} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByText(/See the link/)).toBeInTheDocument()
  })

  it.each([['a tab', '/a\tb'], ['a newline', '/a\nb']])('does not make a link when the href contains %s', (_name, href) => {
    render(<SafeMarkdown source={`See [the link](${href}) now`} />)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('never renders raw HTML: tags appear as literal text', () => {
    const { container } = render(<SafeMarkdown source={'<script>alert(1)</script>\n<img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
    expect(container.textContent).toContain('<script>alert(1)</script>')
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>')
  })

  it('does not render HTML smuggled into bold or link text', () => {
    const { container } = render(<SafeMarkdown source={'**<b>x</b>** [<i>y</i>](https://example.com)'} />)
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('i')).toBeNull()
    expect(container.textContent).toContain('<b>x</b>')
  })
})
