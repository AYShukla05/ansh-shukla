import type { ReactNode } from 'react'

const ALLOWED_LOCAL_PATHS = new Set(['/Ansh-Shukla-Resume.pdf'])

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

export function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed || hasControlChar(trimmed)) return null
  if (ALLOWED_LOCAL_PATHS.has(trimmed)) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.toString()
    }
    return null
  } catch {
    return null
  }
}

export function sanitizeImageSrc(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || hasControlChar(trimmed) || trimmed.includes('..')) return null
  if (trimmed.startsWith('/projects/') || trimmed.startsWith('/previews/')) {
    return trimmed
  }
  return null
}

const INLINE_TOKEN_RE = /\[([^\]\n]+)\]\(([^)\n]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`/g

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null
  let idx = 0

  INLINE_TOKEN_RE.lastIndex = 0
  while ((match = INLINE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }

    const [, linkLabel, linkUrl, boldText, codeText] = match
    if (linkLabel !== undefined && linkUrl !== undefined) {
      const safe = sanitizeHref(linkUrl)
      if (safe) {
        nodes.push(
          <a
            key={`${keyPrefix}-a-${idx++}`}
            href={safe}
            target={safe.startsWith('mailto:') ? undefined : '_blank'}
            rel={safe.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
            className="pip-md-link"
          >
            {linkLabel}
          </a>,
        )
      } else {
        nodes.push(linkLabel)
      }
    } else if (boldText !== undefined) {
      nodes.push(<strong key={`${keyPrefix}-b-${idx++}`}>{boldText}</strong>)
    } else if (codeText !== undefined) {
      nodes.push(
        <code key={`${keyPrefix}-c-${idx++}`} className="pip-md-code">
          {codeText}
        </code>,
      )
    }

    lastIndex = INLINE_TOKEN_RE.lastIndex
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return nodes
}

type Block =
  | { type: 'p'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []

  const pushParagraphLine = (line: string) => {
    const prev = blocks[blocks.length - 1]
    if (prev && prev.type === 'p') prev.lines.push(line)
    else blocks.push({ type: 'p', lines: [line] })
  }

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()
    const trimmed = line.trim()

    if (!trimmed) {
      // Force block break on empty line via sentinel check
      if (blocks.length > 0 && blocks[blocks.length - 1].type === 'p') {
        blocks.push({ type: 'p', lines: [] })
      } else if (blocks.length > 0 && blocks[blocks.length - 1].type !== 'p') {
        blocks.push({ type: 'p', lines: [] })
      }
      continue
    }

    const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed)
    if (ulMatch) {
      const prev = blocks[blocks.length - 1]
      if (prev && prev.type === 'ul') prev.items.push(ulMatch[1])
      else blocks.push({ type: 'ul', items: [ulMatch[1]] })
      continue
    }

    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed)
    if (olMatch) {
      const prev = blocks[blocks.length - 1]
      if (prev && prev.type === 'ol') prev.items.push(olMatch[1])
      else blocks.push({ type: 'ol', items: [olMatch[1]] })
      continue
    }

    pushParagraphLine(trimmed)
  }

  return blocks.filter((b) => (b.type === 'p' ? b.lines.length > 0 : b.items.length > 0))
}

/**
 * Pure-React lightweight markdown renderer with strict URL protocol validation.
 * Never uses dangerouslySetInnerHTML.
 */
export function SafeMarkdown({ text }: { text: string }) {
  const blocks = parseBlocks(text)
  if (blocks.length === 0) return null

  return (
    <div className="pip-md">
      {blocks.map((block, i) => {
        if (block.type === 'ul') {
          return (
            <ul key={`ul-${i}`} className="pip-md-list">
              {block.items.map((item, j) => (
                <li key={`uli-${j}`}>{renderInline(item, `ul-${i}-${j}`)}</li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={`ol-${i}`} className="pip-md-list pip-md-list--ordered">
              {block.items.map((item, j) => (
                <li key={`oli-${j}`}>{renderInline(item, `ol-${i}-${j}`)}</li>
              ))}
            </ol>
          )
        }
        return (
          <p key={`p-${i}`} className="pip-md-p">
            {block.lines.map((line, j) => (
              <span key={`pl-${j}`}>
                {j > 0 && <br />}
                {renderInline(line, `p-${i}-${j}`)}
              </span>
            ))}
          </p>
        )
      })}
    </div>
  )
}
