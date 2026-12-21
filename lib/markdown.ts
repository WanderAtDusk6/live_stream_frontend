import { createId, type StudioBlock } from "@/lib/studio"

/**
 * Converts the legacy Markdown notes into the editable block format.
 * The old files are kept untouched as a read-only migration source.
 */
export function parseMarkdownToBlocks(markdown: string): {
  title: string
  blocks: StudioBlock[]
} {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n")
  const blocks: StudioBlock[] = []
  let title = ""
  let inComment = false

  for (const rawLine of lines) {
    let line = rawLine

    // Strip single-line and multi-line HTML comments before parsing content.
    if (inComment) {
      const end = line.indexOf("-->")
      if (end === -1) continue
      inComment = false
      line = line.slice(end + 3)
    }

    while (line.includes("<!--")) {
      const start = line.indexOf("<!--")
      const end = line.indexOf("-->", start + 4)
      if (end === -1) {
        inComment = true
        line = line.slice(0, start)
        break
      }
      line = line.slice(0, start) + line.slice(end + 3)
    }

    const trimmed = line.trim()
    if (!trimmed) continue

    if (trimmed.startsWith("# ")) {
      title = trimmed.replace(/^#\s+/, "").trim()
      continue
    }

    if (/^-{3,}$/.test(trimmed)) {
      blocks.push({ id: createId("block"), type: "divider" })
      continue
    }

    const taskMatch = line.match(/^(\s*)- \[([ xX])\] (.+)$/)
    if (taskMatch) {
      const level = Math.min(2, Math.floor(taskMatch[1].length / 2))
      blocks.push({
        id: createId("block"),
        type: "task",
        text: taskMatch[3].trim(),
        checked: taskMatch[2].toLowerCase() === "x",
        level,
      })
      continue
    }

    blocks.push({
      id: createId("block"),
      type: "text",
      content: trimmed.replace(/^>\s*/, ""),
    })
  }

  return { title, blocks }
}
