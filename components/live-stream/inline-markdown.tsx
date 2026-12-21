import type { ReactNode } from "react"

const INLINE_PATTERN =
  /(\*\*(?=\S)[\s\S]*?(?<=\S)\*\*|\*(?=\S)[^*\n]*?(?<=\S)\*|`[^`\n]+`)/g

/**
 * Safe, tiny inline Markdown renderer for announcement text.
 * Only **bold**, *italic* and `code` are recognised. No raw HTML is injected.
 */
export function InlineMarkdown({ text }: { text: string }) {
  const nodes: ReactNode[] = []
  let lastIndex = 0

  for (const match of text.matchAll(INLINE_PATTERN)) {
    const token = match[0]
    const index = match.index ?? 0
    if (index > lastIndex) nodes.push(text.slice(lastIndex, index))

    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      nodes.push(
        <strong key={index} className="font-bold text-white">
          <InlineMarkdown text={token.slice(2, -2)} />
        </strong>
      )
    } else if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      nodes.push(
        <em key={index}>
          <InlineMarkdown text={token.slice(1, -1)} />
        </em>
      )
    } else if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      nodes.push(
        <code
          key={index}
          className="rounded-sm bg-white/10 px-1 font-mono text-[0.95em]"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else {
      nodes.push(token)
    }

    lastIndex = index + token.length
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex))
  return <>{nodes}</>
}
