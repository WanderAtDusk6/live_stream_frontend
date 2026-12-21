"use client"

import type { ReactNode } from "react"
import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  ListChecks,
  Minus,
  Trash2,
  Type,
} from "lucide-react"
import {
  ALT_LIMIT,
  MAX_BLOCKS_PER_SLIDE,
  TASK_LIMIT,
  TEXT_LIMIT,
  type StudioBlock,
  type StudioSlide,
} from "@/lib/studio"

type BlockType = StudioBlock["type"]
type NewBlockType = "text" | "task" | "image" | "divider"

const BLOCK_LABEL: Record<BlockType, string> = {
  text: "TEXT",
  task: "TASK",
  image: "IMAGE",
  divider: "RULE",
}

function pad(value: number): string {
  return String(value).padStart(2, "0")
}

function RowAction({
  label,
  disabled,
  onClick,
  danger = false,
  children,
}: {
  label: string
  disabled?: boolean
  onClick: () => void
  danger?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-[2px] text-[#6F8D90] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60 disabled:cursor-not-allowed disabled:opacity-25 ${
        danger
          ? "hover:bg-[#2a1715] hover:text-[#FF9F8F]"
          : "hover:bg-[#122A2F] hover:text-[#D8F8F7]"
      }`}
    >
      {children}
    </button>
  )
}

function AddBlockButton({
  label,
  hint,
  icon,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  icon: ReactNode
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={disabled ? "每条公告最多 30 个内容块" : hint}
      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[2px] border border-dashed border-[#2b464b] bg-[#081215] px-2.5 text-[11px] text-[#B6CED0] transition-colors hover:border-[#54E4EC]/70 hover:bg-[#0e2025] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60 disabled:cursor-not-allowed disabled:opacity-35"
    >
      <span className="text-[#54E4EC]" aria-hidden="true">
        {icon}
      </span>
      {label}
    </button>
  )
}

interface StudioBlockListProps {
  slide: StudioSlide
  onChangeBlock: (blockId: string, next: StudioBlock) => void
  onRemoveBlock: (blockId: string) => void
  onMoveBlock: (index: number, direction: -1 | 1) => void
  onAddBlock: (type: NewBlockType) => void
  onChooseImage: (blockId: string) => void
  autoFocusBlockId?: string | null
}

export function StudioBlockList({
  slide,
  onChangeBlock,
  onRemoveBlock,
  onMoveBlock,
  onAddBlock,
  onChooseImage,
  autoFocusBlockId,
}: StudioBlockListProps) {
  const atMax = slide.blocks.length >= MAX_BLOCKS_PER_SLIDE

  return (
    <div>
      {slide.blocks.length === 0 ? (
        <div className="flex min-h-[122px] flex-col items-center justify-center rounded-[2px] border border-dashed border-[#243d42] bg-[#071013]/50 px-4 py-5 text-center">
          <p className="text-xs text-[#B3CCCD]">这条公告还没有正文内容</p>
          <p className="mt-1 text-[11px] text-[#718D90]">
            从下方添加文字、待办、图片或分隔线。
          </p>
        </div>
      ) : (
        <ul className="space-y-1.5" aria-label="公告内容块">
          {slide.blocks.map((block, index) => {
            const count = slide.blocks.length
            return (
              <li
                key={block.id}
                className="overflow-hidden rounded-[2px] border border-[#1b3237] bg-[#0a1518] transition-colors focus-within:border-[#35606a]"
              >
                <div className="flex items-center gap-2 border-b border-[#14282c] bg-[#081114]/70 py-1 pr-1 pl-2">
                  <span className="studio-label text-[9px] whitespace-nowrap text-[#54E4EC]/65">
                    {BLOCK_LABEL[block.type]}{" "}
                    <span className="text-[#476368]">/ {pad(index + 1)}</span>
                  </span>
                  {block.type === "divider" && (
                    <span className="truncate text-[10px] text-[#718D90]">
                      视觉分隔
                    </span>
                  )}
                  <div className="ml-auto flex items-center gap-0.5">
                    <RowAction
                      label={`上移第 ${index + 1} 个内容块`}
                      disabled={index === 0}
                      onClick={() => onMoveBlock(index, -1)}
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </RowAction>
                    <RowAction
                      label={`下移第 ${index + 1} 个内容块`}
                      disabled={index === count - 1}
                      onClick={() => onMoveBlock(index, 1)}
                    >
                      <ArrowDown className="h-3 w-3" aria-hidden="true" />
                    </RowAction>
                    <RowAction
                      label={`删除第 ${index + 1} 个内容块`}
                      danger
                      onClick={() => onRemoveBlock(block.id)}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </RowAction>
                  </div>
                </div>

                {block.type === "text" && (
                  <div>
                    <textarea
                      aria-label={`第 ${index + 1} 个内容块：文字`}
                      value={block.content}
                      maxLength={TEXT_LIMIT}
                      onChange={(event) =>
                        onChangeBlock(block.id, {
                          ...block,
                          content: event.target.value,
                        })
                      }
                      autoFocus={autoFocusBlockId === block.id}
                      rows={Math.min(
                        6,
                        Math.max(
                          2,
                          Math.ceil(Math.max(block.content.length, 1) / 38)
                        )
                      )}
                      placeholder="输入公告文字，支持 **加粗**、*斜体* 与 `代码`"
                      className="block w-full resize-y bg-transparent px-3 py-2.5 text-[13px] leading-[1.65] text-[#E4F2F0] placeholder:text-[#536F73] focus:bg-[#0b191c] focus:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#54E4EC]/55"
                    />
                    <div className="flex justify-end px-3 pb-1.5 font-mono text-[10px] tabular-nums text-[#5E7A7E]">
                      {block.content.length} / {TEXT_LIMIT}
                    </div>
                  </div>
                )}

                {block.type === "task" && (
                  <div className="px-2.5 pt-2.5 pb-1.5">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={block.checked}
                        aria-label={
                          block.checked ? "标记为未完成" : "标记为已完成"
                        }
                        onClick={() =>
                          onChangeBlock(block.id, {
                            ...block,
                            checked: !block.checked,
                          })
                        }
                        className={`mt-[3px] inline-flex h-3.5 w-3.5 shrink-0 cursor-pointer items-center justify-center rounded-[2px] border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00ff88]/55 ${
                          block.checked
                            ? "border-[#00ff88] bg-[#00ff88] text-[#062016]"
                            : "border-[#426a66] bg-[#071013] text-transparent hover:border-[#00ff88]"
                        }`}
                      >
                        <Check
                          className="h-2.5 w-2.5"
                          strokeWidth={3}
                          aria-hidden="true"
                        />
                      </button>
                      <input
                        aria-label={`第 ${index + 1} 个内容块：待办内容`}
                        value={block.text}
                        maxLength={TASK_LIMIT}
                        autoFocus={autoFocusBlockId === block.id}
                        onChange={(event) =>
                          onChangeBlock(block.id, {
                            ...block,
                            text: event.target.value,
                          })
                        }
                        placeholder="要完成的事项"
                        className={`min-w-0 flex-1 rounded-[2px] bg-transparent px-1 py-0.5 text-[13px] leading-5 placeholder:text-[#536F73] focus:outline-none focus-visible:ring-1 focus-visible:ring-[#54E4EC]/55 ${
                          block.checked
                            ? "text-[#88A8A3] line-through decoration-[#496C67]"
                            : "text-[#E0EFED]"
                        }`}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 pl-5.5">
                      <span className="text-[10px] text-[#708D90]">缩进</span>
                      <div
                        role="group"
                        aria-label="待办缩进层级"
                        className="flex items-center gap-0.5"
                      >
                        {([0, 1, 2] as const).map((level) => (
                          <button
                            key={level}
                            type="button"
                            aria-pressed={block.level === level}
                            onClick={() =>
                              onChangeBlock(block.id, { ...block, level })
                            }
                            className={`h-6 cursor-pointer rounded-[2px] border px-1.5 text-[10px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60 ${
                              block.level === level
                                ? "border-[#2c6068] bg-[#10292F] text-[#BFF6F5]"
                                : "border-transparent text-[#6D898C] hover:border-[#294247] hover:text-[#B6CED0]"
                            }`}
                          >
                            {level + 1} 级
                          </button>
                        ))}
                      </div>
                      <span className="ml-auto font-mono text-[10px] tabular-nums text-[#5E7A7E]">
                        {block.text.length} / {TASK_LIMIT}
                      </span>
                    </div>
                  </div>
                )}

                {block.type === "image" && (
                  <div className="flex gap-3 p-2.5">
                    <div className="studio-checker flex h-[78px] w-[92px] shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-[#1f3a3f]">
                      {block.src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={block.src}
                          alt={block.alt || "已选图片缩略图"}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ImagePlus
                          className="h-5 w-5 text-[#496A6E]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onChooseImage(block.id)}
                        className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-[2px] border border-[#2c6068] bg-[#0f282e] px-2 text-[11px] text-[#C9F6F7] transition-colors hover:border-[#54E4EC] hover:bg-[#143740] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#54E4EC]/60"
                      >
                        <ImagePlus className="h-3 w-3" aria-hidden="true" />
                        {block.src ? "更换图片" : "选择或上传图片"}
                      </button>
                      <label className="mt-2 block">
                        <span className="flex items-center justify-between gap-2 text-[10px] text-[#779396]">
                          <span>图片描述（替代文本）</span>
                          <span className="font-mono tabular-nums">
                            {block.alt.length} / {ALT_LIMIT}
                          </span>
                        </span>
                        <input
                          aria-label="图片描述（替代文本）"
                          value={block.alt}
                          maxLength={ALT_LIMIT}
                          onChange={(event) =>
                            onChangeBlock(block.id, {
                              ...block,
                              alt: event.target.value,
                            })
                          }
                          placeholder="例如：主播立绘"
                          className="mt-1 h-8 w-full rounded-[2px] border border-[#1d3439] bg-[#071013] px-2 text-[11px] text-[#DCEBEA] placeholder:text-[#526D70] focus:border-[#54E4EC]/50 focus:outline-none focus-visible:ring-1 focus-visible:ring-[#54E4EC]/50"
                        />
                      </label>
                      <p
                        title={block.src}
                        className={`mt-1.5 truncate font-mono text-[10px] ${block.src ? "text-[#587376]" : "text-[#D9A85A]"}`}
                      >
                        {block.src || "尚未选择图片"}
                      </p>
                    </div>
                  </div>
                )}

                {block.type === "divider" && (
                  <div className="px-3 py-3.5" aria-hidden="true">
                    <div className="h-px w-full bg-gradient-to-r from-transparent via-[#54E4EC]/60 to-transparent" />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="添加内容块">
        <AddBlockButton
          label="文字行"
          hint="添加一段文字"
          icon={<Type className="h-3.5 w-3.5" aria-hidden="true" />}
          disabled={atMax}
          onClick={() => onAddBlock("text")}
        />
        <AddBlockButton
          label="待办"
          hint="添加一条可勾选待办"
          icon={<ListChecks className="h-3.5 w-3.5" aria-hidden="true" />}
          disabled={atMax}
          onClick={() => onAddBlock("task")}
        />
        <AddBlockButton
          label="图片"
          hint="添加图片并打开素材库"
          icon={<ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
          disabled={atMax}
          onClick={() => onAddBlock("image")}
        />
        <AddBlockButton
          label="分隔线"
          hint="添加一条分隔线"
          icon={<Minus className="h-3.5 w-3.5" aria-hidden="true" />}
          disabled={atMax}
          onClick={() => onAddBlock("divider")}
        />
      </div>

      {atMax ? (
        <p className="mt-2 text-[10px] leading-relaxed text-[#FFBF5A]">
          已达到 {MAX_BLOCKS_PER_SLIDE} 个内容块上限，删除一个后再添加。
        </p>
      ) : (
        <p className="mt-2 text-[10px] leading-relaxed text-[#6A8689]">
          文字支持 <code className="text-[#9FBDBE]">**加粗**</code>、
          <code className="text-[#9FBDBE]">*斜体*</code> 和{" "}
          <code className="text-[#9FBDBE]">`代码`</code>，不支持 HTML。保存时会自动移除空白的文字和待办。
        </p>
      )}
    </div>
  )
}
