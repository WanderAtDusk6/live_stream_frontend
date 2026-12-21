import fs from "node:fs/promises"
import path from "node:path"
import { randomUUID } from "node:crypto"
import { parseMarkdownToBlocks } from "@/lib/markdown"
import {
  SCREEN_SHARE_CONFIG,
  createId,
  prepareDocumentForSave,
  studioDocumentSchema,
  type StudioAsset,
  type StudioBlock,
  type StudioConfig,
  type StudioDocument,
  type StudioSlide,
  type Theme,
} from "@/lib/studio"

const DATA_DIR = path.join(process.cwd(), "data")
const STUDIO_FILE = path.join(DATA_DIR, "studio.json")
const LEGACY_CONFIG_FILE = path.join(DATA_DIR, "config.json")
const PUBLIC_DIR = path.join(process.cwd(), "public")
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads")
const UPLOAD_MANIFEST = path.join(UPLOADS_DIR, ".manifest.json")

interface UploadManifest {
  [fileName: string]: { name: string }
}

async function readUploadManifest(): Promise<UploadManifest> {
  try {
    const raw: unknown = JSON.parse(await fs.readFile(UPLOAD_MANIFEST, "utf8"))
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return {}
    const manifest: UploadManifest = {}
    for (const [fileName, value] of Object.entries(raw)) {
      if (
        typeof value === "object" &&
        value !== null &&
        "name" in value &&
        typeof value.name === "string"
      ) {
        manifest[fileName] = { name: value.name }
      }
    }
    return manifest
  } catch {
    return {}
  }
}

async function rememberUploadName(fileName: string, name: string): Promise<void> {
  const manifest = await readUploadManifest()
  manifest[fileName] = { name }
  const tempFile = `${UPLOAD_MANIFEST}.${process.pid}.${Date.now()}.tmp`
  try {
    await fs.writeFile(tempFile, JSON.stringify(manifest, null, 2), "utf8")
    await fs.rename(tempFile, UPLOAD_MANIFEST)
  } catch (error) {
    await fs.rm(tempFile, { force: true }).catch(() => undefined)
    throw error
  }
}

export const IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
}

const MIME_TO_EXT: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
}

const LEGACY_FILES: Record<number, string> = {
  1: "carousel-1-about.md",
  2: "carousel-2-live.md",
  3: "carousel-3-tasks.md",
  4: "carousel-4-avatar.md",
}

interface LegacyCarouselConfig {
  id: number
  title?: string
  theme?: Theme
  image?: string
}

interface LegacyConfig {
  techScannerText?: string
  carouselAutoPlay?: boolean
  carouselInterval?: number
  carousel?: LegacyCarouselConfig[]
}

function isMissingFile(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ENOENT"
  )
}

export function isAllowedImageExtension(fileName: string): boolean {
  return Object.hasOwn(IMAGE_MIME_BY_EXT, path.extname(fileName).toLowerCase())
}

export function extensionForMime(mime: string): string | null {
  return MIME_TO_EXT[mime.toLowerCase()] ?? null
}

export async function readStudioDocument(): Promise<StudioDocument> {
  try {
    const raw = await fs.readFile(STUDIO_FILE, "utf8")
    return studioDocumentSchema.parse(JSON.parse(raw))
  } catch (error) {
    if (!isMissingFile(error)) throw error
  }

  const legacy = await migrateLegacyContent()
  await writeStudioDocument(legacy)
  return legacy
}

export async function readStudioConfig(): Promise<StudioConfig> {
  const document = await readStudioDocument()
  return { ...document, screenShare: SCREEN_SHARE_CONFIG }
}

export async function writeStudioDocument(
  input: StudioDocument
): Promise<StudioDocument> {
  const document = studioDocumentSchema.parse(prepareDocumentForSave(input))
  await fs.mkdir(DATA_DIR, { recursive: true })
  const tempFile = `${STUDIO_FILE}.${process.pid}.${Date.now()}.tmp`
  try {
    await fs.writeFile(tempFile, `${JSON.stringify(document, null, 2)}\n`, "utf8")
    await fs.rename(tempFile, STUDIO_FILE)
  } catch (error) {
    await fs.rm(tempFile, { force: true }).catch(() => undefined)
    throw error
  }
  return document
}

async function migrateLegacyContent(): Promise<StudioDocument> {
  let legacy: LegacyConfig = {}
  try {
    legacy = JSON.parse(
      await fs.readFile(LEGACY_CONFIG_FILE, "utf8")
    ) as LegacyConfig
  } catch (error) {
    if (!isMissingFile(error)) throw error
  }

  const slides: StudioSlide[] = []
  for (const [idText, fileName] of Object.entries(LEGACY_FILES)) {
    const id = Number(idText)
    let markdown = ""
    try {
      markdown = await fs.readFile(path.join(DATA_DIR, fileName), "utf8")
    } catch (error) {
      if (!isMissingFile(error)) throw error
    }

    const parsed = parseMarkdownToBlocks(markdown)
    const card = legacy.carousel?.find((item) => item.id === id)
    const title = card?.title?.trim() || parsed.title || "未命名公告"
    const blocks: StudioBlock[] = [...parsed.blocks]

    if (card?.image?.trim()) {
      blocks.unshift({
        id: createId("block"),
        type: "image",
        src: card.image.trim(),
        alt: title,
      })
    }

    slides.push({
      id: `legacy-${id}`,
      title,
      theme: card?.theme ?? "tech-blue",
      enabled: true,
      blocks,
    })
  }

  return studioDocumentSchema.parse({
    version: 1,
    techScannerText: legacy.techScannerText?.trim() || "SYSTEM ONLINE",
    autoPlay: legacy.carouselAutoPlay !== false,
    interval: legacy.carouselInterval || 8000,
    slides,
  })
}

export async function listAssets(): Promise<StudioAsset[]> {
  const assets: StudioAsset[] = []

  try {
    await fs.mkdir(UPLOADS_DIR, { recursive: true })
    const uploadNames = await fs.readdir(UPLOADS_DIR)
    const storedNames = await readUploadManifest()
    for (const name of uploadNames) {
      if (name.startsWith(".") || !isAllowedImageExtension(name)) continue
      const filePath = path.join(UPLOADS_DIR, name)
      try {
        const stat = await fs.stat(filePath)
        if (!stat.isFile()) continue
        assets.push({
          id: `upload:${name}`,
          name: storedNames[name]?.name || name,
          url: `/api/assets/${encodeURIComponent(name)}`,
          size: stat.size,
          createdAt: stat.mtimeMs,
          source: "upload",
        })
      } catch {
        // A file can disappear between readdir and stat; skip it safely.
      }
    }
  } catch (error) {
    if (!isMissingFile(error)) throw error
  }

  assets.sort((a, b) => b.createdAt - a.createdAt)

  try {
    const builtins = await collectBuiltInAssets(PUBLIC_DIR, "")
    assets.push(...builtins)
  } catch (error) {
    if (!isMissingFile(error)) throw error
  }

  return assets
}

async function collectBuiltInAssets(
  directory: string,
  relativeDir: string
): Promise<StudioAsset[]> {
  const result: StudioAsset[] = []
  const entries = await fs.readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue
    const absolute = path.join(directory, entry.name)
    const relative = path.posix.join(relativeDir, entry.name)
    if (entry.isDirectory()) {
      result.push(...(await collectBuiltInAssets(absolute, relative)))
      continue
    }
    if (!entry.isFile() || !isAllowedImageExtension(entry.name)) continue
    const stat = await fs.stat(absolute)
    result.push({
      id: `builtin:${relative}`,
      name: entry.name,
      url: `/${relative}`,
      size: stat.size,
      createdAt: stat.mtimeMs,
      source: "builtin",
    })
  }
  return result.sort((a, b) => a.name.localeCompare(b.name))
}

export async function saveUploadedAsset(
  originalName: string,
  mime: string,
  bytes: Uint8Array
): Promise<StudioAsset> {
  const extension = extensionForMime(mime)
  if (!extension) throw new Error("UNSUPPORTED_IMAGE_TYPE")

  await fs.mkdir(UPLOADS_DIR, { recursive: true })
  const parsed = path.parse(originalName)
  const readableBase = parsed.name
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32)
  const fileName = `${Date.now().toString(36)}-${readableBase || "image"}-${randomUUID().slice(0, 6)}${extension}`
  const filePath = path.join(UPLOADS_DIR, fileName)
  await fs.writeFile(filePath, bytes)
  const stat = await fs.stat(filePath)
  const displayName =
    path.basename(originalName.replaceAll("\\", "/")).trim().slice(0, 120) ||
    fileName
  await rememberUploadName(fileName, displayName).catch(() => undefined)

  return {
    id: `upload:${fileName}`,
    name: displayName,
    url: `/api/assets/${encodeURIComponent(fileName)}`,
    size: stat.size,
    createdAt: stat.mtimeMs,
    source: "upload",
  }
}

export async function readUploadedAsset(
  fileName: string
): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (
    path.basename(fileName) !== fileName ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(fileName) ||
    !isAllowedImageExtension(fileName)
  ) {
    return null
  }
  try {
    const bytes = await fs.readFile(path.join(UPLOADS_DIR, fileName))
    const mime = IMAGE_MIME_BY_EXT[path.extname(fileName).toLowerCase()]
    return { bytes, mime }
  } catch (error) {
    if (isMissingFile(error)) return null
    throw error
  }
}
