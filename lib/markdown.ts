/**
 * Shared markdown parser for carousel content.
 * Converts simple markdown to structured ContentType[].
 *
 * Supported syntax:
 *   # Heading       → title
 *   ---             → divider
 *   - [ ] task      → unchecked task
 *   - [x] task      → checked task
 *   > quote         → text (quote prefix stripped)
 *   **bold**        → inline bold (preserved as HTML)
 *   *italic*        → inline italic (preserved as HTML)
 *   `code`          → inline code (preserved as HTML)
 */

export type ContentType =
  | { type: "status"; content: string }
  | { type: "text"; content: string; italic?: boolean }
  | {
      type: "task"
      text: string
      checked: boolean
      level: number
      children?: ContentType[]
    }
  | { type: "divider"; content?: never }

function processInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold">$1</strong>')
    .replace(/(?<!\*)\*([^*]+?)\*(?!\*)/g, '<em>$1</em>')
    .replace(/`([^`]+?)`/g, '<code class="rounded-sm bg-white/10 px-1">$1</code>')
}

export function parseMarkdown(
  content: string
): { title: string; content: ContentType[] } {
  const lines = content.replace(/\r\n/g, "\n").split("\n")
  const items: ContentType[] = []
  let title = ""
  let inComment = false

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()
    if (!trimmed) continue

    // HTML comments
    if (trimmed.startsWith("<!--")) {
      inComment = true
      if (trimmed.endsWith("-->")) inComment = false
      continue
    }
    if (inComment) {
      if (trimmed.endsWith("-->")) inComment = false
      continue
    }

    // Heading
    if (trimmed.startsWith("# ")) {
      title = trimmed.replace(/^#\s+/, "").trim()
      continue
    }

    // Comment-out marker: line ending with -->
    if (trimmed.endsWith("-->")) {
      continue
    }

    // Task list item
    const taskMatch = line.match(/^(\s*)- \[([ xX])\] (.+)$/)
    if (taskMatch) {
      const leadingSpaces = taskMatch[1]
      const level = Math.floor(leadingSpaces.length / 2)
      items.push({
        type: "task",
        text: processInlineMarkdown(taskMatch[3]),
        checked: taskMatch[2].toLowerCase() === "x",
        level,
      })
      continue
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteText = trimmed.replace(/^>\s*/, "")
      items.push({ type: "text", content: processInlineMarkdown(quoteText) })
      continue
    }

    // Plain text
    let contentText = trimmed
    let isItalic = false
    if (trimmed.startsWith("*") && trimmed.endsWith("*") && trimmed.length > 2) {
      contentText = trimmed.slice(1, -1)
      isItalic = true
    }
    items.push({
      type: "text",
      content: processInlineMarkdown(contentText),
      italic: isItalic,
    })
  }

  // Build task hierarchy
  const result: ContentType[] = []
  const levelStack: (ContentType & { type: "task" })[] = []

  for (const item of items) {
    if (item.type !== "task") {
      result.push(item)
      continue
    }
    const task = item as ContentType & { type: "task" }

    while (levelStack.length > task.level) {
      levelStack.pop()
    }

    if (task.level === 0) {
      result.push(task)
      levelStack.push(task)
    } else {
      const parent = levelStack[task.level - 1]
      if (parent) {
        if (!parent.children) parent.children = []
        parent.children.push(task)
      }
      levelStack.push(task)
    }
  }

  return { title, content: result }
}
