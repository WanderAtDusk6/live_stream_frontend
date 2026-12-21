import { z } from "zod"

export const THEME_IDS = [
  "tech-blue",
  "tech-purple",
  "tech-green",
  "tech-red",
] as const

export type Theme = (typeof THEME_IDS)[number]

export const THEME_META: Record<
  Theme,
  { label: string; accent: string; text: string; border: string; wash: string }
> = {
  "tech-blue": {
    label: "冰蓝",
    accent: "#00f0ff",
    text: "#b0e5ff",
    border: "rgba(0,240,255,0.34)",
    wash: "rgba(10,31,37,0.88)",
  },
  "tech-purple": {
    label: "紫电",
    accent: "#c864ff",
    text: "#e0c8ff",
    border: "rgba(200,100,255,0.34)",
    wash: "rgba(37,10,37,0.88)",
  },
  "tech-green": {
    label: "荧光",
    accent: "#00ff88",
    text: "#c8ffe0",
    border: "rgba(0,255,136,0.34)",
    wash: "rgba(10,37,10,0.88)",
  },
  "tech-red": {
    label: "绯红",
    accent: "#ff6464",
    text: "#ffc8c8",
    border: "rgba(255,100,100,0.34)",
    wash: "rgba(37,10,10,0.88)",
  },
}

const imageSrcSchema = z
  .string()
  .trim()
  .min(1, "请选择一张图片")
  .max(2048)
  .refine(
    (value) =>
      value.startsWith("/") ||
      value.startsWith("https://") ||
      value.startsWith("http://"),
    "图片地址需以 /、http:// 或 https:// 开头"
  )

export const textBlockSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.literal("text"),
  content: z.string().max(500),
})

export const taskBlockSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.literal("task"),
  text: z.string().max(200),
  checked: z.boolean(),
  level: z.number().int().min(0).max(2),
})

export const dividerBlockSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.literal("divider"),
})

export const imageBlockSchema = z.object({
  id: z.string().min(1).max(100),
  type: z.literal("image"),
  src: imageSrcSchema,
  alt: z.string().max(120),
})

export const studioBlockSchema = z.discriminatedUnion("type", [
  textBlockSchema,
  taskBlockSchema,
  dividerBlockSchema,
  imageBlockSchema,
])

export const studioSlideSchema = z.object({
  id: z.string().min(1).max(100),
  title: z.string().trim().min(1, "公告标题不能为空").max(48, "标题最多 48 个字"),
  theme: z.enum(THEME_IDS),
  enabled: z.boolean(),
  blocks: z.array(studioBlockSchema).max(30, "单条公告最多 30 个内容块"),
})

export const studioDocumentSchema = z.object({
  version: z.literal(1),
  techScannerText: z.string().trim().max(80),
  autoPlay: z.boolean(),
  interval: z
    .number()
    .int()
    .min(2000, "轮播间隔不能少于 2 秒")
    .max(120000, "轮播间隔不能超过 120 秒"),
  slides: z.array(studioSlideSchema).max(30, "最多保留 30 条公告"),
})

export type TextBlock = z.infer<typeof textBlockSchema>
export type TaskBlock = z.infer<typeof taskBlockSchema>
export type DividerBlock = z.infer<typeof dividerBlockSchema>
export type ImageBlock = z.infer<typeof imageBlockSchema>
export type StudioBlock = z.infer<typeof studioBlockSchema>
export type StudioSlide = z.infer<typeof studioSlideSchema>
export type StudioDocument = z.infer<typeof studioDocumentSchema>

export interface ScreenShareConfig {
  video: {
    cursor: string
    displaySurface: "monitor" | "window" | "browser"
  }
  audio: boolean
  pictureInPicture: boolean
}

export interface StudioConfig extends StudioDocument {
  screenShare: ScreenShareConfig
}

export interface StudioAsset {
  id: string
  name: string
  url: string
  size: number
  createdAt: number
  source: "upload" | "builtin"
}

export const SCREEN_SHARE_CONFIG: ScreenShareConfig = {
  video: {
    cursor: "always",
    displaySurface: "monitor",
  },
  audio: false,
  pictureInPicture: false,
}

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
export const MAX_SLIDES = 30
export const MAX_BLOCKS_PER_SLIDE = 30
export const TITLE_LIMIT = 48
export const TEXT_LIMIT = 500
export const TASK_LIMIT = 200
export const ALT_LIMIT = 120

export function createId(prefix: string): string {
  const uuid =
    typeof globalThis.crypto?.randomUUID === "function"
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}_${uuid}`
}

export function createSlide(theme: Theme = "tech-blue"): StudioSlide {
  return {
    id: createId("slide"),
    title: "新公告",
    theme,
    enabled: true,
    blocks: [{ id: createId("block"), type: "text", content: "" }],
  }
}

export function cloneDocument(document: StudioDocument): StudioDocument {
  return structuredClone(document)
}

export function toStudioDocument(config: StudioDocument): StudioDocument {
  return {
    version: 1,
    techScannerText: config.techScannerText,
    autoPlay: config.autoPlay,
    interval: config.interval,
    slides: structuredClone(config.slides),
  }
}

export function prepareDocumentForSave(
  document: StudioDocument
): StudioDocument {
  return {
    version: 1,
    techScannerText: document.techScannerText.trim() || "SYSTEM ONLINE",
    autoPlay: document.autoPlay,
    interval: Math.min(
      120000,
      Math.max(2000, Math.round(document.interval / 1000) * 1000)
    ),
    slides: document.slides.map((slide) => ({
      ...slide,
      title: slide.title.trim(),
      blocks: slide.blocks.flatMap((block): StudioBlock[] => {
        if (block.type === "text") {
          const content = block.content.trim()
          return content ? [{ ...block, content }] : []
        }
        if (block.type === "task") {
          const text = block.text.trim()
          return text ? [{ ...block, text }] : []
        }
        if (block.type === "image") {
          const src = block.src.trim()
          return src ? [{ ...block, src, alt: block.alt.trim() }] : []
        }
        return [block]
      }),
    })),
  }
}
