"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from "react"
import { Dialog as DialogPrimitive } from "radix-ui"
import {
  AlertTriangle,
  Check,
  ImagePlus,
  Images,
  Link2,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from "lucide-react"
import { MAX_UPLOAD_BYTES, type StudioAsset } from "@/lib/studio"

export interface AssetSelection {
  url: string
  name: string
}

interface AssetPickerProps {
  currentSrc?: string
  onSelect: (selection: AssetSelection) => void
  onClose: () => void
}

const ACCEPTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
]

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function errorMessage(value: unknown, fallback: string): string {
  if (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "string"
  ) {
    return value.error
  }
  return fallback
}

function validateImageUrl(value: string): string | null {
  const url = value.trim()
  if (!url) return "请输入图片地址"
  if (url.length > 2048) return "图片地址不能超过 2048 个字符"
  if (!url.startsWith("/") && !url.startsWith("https://") && !url.startsWith("http://")) {
    return "图片地址需以 /、http:// 或 https:// 开头"
  }
  return null
}

function nameFromUrl(url: string): string {
  try {
    const pathname = new URL(url, "http://studio.local").pathname
    const last = pathname.split("/").filter(Boolean).pop() ?? "图片"
    return decodeURIComponent(last).replace(/\.[^.]+$/, "") || "图片"
  } catch {
    return "图片"
  }
}

async function requestAssets(): Promise<StudioAsset[]> {
  const response = await fetch("/api/assets", { cache: "no-store" })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(errorMessage(data, "素材读取失败，请稍后重试。"))
  }
  const list =
    typeof data === "object" && data !== null && "assets" in data
      ? data.assets
      : null
  if (!Array.isArray(list)) {
    throw new Error("素材列表格式不正确，请刷新重试。")
  }
  return list as StudioAsset[]
}

export function AssetPicker({
  currentSrc = "",
  onSelect,
  onClose,
}: AssetPickerProps) {
  const [assets, setAssets] = useState<StudioAsset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [urlInput, setUrlInput] = useState(currentSrc)
  const [urlError, setUrlError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadAssets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setAssets(await requestAssets())
    } catch (err) {
      setError(err instanceof Error ? err.message : "素材读取失败，请稍后重试。")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void requestAssets()
      .then((list) => {
        if (active) setAssets(list)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "素材读取失败，请稍后重试。"
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function uploadFile(file: File) {
    if (uploading) return
    setUploadError(null)

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setUploadError("仅支持 PNG、JPG、WebP、GIF、AVIF 图片。")
      return
    }
    if (file.size === 0) {
      setUploadError("图片文件是空的，请重新选择。")
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError("图片不能超过 8 MB，请压缩后再上传。")
      return
    }

    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      const response = await fetch("/api/assets", {
        method: "POST",
        body: form,
      })
      const data: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(
          errorMessage(data, "上传失败，素材尚未保存。请检查文件后重试。")
        )
      }
      const uploaded =
        typeof data === "object" && data !== null && "asset" in data
          ? data.asset
          : null
      if (
        typeof uploaded !== "object" ||
        uploaded === null ||
        !("url" in uploaded) ||
        typeof uploaded.url !== "string"
      ) {
        throw new Error("上传失败，素材尚未保存。请检查文件后重试。")
      }
      const asset = uploaded as StudioAsset
      setAssets((previous) => [
        asset,
        ...previous.filter((item) => item.id !== asset.id),
      ])
      onSelect({ url: asset.url, name: asset.name })
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "上传失败，素材尚未保存。请检查文件后重试。"
      )
    } finally {
      setUploading(false)
    }
  }

  function handleFileInput(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (file) void uploadFile(file)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragActive(false)
    const file = event.dataTransfer.files?.[0]
    if (file) void uploadFile(file)
  }

  function selectUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = validateImageUrl(urlInput)
    if (message) {
      setUrlError(message)
      return
    }
    const url = urlInput.trim()
    setUrlError(null)
    onSelect({ url, name: nameFromUrl(url) })
  }

  const uploaded = assets.filter((asset) => asset.source === "upload")
  const builtin = assets.filter((asset) => asset.source !== "upload")

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="studio-overlay-in fixed inset-0 z-[65] bg-[#020607]/85 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className="studio-desk fixed top-1/2 left-1/2 z-[70] flex max-h-[calc(100dvh-24px)] w-[calc(100vw-24px)] max-w-[900px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-[3px] border border-[#2c5057] bg-[#071013] text-[#E8F6F4] shadow-[0_24px_90px_rgba(0,0,0,0.72)] focus:outline-none">
          <header className="flex shrink-0 items-start gap-3 border-b border-[#1d383d] bg-[#081417] px-4 py-3.5 sm:px-5">
            <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-[#54E4EC]/35 bg-[#0d2329] text-[#54E4EC]">
              <Images className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogPrimitive.Title className="text-[15px] font-semibold tracking-[0.04em] text-[#E8F6F4]">
                素材库
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-0.5 text-[11px] leading-relaxed text-[#88A3A6]">
                上传新图片，或从已有素材中选择。选中的图片会放入当前图片块。
              </DialogPrimitive.Description>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭素材库"
              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[2px] border border-transparent text-[#8CA8AA] transition-colors hover:border-[#29454a] hover:bg-[#102328] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="studio-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            <div
              onDragOver={(event) => {
                event.preventDefault()
                if (!uploading) setDragActive(true)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setDragActive(false)
                }
              }}
              onDrop={handleDrop}
              className={`rounded-[2px] border border-dashed px-4 py-4 text-center transition-colors sm:py-5 ${
                dragActive
                  ? "border-[#54E4EC] bg-[#0d2a31]"
                  : "border-[#2a484e] bg-[#081417]"
              }`}
            >
              <input
                ref={fileInputRef}
                id="studio-asset-upload"
                type="file"
                tabIndex={-1}
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                onChange={handleFileInput}
                className="sr-only"
              />
              <Upload
                className={`mx-auto h-5 w-5 ${dragActive ? "text-[#54E4EC]" : "text-[#64888C]"}`}
                aria-hidden="true"
              />
              <p className="mt-2 text-xs text-[#D3E6E6]">
                {uploading
                  ? "正在上传图片…"
                  : dragActive
                    ? "松开鼠标即可上传"
                    : "把图片拖到这里，或点击上传"}
              </p>
              <p className="mt-1 text-[10px] leading-relaxed text-[#789396]">
                PNG / JPG / WebP / GIF / AVIF，单张不超过 8 MB
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#2c6068] bg-[#0f282e] px-3 text-[11px] font-medium text-[#C9F6F7] transition-colors hover:border-[#54E4EC] hover:bg-[#143740] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60 disabled:cursor-wait disabled:opacity-60"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {uploading ? "上传中…" : "选择图片上传"}
              </button>
              {uploadError && (
                <p
                  role="alert"
                  className="mx-auto mt-3 flex max-w-[440px] items-start justify-center gap-1.5 text-left text-[11px] leading-relaxed text-[#F3B695]"
                >
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{uploadError}</span>
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between gap-2">
              <h3 className="studio-label text-[10px] text-[#93B1B4]">
                YOUR ASSETS / 已有素材
              </h3>
              <button
                type="button"
                onClick={() => void loadAssets()}
                disabled={loading}
                aria-label="刷新素材库"
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-[2px] border border-transparent px-1.5 text-[10px] text-[#8BA7AA] transition-colors hover:border-[#29454a] hover:bg-[#0d1e22] hover:text-[#CFEAEB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60 disabled:cursor-wait disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                刷新
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-2 flex flex-wrap items-center gap-2 rounded-[2px] border border-[#6b572f] bg-[#151108]/75 px-3 py-2 text-[11px] text-[#FFD895]"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1">{error}</span>
                <button
                  type="button"
                  onClick={() => void loadAssets()}
                  className="h-7 cursor-pointer rounded-[2px] border border-[#6b572f] px-2 text-[10px] hover:bg-[#261e10] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFBF5A]/60"
                >
                  重试
                </button>
              </div>
            )}

            {loading && assets.length === 0 ? (
              <div
                className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
                role="status"
                aria-label="正在读取素材"
              >
                {[0, 1, 2].map((item) => (
                  <div
                    key={item}
                    className="animate-pulse overflow-hidden rounded-[2px] border border-[#183034] bg-[#091619]"
                  >
                    <div className="h-[104px] bg-[#0d1d21]" />
                    <div className="space-y-2 border-t border-[#183034] px-2 py-2">
                      <div className="h-2 w-2/3 rounded-sm bg-[#173036]" />
                      <div className="h-2 w-1/3 rounded-sm bg-[#12262b]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : assets.length === 0 && !error ? (
              <p className="mt-3 rounded-[2px] border border-dashed border-[#243d42] px-3 py-5 text-center text-[11px] text-[#789396]">
                还没有可用素材，上传第一张图片吧。
              </p>
            ) : (
              <div className="mt-2 space-y-4">
                {uploaded.length > 0 && (
                  <section aria-label="上传的素材">
                    <h4 className="mb-1.5 text-[10px] text-[#789396]">
                      上传的素材 · {uploaded.length}
                    </h4>
                    <AssetGrid
                      assets={uploaded}
                      currentSrc={currentSrc}
                      onSelect={onSelect}
                    />
                  </section>
                )}
                {builtin.length > 0 && (
                  <section aria-label="项目自有素材">
                    <h4 className="mb-1.5 text-[10px] text-[#789396]">
                      项目自有素材 · {builtin.length}
                    </h4>
                    <AssetGrid
                      assets={builtin}
                      currentSrc={currentSrc}
                      onSelect={onSelect}
                    />
                  </section>
                )}
              </div>
            )}
          </div>

          <footer className="shrink-0 border-t border-[#1d383d] bg-[#081114] px-4 py-3 sm:px-5 sm:py-3.5">
            <form onSubmit={selectUrl} noValidate>
              <label
                htmlFor="studio-asset-url"
                className="text-[10px] font-medium text-[#A2BCBE]"
              >
                或使用图片地址
              </label>
              <div className="mt-1.5 flex gap-1.5">
                <div className="relative min-w-0 flex-1">
                  <Link2
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64888C]"
                    aria-hidden="true"
                  />
                  <input
                    id="studio-asset-url"
                    value={urlInput}
                    onChange={(event) => {
                      setUrlInput(event.target.value)
                      if (urlError) setUrlError(null)
                    }}
                    placeholder="/character_sprite/example.png 或 https://…"
                    aria-invalid={urlError ? "true" : undefined}
                    aria-describedby="studio-asset-url-help"
                    className={`h-9 w-full rounded-[2px] border bg-[#050C0E] pr-2.5 pl-8 font-mono text-[11px] text-[#D9EBEA] placeholder:text-[#4D696C] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#54E4EC]/60 ${
                      urlError ? "border-[#9B6B3B]" : "border-[#203B40]"
                    }`}
                  />
                </div>
                <button
                  type="submit"
                  className="h-9 shrink-0 cursor-pointer rounded-[2px] border border-[#2c6068] bg-[#0f282e] px-3 text-[11px] text-[#C9F6F7] transition-colors hover:border-[#54E4EC] hover:bg-[#143740] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60"
                >
                  使用此地址
                </button>
              </div>
              {urlError ? (
                <p role="alert" className="mt-1.5 text-[10px] text-[#FFBF5A]">
                  {urlError}
                </p>
              ) : (
                <p id="studio-asset-url-help" className="mt-1.5 text-[10px] leading-relaxed text-[#698589]">
                  支持站内路径（以 / 开头）或 http(s) 图片链接。请确保观众端也能访问该链接。
                </p>
              )}
            </form>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function AssetGrid({
  assets,
  currentSrc,
  onSelect,
}: {
  assets: StudioAsset[]
  currentSrc: string
  onSelect: (selection: AssetSelection) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {assets.map((asset) => {
        const selected = currentSrc === asset.url
        return (
          <button
            key={asset.id}
            type="button"
            onClick={() => onSelect({ url: asset.url, name: asset.name })}
            aria-label={`使用素材：${asset.name}`}
            title={asset.name}
            className={`group relative cursor-pointer overflow-hidden rounded-[2px] border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/65 ${
              selected
                ? "border-[#54E4EC] bg-[#0e252b]"
                : "border-[#1d363b] bg-[#091619] hover:border-[#54E4EC]/60 hover:bg-[#0d1e22]"
            }`}
          >
            <div className="studio-checker flex h-[108px] w-full items-center justify-center overflow-hidden sm:h-[120px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={asset.url}
                alt=""
                loading="lazy"
                className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </div>
            <div className="border-t border-[#183034] px-2 py-1.5">
              <p className="truncate text-[11px] text-[#D6E8E8]">{asset.name}</p>
              <p className="mt-0.5 flex items-center justify-between gap-2 text-[9px] text-[#789396]">
                <span>{asset.source === "upload" ? "上传素材" : "内置素材"}</span>
                <span className="font-mono">{formatBytes(asset.size)}</span>
              </p>
            </div>
            {selected && (
              <span className="absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#54E4EC] text-[#041013]">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
