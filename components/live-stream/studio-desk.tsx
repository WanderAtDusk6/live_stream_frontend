"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import { restrictToVerticalAxis } from "@dnd-kit/modifiers"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS as DndCSS } from "@dnd-kit/utilities"
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  Loader2,
  Plus,
  RadioTower,
  Save,
  Trash2,
  Undo2,
  X,
} from "lucide-react"
import { toast } from "sonner"
import {
  ALT_LIMIT,
  MAX_BLOCKS_PER_SLIDE,
  MAX_SLIDES,
  THEME_IDS,
  THEME_META,
  TITLE_LIMIT,
  cloneDocument,
  createId,
  createSlide,
  prepareDocumentForSave,
  studioDocumentSchema,
  toStudioDocument,
  type StudioBlock,
  type StudioDocument,
  type StudioSlide,
} from "@/lib/studio"
import { AssetPicker, type AssetSelection } from "./asset-picker"
import { useContent } from "./content-context"
import { StudioBlockList } from "./studio-block-editor"
import { TechCarouselCard } from "./tech-carousel-card"

interface RemovedSlide {
  slide: StudioSlide
  index: number
}

type BlockTypeToAdd = "text" | "task" | "image" | "divider"
type SaveDocument = (document: StudioDocument) => Promise<StudioDocument>

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function displayTitle(slide: StudioSlide): string {
  return slide.title.trim() || "未命名公告"
}

function StudioStatusScreen({
  loading,
  error,
  onRetry,
  onBack,
}: {
  loading: boolean
  error: string | null
  onRetry: () => void
  onBack: () => void
}) {
  return (
    <div className="studio-desk flex h-dvh w-full items-center justify-center overflow-hidden bg-[#04090b] p-4 text-[#e8f6f4]">
      <div className="w-full max-w-[420px] rounded-[3px] border border-[#254349] bg-[#081417] p-6 text-center shadow-[0_24px_90px_rgba(0,0,0,0.5)]">
        <span className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#54e4ec]/35 bg-[#0d2329] text-[#54e4ec]">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
        <h1 className="mt-4 text-[17px] font-semibold tracking-[0.04em]">
          公告播控台
        </h1>
        <p
          role={error ? "alert" : "status"}
          className="mt-2 text-xs leading-relaxed text-[#9db6b8]"
        >
          {loading ? "正在读取本机公告…" : error || "暂时读不到公告配置。"}
        </p>
        {!loading && (
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="h-8 cursor-pointer rounded-[2px] border border-[#315258] bg-transparent px-3 text-[11px] text-[#c7e3e4] hover:bg-[#102328] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60"
            >
              返回直播间
            </button>
            <button
              type="button"
              onClick={onRetry}
              className="h-8 cursor-pointer rounded-[2px] border border-[#7cf2f5] bg-[#54e4ec] px-3 text-[11px] font-semibold text-[#031417] hover:bg-[#86f3f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b2ffff]"
            >
              重新读取
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * 独立路由里的公告播控台。只在进入页面时读取一次配置；保存后继续停留
 * 在当前页面，下一次编辑以刚保存到本机的版本为准。
 */
export function AnnouncementStudio() {
  const router = useRouter()
  const { config, loading, error, refresh, saveConfig } = useContent()
  const goToLive = useCallback(() => {
    router.push("/live_stream_ui")
  }, [router])

  if (!config) {
    return (
      <StudioStatusScreen
        loading={loading}
        error={error}
        onRetry={() => void refresh()}
        onBack={goToLive}
      />
    )
  }

  return (
    <StudioDeskSession
      initialDocument={toStudioDocument(config)}
      saveConfig={saveConfig}
      onClose={goToLive}
    />
  )
}

function SortableSlideItem({
  slide,
  index,
  selected,
  onSelect,
  onToggle,
}: {
  slide: StudioSlide
  index: number
  selected: boolean
  onSelect: (id: string) => void
  onToggle: (id: string) => void
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: slide.id })
  const meta = THEME_META[slide.theme]
  const title = displayTitle(slide)

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: DndCSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 20 : undefined,
        boxShadow: selected ? `inset 2px 0 0 ${meta.accent}` : undefined,
      }}
      className={`relative flex overflow-hidden rounded-[2px] border transition-colors ${
        isDragging
          ? "border-[#3b7780] opacity-95 shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
          : selected
            ? "border-[#2e6570] bg-[#0d2328]"
            : "border-[#173035] bg-[#081417] hover:border-[#24454b]"
      }`}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        type="button"
        aria-label={`拖动排序：${title}`}
        title="拖动排序；聚焦后按空格，再用方向键调整"
        className="flex w-7 shrink-0 cursor-grab touch-none items-center justify-center border-r border-[#162b30] text-[#5f7c7f] transition-colors hover:bg-[#102328] hover:text-[#b6dee0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#54e4ec]/60 active:cursor-grabbing"
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={() => onSelect(slide.id)}
        aria-current={selected ? "true" : undefined}
        className="min-w-0 flex-1 cursor-pointer px-2 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#54e4ec]/60"
      >
        <span className="studio-label flex items-center gap-1.5 text-[9px]">
          <span style={{ color: selected ? meta.accent : "#6d8c90" }}>
            {pad(index + 1)}
          </span>
          <span className="text-[#526f73]">/</span>
          <span className="text-[#7b999c]">{meta.label}</span>
        </span>
        <span
          className={`mt-0.5 block truncate text-xs leading-5 ${
            slide.enabled
              ? "text-[#e1f0ef]"
              : "text-[#82999c] line-through decoration-[#476266]"
          }`}
        >
          {title}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[9px] leading-4 text-[#718d90]">
          <span
            aria-hidden="true"
            className={`h-1 w-1 rounded-full ${slide.enabled ? "bg-[#54e4ec]" : "bg-[#987b55]"}`}
          />
          {slide.enabled ? "上屏中" : "已隐藏"}
          <span className="text-[#526d71]">·</span>
          {slide.blocks.length} 个内容块
        </span>
      </button>

      <button
        type="button"
        onClick={() => onToggle(slide.id)}
        aria-pressed={slide.enabled}
        aria-label={`${slide.enabled ? "隐藏" : "显示"}公告：${title}`}
        title={slide.enabled ? "从上屏轮播中隐藏" : "重新加入上屏轮播"}
        className={`flex w-8 shrink-0 cursor-pointer items-center justify-center border-l transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#54e4ec]/60 ${
          slide.enabled
            ? "border-[#183237] text-[#74cdd1] hover:bg-[#11292e] hover:text-[#bdf7f8]"
            : "border-[#182e32] text-[#6f8486] hover:bg-[#112227] hover:text-[#c6d6d6]"
        }`}
      >
        {slide.enabled ? (
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </li>
  )
}

function StudioDeskSession({
  initialDocument,
  saveConfig,
  onClose,
}: {
  initialDocument: StudioDocument
  saveConfig: SaveDocument
  onClose: () => void
}) {
  const [baseline, setBaseline] = useState<StudioDocument>(() =>
    cloneDocument(initialDocument)
  )
  const [draft, setDraft] = useState<StudioDocument>(() =>
    cloneDocument(initialDocument)
  )
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialDocument.slides[0]?.id ?? null
  )
  const [intervalInput, setIntervalInput] = useState(() =>
    String(initialDocument.interval / 1000)
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [lastRemoved, setLastRemoved] = useState<RemovedSlide | null>(null)
  const [pickerBlockId, setPickerBlockId] = useState<string | null>(null)
  const [focusBlockId, setFocusBlockId] = useState<string | null>(null)
  const [confirmingClose, setConfirmingClose] = useState(false)

  const titleInputRef = useRef<HTMLInputElement>(null)
  const intervalInputRef = useRef<HTMLInputElement>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const selectedSlide =
    draft.slides.find((slide) => slide.id === selectedId) ??
    draft.slides[0] ??
    null
  const selectedIndex = selectedSlide
    ? draft.slides.findIndex((slide) => slide.id === selectedSlide.id)
    : -1
  const seconds = Number(intervalInput.trim())
  const intervalValid =
    /^\d{1,3}$/.test(intervalInput.trim()) &&
    Number.isInteger(seconds) &&
    seconds >= 2 &&
    seconds <= 120
  const intervalError = intervalValid
    ? null
    : "请输入 2–120 之间的整数秒"
  const isDirty =
    JSON.stringify(draft) !== JSON.stringify(baseline) ||
    intervalInput !== String(baseline.interval / 1000)
  const atMaxSlides = draft.slides.length >= MAX_SLIDES
  const pickerBlock = pickerBlockId
    ? selectedSlide?.blocks.find((block) => block.id === pickerBlockId)
    : undefined
  const pickerSrc = pickerBlock?.type === "image" ? pickerBlock.src : ""

  useEffect(() => {
    if (!isDirty) return
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warnBeforeLeaving)
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving)
  }, [isDirty])

  const editDraft = useCallback(
    (updater: (previous: StudioDocument) => StudioDocument) => {
      setDraft(updater)
      setSaveError(null)
    },
    []
  )

  function patchSlide(id: string, patch: Partial<StudioSlide>) {
    editDraft((previous) => ({
      ...previous,
      slides: previous.slides.map((slide) =>
        slide.id === id ? { ...slide, ...patch } : slide
      ),
    }))
  }

  function selectSlide(id: string) {
    setSelectedId(id)
    setFocusBlockId(null)
  }

  function addSlide() {
    if (atMaxSlides) return
    const theme = THEME_IDS[draft.slides.length % THEME_IDS.length]
    const nextSlide = createSlide(theme)
    editDraft((previous) => ({
      ...previous,
      slides: [...previous.slides, nextSlide],
    }))
    setSelectedId(nextSlide.id)
    setFocusBlockId(null)
    setLastRemoved(null)
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus()
      titleInputRef.current?.select()
    })
  }

  function duplicateSlide(id: string) {
    if (atMaxSlides) return
    const index = draft.slides.findIndex((slide) => slide.id === id)
    if (index < 0) return
    const source = draft.slides[index]
    const copy: StudioSlide = {
      ...structuredClone(source),
      id: createId("slide"),
      title: `${source.title.trim() || "未命名公告"} 副本`.slice(0, TITLE_LIMIT),
      blocks: source.blocks.map((block) => ({
        ...structuredClone(block),
        id: createId("block"),
      })),
    }
    editDraft((previous) => {
      const slides = [...previous.slides]
      slides.splice(index + 1, 0, copy)
      return { ...previous, slides }
    })
    setSelectedId(copy.id)
    setFocusBlockId(null)
    setLastRemoved(null)
    window.requestAnimationFrame(() => {
      titleInputRef.current?.focus()
      titleInputRef.current?.select()
    })
  }

  function deleteSlide(id: string) {
    const index = draft.slides.findIndex((slide) => slide.id === id)
    if (index < 0) return
    const snapshot = structuredClone(draft.slides[index])
    const remaining = draft.slides.filter((slide) => slide.id !== id)
    editDraft((previous) => ({
      ...previous,
      slides: previous.slides.filter((slide) => slide.id !== id),
    }))
    setLastRemoved({ slide: snapshot, index })
    if (selectedSlide?.id === id) {
      setSelectedId(
        remaining[index]?.id ?? remaining[index - 1]?.id ?? null
      )
    }
    setFocusBlockId(null)
    if (pickerBlockId && snapshot.blocks.some((block) => block.id === pickerBlockId)) {
      setPickerBlockId(null)
    }
  }

  function undoRemove() {
    if (!lastRemoved || atMaxSlides) return
    const { slide, index } = lastRemoved
    editDraft((previous) => {
      if (previous.slides.some((item) => item.id === slide.id)) return previous
      const slides = [...previous.slides]
      slides.splice(Math.min(index, slides.length), 0, structuredClone(slide))
      return { ...previous, slides }
    })
    setSelectedId(slide.id)
    setLastRemoved(null)
    setFocusBlockId(null)
  }

  function toggleSlide(id: string) {
    const slide = draft.slides.find((item) => item.id === id)
    if (slide) patchSlide(id, { enabled: !slide.enabled })
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return
    const oldIndex = draft.slides.findIndex((slide) => slide.id === String(active.id))
    const newIndex = draft.slides.findIndex((slide) => slide.id === String(over.id))
    if (oldIndex < 0 || newIndex < 0) return
    editDraft((previous) => ({
      ...previous,
      slides: arrayMove(previous.slides, oldIndex, newIndex),
    }))
    setLastRemoved(null)
  }

  function changeBlock(blockId: string, next: StudioBlock) {
    if (!selectedSlide) return
    patchSlide(selectedSlide.id, {
      blocks: selectedSlide.blocks.map((block) =>
        block.id === blockId ? next : block
      ),
    })
  }

  function removeBlock(blockId: string) {
    if (!selectedSlide) return
    patchSlide(selectedSlide.id, {
      blocks: selectedSlide.blocks.filter((block) => block.id !== blockId),
    })
    if (pickerBlockId === blockId) setPickerBlockId(null)
  }

  function moveBlock(index: number, direction: -1 | 1) {
    if (!selectedSlide) return
    const target = index + direction
    if (target < 0 || target >= selectedSlide.blocks.length) return
    const blocks = [...selectedSlide.blocks]
    ;[blocks[index], blocks[target]] = [blocks[target], blocks[index]]
    patchSlide(selectedSlide.id, { blocks })
  }

  function addBlock(type: BlockTypeToAdd) {
    if (!selectedSlide) return
    if (selectedSlide.blocks.length >= MAX_BLOCKS_PER_SLIDE) return
    const id = createId("block")
    let block: StudioBlock
    if (type === "text") {
      block = { id, type: "text", content: "" }
    } else if (type === "task") {
      block = { id, type: "task", text: "", checked: false, level: 0 }
    } else if (type === "image") {
      block = { id, type: "image", src: "", alt: "" }
    } else {
      block = { id, type: "divider" }
    }
    patchSlide(selectedSlide.id, {
      blocks: [...selectedSlide.blocks, block],
    })
    if (type === "image") {
      setPickerBlockId(id)
      setFocusBlockId(null)
    } else if (type === "text" || type === "task") {
      setFocusBlockId(id)
    } else {
      setFocusBlockId(null)
    }
  }

  function cancelAssetPicker() {
    const blockId = pickerBlockId
    setPickerBlockId(null)
    if (!blockId) return
    const block = selectedSlide?.blocks.find((item) => item.id === blockId)
    if (block?.type === "image" && !block.src.trim() && selectedSlide) {
      patchSlide(selectedSlide.id, {
        blocks: selectedSlide.blocks.filter((item) => item.id !== blockId),
      })
    }
  }

  function selectAsset(selection: AssetSelection) {
    const blockId = pickerBlockId
    setPickerBlockId(null)
    if (!blockId || !selectedSlide) return
    const name = selection.name.trim()
    const extensionIndex = name.lastIndexOf(".")
    const fallbackAlt =
      (extensionIndex > 0 ? name.slice(0, extensionIndex) : name)
        .trim()
        .slice(0, ALT_LIMIT) || "公告图片"
    patchSlide(selectedSlide.id, {
      blocks: selectedSlide.blocks.map((block) =>
        block.id === blockId && block.type === "image"
          ? {
              ...block,
              src: selection.url,
              alt: block.alt.trim() ? block.alt : fallbackAlt,
            }
          : block
      ),
    })
  }

  const requestClose = useCallback(() => {
    if (saving || pickerBlockId) return
    if (confirmingClose) {
      setConfirmingClose(false)
      return
    }
    if (isDirty) {
      setConfirmingClose(true)
      return
    }
    onClose()
  }, [saving, pickerBlockId, confirmingClose, isDirty, onClose])

  async function handleSave() {
    if (saving) return
    const blankTitleSlide = draft.slides.find(
      (slide) => slide.title.trim().length === 0
    )
    if (blankTitleSlide) {
      setSelectedId(blankTitleSlide.id)
      setFocusBlockId(null)
      setSaveError("有公告标题为空，请填写标题或删除这条公告后再保存。")
      window.requestAnimationFrame(() => {
        titleInputRef.current?.focus()
        titleInputRef.current?.scrollIntoView({ block: "nearest" })
      })
      return
    }
    if (!intervalValid) {
      setSaveError("轮播间隔未设置正确：请输入 2–120 之间的整数秒。")
      intervalInputRef.current?.focus()
      intervalInputRef.current?.select()
      return
    }

    const prepared = prepareDocumentForSave({
      ...draft,
      interval: seconds * 1000,
    })
    const parsed = studioDocumentSchema.safeParse(prepared)
    if (!parsed.success) {
      setSaveError(
        parsed.error.issues[0]?.message ?? "公告内容校验未通过，请检查后重试。"
      )
      return
    }

    setSaving(true)
    setSaveError(null)
    try {
      const saved = await saveConfig(parsed.data)
      const canonical = cloneDocument(toStudioDocument(saved))
      setBaseline(canonical)
      setDraft(cloneDocument(canonical))
      setIntervalInput(String(canonical.interval / 1000))
      setSelectedId((currentId) =>
        canonical.slides.some((slide) => slide.id === currentId)
          ? currentId
          : (canonical.slides[0]?.id ?? null)
      )
      setPickerBlockId(null)
      setLastRemoved(null)
      toast.success("公告已保存并生效", {
        description: "已保存到本机，正在播出的直播间会同步更新。",
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "保存失败，请稍后重试。"
      setSaveError(message)
      toast.error("保存失败，修改尚未发布", { description: message })
    } finally {
      setSaving(false)
    }
  }

  const statusText = saving
    ? "正在发布…"
    : isDirty
      ? "有未保存的修改"
      : "已与线上同步"

  return (
    <div className="studio-desk relative flex h-dvh w-full flex-col overflow-hidden bg-[#04090b] text-[#e8f6f4]">
        <div
          aria-busy={saving}
          className="studio-dialog-in relative mx-auto flex h-full min-h-0 w-full max-w-[1480px] flex-col overflow-hidden bg-[#060d0f] lg:border-x lg:border-[#173237]"
        >
          <header className="flex shrink-0 items-center gap-3 border-b border-[#1d383d] bg-[#081417] px-4 py-3 sm:px-5 sm:py-3.5">
            <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[2px] border border-[#54e4ec]/35 bg-[#0d2329] text-[#54e4ec] sm:inline-flex">
              <RadioTower className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="studio-label flex items-center gap-2 text-[9px] text-[#54e4ec]/85">
                ON-AIR STUDIO
                <span className="hidden h-px w-5 bg-[#2a4a50] sm:block" />
                <span className="hidden text-[#718d90] sm:inline">
                  CONTENT OPERATIONS
                </span>
              </div>
              <h1 className="mt-1 text-[17px] leading-6 font-semibold tracking-[0.04em] text-[#e8f6f4]">
                公告播控台
              </h1>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#88a3a6]">
                编辑、排序并发布直播公告。未保存的修改不会影响正在播出的内容。
              </p>
            </div>
          </header>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleDragEnd}
          >
            <div className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto xl:flex-row xl:overflow-hidden">
              <aside
                aria-label="公告播出队列"
                className="studio-scroll flex max-h-[240px] shrink-0 flex-col overflow-hidden border-b border-[#193237] bg-[#081214] xl:h-full xl:max-h-none xl:w-[250px] xl:border-r xl:border-b-0"
              >
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#142a2e] px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="studio-label text-[9px] text-[#54e4ec]/70">
                      RUN OF SHOW
                    </p>
                    <h3 className="mt-0.5 text-xs font-medium text-[#dcebea]">
                      播出顺序
                      <span className="ml-1.5 font-mono text-[10px] font-normal text-[#779396]">
                        {pad(draft.slides.length)}
                      </span>
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addSlide}
                    disabled={atMaxSlides}
                    title={
                      atMaxSlides
                        ? `最多保留 ${MAX_SLIDES} 条公告`
                        : "新建一条公告"
                    }
                    className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[2px] border border-[#2c6068] bg-[#0f282e] px-2.5 text-[11px] text-[#c9f6f7] transition-colors hover:border-[#54e4ec] hover:bg-[#143740] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    新建
                  </button>
                </div>

                {draft.slides.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center px-4 py-5 text-center">
                    <Layers className="h-5 w-5 text-[#42656a]" aria-hidden="true" />
                    <p className="mt-2 text-[11px] text-[#9bb5b7]">
                      播出队列是空的
                    </p>
                    <p className="mt-1 text-[10px] leading-relaxed text-[#6d8a8d]">
                      点击「新建」添加第一条公告。
                    </p>
                  </div>
                ) : (
                  <div className="studio-scroll min-h-0 flex-1 overflow-y-auto p-2">
                    <SortableContext
                      items={draft.slides.map((slide) => slide.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <ul className="space-y-1" aria-label="公告播出顺序">
                        {draft.slides.map((slide, index) => (
                          <SortableSlideItem
                            key={slide.id}
                            slide={slide}
                            index={index}
                            selected={slide.id === selectedSlide?.id}
                            onSelect={selectSlide}
                            onToggle={toggleSlide}
                          />
                        ))}
                      </ul>
                    </SortableContext>
                  </div>
                )}

                {lastRemoved && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex shrink-0 items-center gap-1.5 border-t border-[#243c40] bg-[#0c1b1f] px-2.5 py-2 text-[10px] text-[#b8d1d2]"
                  >
                    <span className="min-w-0 flex-1 truncate">
                      已移除「{displayTitle(lastRemoved.slide)}」
                    </span>
                    <button
                      type="button"
                      onClick={undoRemove}
                      disabled={atMaxSlides}
                      className="inline-flex h-6 shrink-0 cursor-pointer items-center gap-1 rounded-[2px] border border-[#2c6068] px-1.5 text-[10px] text-[#a5eef0] hover:bg-[#133138] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Undo2 className="h-3 w-3" aria-hidden="true" />
                      撤销
                    </button>
                  </div>
                )}

                {draft.slides.length > 1 && (
                  <p className="hidden shrink-0 border-t border-[#13272b] px-3 py-2 text-[9px] leading-relaxed text-[#5f7d80] xl:block">
                    拖动左侧手柄排序；聚焦手柄后可按空格，再用方向键调整。
                  </p>
                )}
              </aside>

              <main className="min-w-0 p-4 sm:p-5 xl:min-h-0 xl:flex-1 xl:overflow-y-auto">
                {!selectedSlide ? (
                  <div className="flex min-h-[300px] flex-col items-center justify-center rounded-[2px] border border-dashed border-[#243d42] bg-[#071013]/50 px-4 py-6 text-center">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[2px] border border-[#26474c] bg-[#0b1d21] text-[#5e989d]">
                      <Layers className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="mt-3 text-sm text-[#d2e6e5]">
                      还没有可编辑的公告
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#789396]">
                      新建一条公告，开始编排直播时要展示的内容。
                    </p>
                    <button
                      type="button"
                      onClick={addSlide}
                      className="mt-4 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#2c6068] bg-[#0f282e] px-3 text-[11px] text-[#c9f6f7] hover:border-[#54e4ec] hover:bg-[#143740] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      新建第一条公告
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="studio-label text-[10px] text-[#54e4ec]">
                        EDITOR / 公告编辑
                      </span>
                      <span className="font-mono text-[10px] tracking-[0.08em] text-[#6e8b8e]">
                        SLIDE {pad(selectedIndex + 1)} / {pad(draft.slides.length)}
                      </span>
                    </div>

                    <label
                      htmlFor="studio-slide-title"
                      className="mt-3 flex items-center justify-between gap-2 text-[11px] font-medium text-[#a8c1c2]"
                    >
                      <span>公告标题</span>
                      <span className="font-mono text-[10px] font-normal tabular-nums text-[#6f8c8f]">
                        {selectedSlide.title.length} / {TITLE_LIMIT}
                      </span>
                    </label>
                    <input
                      ref={titleInputRef}
                      id="studio-slide-title"
                      value={selectedSlide.title}
                      maxLength={TITLE_LIMIT}
                      onChange={(event) =>
                        patchSlide(selectedSlide.id, { title: event.target.value })
                      }
                      placeholder="例如：今晚的直播安排"
                      aria-invalid={
                        selectedSlide.title.trim() === "" ? "true" : undefined
                      }
                      aria-describedby={
                        selectedSlide.title.trim() === ""
                          ? "studio-title-error"
                          : undefined
                      }
                      className={`mt-1.5 h-10 w-full rounded-[2px] border bg-[#050c0e] px-3 text-sm text-[#e8f6f4] placeholder:text-[#4f6c70] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#54e4ec]/60 ${
                        selectedSlide.title.trim() === ""
                          ? "border-[#936b38]"
                          : "border-[#203b40] focus:border-[#2e626a]"
                      }`}
                    />
                    {selectedSlide.title.trim() === "" && (
                      <p
                        id="studio-title-error"
                        role="alert"
                        className="mt-1.5 flex items-center gap-1 text-[10px] text-[#ffbf5a]"
                      >
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        公告标题不能为空。
                      </p>
                    )}

                    <fieldset className="mt-4">
                      <legend className="text-[11px] font-medium text-[#a8c1c2]">
                        配色主题
                      </legend>
                      <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                        {THEME_IDS.map((themeId) => {
                          const meta = THEME_META[themeId]
                          const active = selectedSlide.theme === themeId
                          return (
                            <button
                              key={themeId}
                              type="button"
                              aria-pressed={active}
                              onClick={() =>
                                patchSlide(selectedSlide.id, { theme: themeId })
                              }
                              style={{
                                borderColor: active ? `${meta.accent}99` : "#1d353a",
                                backgroundColor: active ? meta.wash : "#081215",
                                color: active ? meta.text : "#90adb0",
                              }}
                              className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-[2px] border text-[11px] transition-colors hover:border-[#54e4ec]/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60"
                            >
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full"
                                style={{
                                  backgroundColor: meta.accent,
                                  boxShadow: `0 0 8px ${meta.accent}`,
                                }}
                              />
                              {meta.label}
                              {active && (
                                <Check
                                  className="h-3 w-3"
                                  style={{ color: meta.accent }}
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          )
                        })}
                      </div>
                    </fieldset>

                    <div className="mt-3 flex items-center justify-between gap-3 rounded-[2px] border border-[#1d363b] bg-[#091619] px-2.5 py-2">
                      <div className="min-w-0">
                        <p
                          id="studio-slide-enabled-label"
                          className="text-[11px] text-[#d6e8e7]"
                        >
                          在直播中显示
                        </p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-[#779396]">
                          {selectedSlide.enabled
                            ? "已加入轮播队列，保存后按顺序上屏。"
                            : "已隐藏，不会出现在观众看到的轮播中。"}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={selectedSlide.enabled}
                        aria-labelledby="studio-slide-enabled-label"
                        onClick={() =>
                          patchSlide(selectedSlide.id, {
                            enabled: !selectedSlide.enabled,
                          })
                        }
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 ${
                          selectedSlide.enabled
                            ? "border-[#54e4ec]/60 bg-[#1a676b]"
                            : "border-[#30494e] bg-[#101e22]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-150 motion-reduce:transition-none ${
                            selectedSlide.enabled
                              ? "translate-x-[18px]"
                              : "translate-x-[2px]"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2">
                      <h3 className="studio-label text-[10px] text-[#54e4ec]">
                        CONTENT BLOCKS / 内容块
                      </h3>
                      <span className="font-mono text-[10px] text-[#6e8b8e]">
                        {pad(selectedSlide.blocks.length)} /{" "}
                        {MAX_BLOCKS_PER_SLIDE}
                      </span>
                    </div>
                    <div className="mt-2">
                      <StudioBlockList
                        slide={selectedSlide}
                        onChangeBlock={changeBlock}
                        onRemoveBlock={removeBlock}
                        onMoveBlock={moveBlock}
                        onAddBlock={addBlock}
                        onChooseImage={setPickerBlockId}
                        autoFocusBlockId={focusBlockId}
                      />
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#193136] pt-3">
                      <span className="text-[10px] leading-relaxed text-[#6e8b8e]">
                        上屏顺序由左侧「播出顺序」决定。
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => duplicateSlide(selectedSlide.id)}
                          disabled={atMaxSlides}
                          title={
                            atMaxSlides
                              ? `最多保留 ${MAX_SLIDES} 条公告`
                              : "复制这条公告并插入到下一项"
                          }
                          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#234046] px-2 text-[10px] text-[#a9c5c6] transition-colors hover:border-[#3a6067] hover:bg-[#0e2024] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Copy className="h-3 w-3" aria-hidden="true" />
                          复制公告
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSlide(selectedSlide.id)}
                          className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#3b2b28] px-2 text-[10px] text-[#d5a397] transition-colors hover:border-[#7a443c] hover:bg-[#231310] hover:text-[#ffc4b5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff8f7d]/55"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          删除公告
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </main>

              <aside
                aria-label="上屏预览"
                className="studio-scroll shrink-0 border-t border-[#193237] bg-[#081114] p-4 xl:min-h-0 xl:w-[318px] xl:overflow-y-auto xl:border-t-0 xl:border-l"
              >
                <div className="mx-auto w-full max-w-[286px]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="studio-label text-[10px] text-[#54e4ec]">
                      ON-AIR PREVIEW
                    </h3>
                    <span className="studio-label text-[9px] text-[#6e8b8e]">
                      1:1 WIDTH
                    </span>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-[#7b989b]">
                    观众看到的公告卡片，按右侧轮播的实际宽度渲染。
                  </p>

                  {selectedSlide ? (
                    <>
                      <div className="mt-3 mb-2 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[10px] ${
                            selectedSlide.enabled
                              ? "text-[#a5e8c0]"
                              : "text-[#e2b270]"
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${selectedSlide.enabled ? "bg-[#54e4ec]" : "bg-[#b78f56]"}`}
                          />
                          {selectedSlide.enabled
                            ? "上屏中"
                            : "预览 · 当前已隐藏"}
                        </span>
                        <span className="font-mono text-[10px] text-[#7e9a9d]">
                          {pad(selectedIndex + 1)} / {pad(draft.slides.length)}
                        </span>
                      </div>
                      <div className="w-full">
                        <TechCarouselCard item={selectedSlide} />
                      </div>
                    </>
                  ) : (
                    <div className="mt-3 flex h-[276px] items-center justify-center rounded-[2px] border border-dashed border-[#294247] bg-[#071013]/60 px-4 text-center">
                      <p className="text-[11px] leading-relaxed text-[#789396]">
                        新建并选中一条公告后，
                        <br />
                        这里会显示它上屏时的样子。
                      </p>
                    </div>
                  )}

                  <div className="mt-4 border-t border-[#1a3338] pt-3">
                    <p className="studio-label text-[9px] text-[#6d898c]">
                      LIVE NOTES / 上屏说明
                    </p>
                    <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-[#789396]">
                      <li className="flex gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#54e4ec]/70" />
                        只有开启显示的公告才会按播出顺序轮播。
                      </li>
                      <li className="flex gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#54e4ec]/70" />
                        保存后写入本机，已经打开的直播间会自动同步。
                      </li>
                      <li className="flex gap-2">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#54e4ec]/70" />
                        返回直播间或关闭本页不会发布草稿。
                      </li>
                    </ul>
                  </div>
                </div>
              </aside>
            </div>
          </DndContext>

          {saveError && (
            <div
              role="alert"
              className="flex shrink-0 items-start gap-2 border-t border-[#5c4225] bg-[#1a1208] px-4 py-2 text-[11px] leading-relaxed text-[#ffd08a] sm:px-5"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">{saveError}</span>
              <button
                type="button"
                aria-label="关闭错误提示"
                onClick={() => setSaveError(null)}
                className="-mt-0.5 inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-[2px] text-[#d9b071] hover:bg-[#332512] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffbf5a]/60"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          )}

          <footer className="flex shrink-0 flex-col gap-2.5 border-t border-[#1d383d] bg-[#081114] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[11px]">
              <span className="studio-label hidden text-[9px] text-[#6d898c] sm:inline">
                PLAYOUT
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={draft.autoPlay}
                aria-label="自动轮播"
                onClick={() =>
                  editDraft((previous) => ({
                    ...previous,
                    autoPlay: !previous.autoPlay,
                  }))
                }
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 ${
                  draft.autoPlay
                    ? "border-[#54e4ec]/60 bg-[#1a676b]"
                    : "border-[#30494e] bg-[#101e22]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform duration-150 motion-reduce:transition-none ${
                    draft.autoPlay ? "translate-x-[18px]" : "translate-x-[2px]"
                  }`}
                />
              </button>
              <span className="text-[#b8d0d1]">
                自动轮播
                <span className="ml-1 text-[#779396]">
                  {draft.autoPlay ? "开" : "关"}
                </span>
              </span>
              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[#203b40] sm:inline-block"
              />
              <label htmlFor="studio-interval" className="text-[#9bb5b7]">
                间隔
              </label>
              <span className="relative inline-flex items-center">
                <input
                  ref={intervalInputRef}
                  id="studio-interval"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  value={intervalInput}
                  onChange={(event) => {
                    setIntervalInput(event.target.value)
                    setSaveError(null)
                  }}
                  aria-invalid={intervalError ? "true" : undefined}
                  aria-describedby={
                    intervalError ? "studio-interval-error" : undefined
                  }
                  className={`h-7 w-[58px] rounded-[2px] border bg-[#050c0e] pr-5 pl-2 text-right font-mono text-[11px] text-[#d6ebea] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#54e4ec]/60 ${
                    intervalError
                      ? "border-[#936b38]"
                      : "border-[#203b40] focus:border-[#2e626a]"
                  }`}
                />
                <span className="pointer-events-none absolute right-2 text-[10px] text-[#789396]">
                  秒
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <span
                role="status"
                aria-live="polite"
                className="mr-auto hidden items-center gap-1.5 text-[10px] whitespace-nowrap text-[#86a3a6] lg:inline-flex"
              >
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    saving
                      ? "animate-pulse bg-[#ffbf5a]"
                      : isDirty
                        ? "bg-[#ffbf5a]"
                        : "bg-[#54e4ec]"
                  }`}
                />
                {statusText}
              </span>
              <button
                type="button"
                onClick={requestClose}
                disabled={saving}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#264348] bg-transparent px-3 text-[11px] text-[#a7c1c3] transition-colors hover:border-[#3f666c] hover:bg-[#0e2024] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                返回直播间
              </button>
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={!isDirty || saving}
                aria-busy={saving}
                className="inline-flex h-8 min-w-[128px] cursor-pointer items-center justify-center gap-1.5 rounded-[2px] border border-[#7cf2f5] bg-[#54e4ec] px-3 text-[11px] font-semibold text-[#031417] shadow-[0_0_20px_rgba(84,228,236,0.12)] transition-colors hover:bg-[#86f3f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b2ffff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#081114] disabled:cursor-not-allowed disabled:border-[#29464b] disabled:bg-[#102126] disabled:text-[#5d7c80] disabled:shadow-none"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {saving ? "正在保存…" : "保存并生效"}
              </button>
            </div>

            {intervalError && (
              <p
                id="studio-interval-error"
                role="alert"
                className="w-full text-[10px] text-[#ffbf5a] sm:sr-only"
              >
                {intervalError}
              </p>
            )}
          </footer>

          {confirmingClose && (
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="studio-discard-title"
              aria-describedby="studio-discard-description"
              className="absolute inset-0 z-30 flex items-center justify-center bg-[#020607]/80 p-4 backdrop-blur-[2px]"
            >
              <div className="w-full max-w-[400px] rounded-[3px] border border-[#6b572f] bg-[#0b1518] p-4 shadow-[0_20px_70px_rgba(0,0,0,0.6)]">
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[#6b572f] bg-[#241b0d] text-[#ffbf5a]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3
                      id="studio-discard-title"
                      className="text-sm font-semibold text-[#f1dfbf]"
                    >
                      放弃未发布的更改？
                    </h3>
                    <p
                      id="studio-discard-description"
                      className="mt-1.5 text-[11px] leading-relaxed text-[#bba98a]"
                    >
                      你还有未保存的修改。返回直播间后这些修改会丢失，线上轮播不会改变。
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setConfirmingClose(false)}
                    className="h-8 cursor-pointer rounded-[2px] border border-[#315258] bg-[#0e2429] px-3 text-[11px] text-[#c7e3e4] transition-colors hover:border-[#54e4ec]/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54e4ec]/60"
                  >
                    继续编辑
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-8 cursor-pointer rounded-[2px] border border-[#704b3c] bg-[#2a1713] px-3 text-[11px] text-[#ffc7b5] transition-colors hover:border-[#b36a55] hover:bg-[#371b15] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9d86]/60"
                  >
                    放弃并返回
                  </button>
                </div>
              </div>
            </div>
          )}
      </div>

      {pickerBlockId && selectedSlide && (
        <AssetPicker
          currentSrc={pickerSrc}
          onSelect={selectAsset}
          onClose={cancelAssetPicker}
        />
      )}
    </div>
  )
}
