import { createHash, randomUUID } from "node:crypto"
import fs from "node:fs/promises"
import path from "node:path"
import { THEME_META, type StudioBlock, type StudioDocument } from "@/lib/studio"

export const HISTORY_DIR = path.join(process.cwd(), "data", "history")
export const HISTORY_MERGE_WINDOW_MS = 10 * 60 * 1000

const MARKER_REGEX =
  /^<!-- studio-history:v1 savedAt="([^"]+)" hash="([a-f0-9]{64})" -->$/gm

let writeQueue: Promise<void> = Promise.resolve()

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function formatLocalTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function formatLocalIso(date: Date): string {
  const offsetMin = -date.getTimezoneOffset()
  const sign = offsetMin >= 0 ? "+" : "-"
  const absOffset = Math.abs(offsetMin)
  const offsetHours = pad(Math.floor(absOffset / 60))
  const offsetMinutes = pad(absOffset % 60)
  return `${formatLocalDate(date)}T${formatLocalTime(date)}${sign}${offsetHours}:${offsetMinutes}`
}

export function hashStudioDocument(document: StudioDocument): string {
  return createHash("sha256").update(JSON.stringify(document)).digest("hex")
}

function renderBlocks(blocks: StudioBlock[]): string {
  if (blocks.length === 0) return "_（无内容块）_"

  const parts: string[] = []
  let previousType: StudioBlock["type"] | null = null

  for (const block of blocks) {
    let rendered: string
    if (block.type === "text") {
      rendered = block.content
    } else if (block.type === "task") {
      const indent = "  ".repeat(block.level)
      rendered = `${indent}- [${block.checked ? "x" : " "}] ${block.text}`
    } else if (block.type === "image") {
      rendered = `![${block.alt || "公告图片"}](${block.src})`
    } else {
      rendered = "---"
    }

    if (parts.length > 0) {
      parts.push(
        previousType === "task" && block.type === "task" ? "\n" : "\n\n"
      )
    }
    parts.push(rendered)
    previousType = block.type
  }

  return parts.join("")
}

export function renderHistoryEntry(
  document: StudioDocument,
  savedAt: Date,
  hash: string
): string {
  const enabledCount = document.slides.filter((slide) => slide.enabled).length
  const intervalSeconds = Math.round(document.interval / 1000)
  const autoPlayLabel = document.autoPlay
    ? `开启（每 ${intervalSeconds} 秒）`
    : "关闭"

  const lines: string[] = [
    `<!-- studio-history:v1 savedAt="${formatLocalIso(savedAt)}" hash="${hash}" -->`,
    `## ${formatLocalTime(savedAt)}`,
    "",
    `> 自动轮播：${autoPlayLabel} · 状态栏：\`${document.techScannerText}\` · 共 ${document.slides.length} 条（上屏 ${enabledCount} 条）`,
  ]

  if (document.slides.length === 0) {
    lines.push("", "_（暂无公告）_")
  } else {
    document.slides.forEach((slide, index) => {
      const themeLabel = THEME_META[slide.theme].label
      const statusPrefix = slide.enabled ? "" : "[已隐藏] "
      lines.push(
        "",
        `### ${index + 1}. ${statusPrefix}${slide.title} \`${themeLabel}\``,
        "",
        renderBlocks(slide.blocks)
      )
    })
  }

  return `${lines.join("\n")}\n`
}

export type ArchiveOutcome = "created" | "appended" | "merged" | "skipped"

export interface MergeHistoryResult {
  content: string
  outcome: ArchiveOutcome
}

export function mergeDailyHistoryContent(
  existing: string | null,
  document: StudioDocument,
  now: Date = new Date(),
  mergeWindowMs: number = HISTORY_MERGE_WINDOW_MS
): MergeHistoryResult {
  const hash = hashStudioDocument(document)
  const entry = renderHistoryEntry(document, now, hash)

  if (existing === null || existing.trim() === "") {
    const header = `# 直播公告历史 · ${formatLocalDate(now)}\n\n`
    return { content: `${header}${entry}`, outcome: "created" }
  }

  const matches = Array.from(existing.matchAll(MARKER_REGEX))
  const lastMatch = matches.at(-1)

  if (lastMatch && lastMatch.index !== undefined) {
    const lastSavedAtMs = Date.parse(lastMatch[1])
    const lastHash = lastMatch[2]

    if (lastHash === hash) {
      return { content: existing, outcome: "skipped" }
    }

    if (
      Number.isFinite(lastSavedAtMs) &&
      now.getTime() - lastSavedAtMs >= 0 &&
      now.getTime() - lastSavedAtMs < mergeWindowMs
    ) {
      const prefix = existing.slice(0, lastMatch.index)
      return { content: `${prefix}${entry}`, outcome: "merged" }
    }
  }

  const separator = existing.endsWith("\n\n")
    ? ""
    : existing.endsWith("\n")
      ? "\n"
      : "\n\n"
  return { content: `${existing}${separator}${entry}`, outcome: "appended" }
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  )
}

export interface ArchiveOptions {
  historyDir?: string
  now?: Date
  mergeWindowMs?: number
}

export function archiveStudioHistory(
  document: StudioDocument,
  options: ArchiveOptions = {}
): Promise<{ filePath: string; outcome: ArchiveOutcome }> {
  const task = writeQueue.then(async () => {
    const historyDir = options.historyDir ?? HISTORY_DIR
    const now = options.now ?? new Date()
    const mergeWindowMs = options.mergeWindowMs ?? HISTORY_MERGE_WINDOW_MS
    const filePath = path.join(historyDir, `${formatLocalDate(now)}.md`)

    let existing: string | null = null
    try {
      existing = await fs.readFile(filePath, "utf8")
    } catch (error) {
      if (!isMissingFile(error)) throw error
    }

    const { content, outcome } = mergeDailyHistoryContent(
      existing,
      document,
      now,
      mergeWindowMs
    )

    if (outcome === "skipped") {
      return { filePath, outcome }
    }

    await fs.mkdir(historyDir, { recursive: true })
    const tempFile = `${filePath}.${process.pid}.${Date.now()}.${randomUUID().slice(0, 6)}.tmp`
    try {
      await fs.writeFile(tempFile, content, "utf8")
      await fs.rename(tempFile, filePath)
    } catch (error) {
      await fs.rm(tempFile, { force: true }).catch(() => undefined)
      throw error
    }

    return { filePath, outcome }
  })

  writeQueue = task.then(
    () => undefined,
    () => undefined
  )

  return task
}
