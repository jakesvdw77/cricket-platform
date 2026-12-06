import type { ReactNode } from 'react'
import { Box, Link } from '@mui/material'

// docs/specs/168: a deliberately tiny, safe renderer for the consent text: paragraphs (one per line), bold (**text**),
// bulleted and numbered lists and [text](link). Everything is rendered as React text nodes, never as HTML, so nothing in
// the text can run or inject markup. Links are limited to https, http, mailto and same-site paths.
const SAFE_HREF = /^(https?:\/\/|mailto:|\/(?![\/\\]))/i

function inline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = []
  const pattern = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  let n = 0
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const key = `${keyPrefix}-${n++}`
    if (m[1] !== undefined) {
      out.push(
        <Box component="strong" key={key} sx={{ fontWeight: 700 }}>
          {m[1]}
        </Box>,
      )
    } else if (SAFE_HREF.test(m[3])) {
      out.push(
        <Link key={key} href={m[3]} target="_blank" rel="noopener noreferrer" sx={{ color: 'inherit', textDecorationColor: 'currentColor' }}>
          {m[2]}
        </Link>,
      )
    } else {
      out.push(m[2])
    }
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

type Block = { kind: 'p'; text: string } | { kind: 'ul' | 'ol'; items: string[] } | { kind: 'h'; text: string }

function parse(markdown: string): Block[] {
  const blocks: Block[] = []
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line === '---') continue
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    const bullet = /^[-*]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line)
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line)
    const last = blocks[blocks.length - 1]
    if (heading) blocks.push({ kind: 'h', text: heading[1] })
    else if (bullet) {
      if (last?.kind === 'ul') last.items.push(bullet[1])
      else blocks.push({ kind: 'ul', items: [bullet[1]] })
    } else if (numbered) {
      if (last?.kind === 'ol') last.items.push(numbered[1])
      else blocks.push({ kind: 'ol', items: [numbered[1]] })
    } else blocks.push({ kind: 'p', text: line })
  }
  return blocks
}

export function SafeMarkdown({ source }: { source: string }) {
  const blocks = parse(source)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25, fontSize: 15, lineHeight: 1.55, overflowWrap: 'anywhere' }}>
      {blocks.map((b, i) => {
        const key = `b${i}`
        if (b.kind === 'h') {
          return (
            <Box component="h3" key={key} sx={{ m: 0, mt: 1, fontSize: 16, fontWeight: 700 }}>
              {inline(b.text, key)}
            </Box>
          )
        }
        if (b.kind === 'p') return <Box component="p" key={key} sx={{ m: 0 }}>{inline(b.text, key)}</Box>
        return (
          <Box component={b.kind} key={key} sx={{ m: 0, pl: 3 }}>
            {b.items.map((item, j) => (
              <li key={`${key}-${j}`}>{inline(item, `${key}-${j}`)}</li>
            ))}
          </Box>
        )
      })}
    </Box>
  )
}
