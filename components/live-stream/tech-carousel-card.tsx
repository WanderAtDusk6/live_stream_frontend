"use client"

import { THEME_META, type StudioBlock, type StudioSlide, type Theme } from "@/lib/studio"
import { InlineMarkdown } from "./inline-markdown"

const themeClasses: Record<Theme, string> = {
  "tech-blue":
    "bg-gradient-to-br from-[rgba(10,31,37,0.85)] to-[rgba(0,0,0,0.6)] border-[rgba(0,240,255,0.3)]",
  "tech-purple":
    "bg-gradient-to-br from-[rgba(37,10,37,0.85)] to-[rgba(0,0,0,0.6)] border-[rgba(200,100,255,0.3)]",
  "tech-green":
    "bg-gradient-to-br from-[rgba(10,37,10,0.85)] to-[rgba(0,0,0,0.6)] border-[rgba(0,255,136,0.3)]",
  "tech-red":
    "bg-gradient-to-br from-[rgba(37,10,10,0.85)] to-[rgba(0,0,0,0.6)] border-[rgba(255,100,100,0.3)]",
}

const accentClasses: Record<Theme, string> = {
  "tech-blue": "text-[#00f0ff]",
  "tech-purple": "text-[#c864ff]",
  "tech-green": "text-[#00ff88]",
  "tech-red": "text-[#ff6464]",
}

const textClasses: Record<Theme, string> = {
  "tech-blue": "text-[#b0e5ff]",
  "tech-purple": "text-[#e0c8ff]",
  "tech-green": "text-[#c8ffe0]",
  "tech-red": "text-[#ffc8c8]",
}

function GradientDivider({ theme }: { theme: Theme }) {
  return (
    <div
      aria-hidden="true"
      className="my-2 h-px shrink-0"
      style={{
        background: `linear-gradient(90deg, transparent, ${THEME_META[theme].accent}, transparent)`,
      }}
    />
  )
}

type TaskBlock = Extract<StudioBlock, { type: "task" }>

function TaskItem({ task, theme }: { task: TaskBlock; theme: Theme }) {
  return (
    <div style={{ marginLeft: `${Math.min(2, task.level) * 16}px` }}>
      <p
        className={`my-1 flex items-center text-xs ${textClasses[theme]} bg-transparent`}
        style={{ textShadow: "0 0 2px currentColor" }}
      >
        <span
          aria-hidden="true"
          className={`mr-2 inline-flex h-3 w-3 shrink-0 items-center justify-center rounded border border-[#00ff88] text-[8px] transition-all ${task.checked ? "bg-[#00ff88]" : ""}`}
        >
          {task.checked && <span className="font-bold text-[#0a1f25]">✓</span>}
        </span>
        <span className="min-w-0 break-words">
          <InlineMarkdown text={task.text} />
        </span>
      </p>
    </div>
  )
}

function CompactText({ block, theme }: { block: Extract<StudioBlock, { type: "text" }>; theme: Theme }) {
  return (
    <p
      className={`my-0.5 leading-[1.3] ${textClasses[theme]} bg-transparent`}
      style={{ textShadow: "0 0 2px currentColor", overflowWrap: "anywhere" }}
    >
      <InlineMarkdown text={block.content} />
    </p>
  )
}

function CompactBlock({ block, item }: { block: StudioBlock; item: StudioSlide }) {
  if (block.type === "text") return <CompactText block={block} theme={item.theme} />
  if (block.type === "task") return <TaskItem task={block} theme={item.theme} />
  if (block.type === "divider") return <GradientDivider theme={item.theme} />
  return null
}

/**
 * 公告卡片沿用直播间原本的 276px 高、p-4 内边距与标题分隔线的紧凑样式。
 * 仅内容改由结构化公告数据安全渲染，直播间和后台预览共用这一张卡片。
 */
export function TechCarouselCard({
  item,
  className = "",
}: {
  item: StudioSlide
  className?: string
}) {
  const blocks = item.blocks.filter((block) => {
    if (block.type === "text") return block.content.trim().length > 0
    if (block.type === "task") return block.text.trim().length > 0
    if (block.type === "image") return block.src.trim().length > 0
    return true
  })
  const images = blocks.filter(
    (block): block is Extract<StudioBlock, { type: "image" }> => block.type === "image"
  )
  const otherBlocks = blocks.filter((block) => block.type !== "image")

  return (
    <div
      className={`h-full w-full border ${themeClasses[item.theme]} ${className}`}
      style={{ height: "276px" }}
      data-announcement-card={item.id}
    >
      <div className="flex h-full flex-col p-4">
        <div className="mb-2 flex items-center justify-center border-b border-current/10 pb-2">
          <h2
            className={`text-sm font-semibold ${accentClasses[item.theme]}`}
            style={{ textShadow: "0 0 5px currentColor" }}
          >
            {item.title}
          </h2>
        </div>

        <div className="flex flex-1 flex-col justify-center overflow-hidden">
          {images.length > 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-2">
              {images.map((image) => (
                <div key={image.id} className="flex min-h-0 flex-1 items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={image.src}
                    alt={image.alt || item.title}
                    className="max-h-[140px] max-w-full rounded border border-[rgba(255,100,100,0.3)] object-contain shadow-[0_0_15px_rgba(255,100,100,0.3)]"
                  />
                </div>
              ))}
              {otherBlocks.length > 0 && (
                <div className={`mt-2 text-center text-xs ${textClasses[item.theme]}`}>
                  {otherBlocks.map((block) => (
                    <CompactBlock key={block.id} block={block} item={item} />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-1 flex-col px-3">
              <GradientDivider theme={item.theme} />
              {blocks.map((block) => (
                <CompactBlock key={block.id} block={block} item={item} />
              ))}
              <GradientDivider theme={item.theme} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
