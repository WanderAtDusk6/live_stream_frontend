"use client"

import { EyeIcon, EyeOffIcon } from "lucide-react"

interface ControlPanelProps {
  carouselVisible: boolean
  carouselPaused: boolean
  terminalVisible: boolean
  carouselTitleVisible: boolean
  terminalTitleVisible: boolean
  onToggleCarouselPause: () => void
  onToggleCarousel: () => void
  onToggleTerminal: () => void
  onToggleCarouselTitle: () => void
  onToggleTerminalTitle: () => void
}

function ControlButton({
  onClick,
  children,
}: {
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className="cursor-pointer border border-cyan-500 bg-transparent px-1.5 py-0.5 text-[10px] text-cyan-400 transition-all hover:bg-cyan-500/20"
    >
      {children}
    </button>
  )
}

function IconControlButton({
  onClick,
  icon,
  label,
}: {
  onClick: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <button
      onClick={onClick}
      className="flex cursor-pointer items-center gap-0.5 border border-cyan-500 bg-transparent px-1.5 py-0.5 text-[10px] text-cyan-400 transition-all hover:bg-cyan-500/20"
    >
      {icon}
      {label}
    </button>
  )
}

export function ControlPanel({
  carouselVisible,
  carouselPaused,
  terminalVisible,
  carouselTitleVisible,
  terminalTitleVisible,
  onToggleCarouselPause,
  onToggleCarousel,
  onToggleTerminal,
  onToggleCarouselTitle,
  onToggleTerminalTitle,
}: ControlPanelProps) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1 border-t border-cyan-500/30 bg-black/50 px-2.5 py-1.5">
      <ControlButton onClick={onToggleCarouselPause}>
        {carouselPaused ? "[Play]" : "[Pause]"}
      </ControlButton>
      <ControlButton onClick={onToggleCarousel}>
        {carouselVisible ? "[Hide]" : "[Show]"} Carousel
      </ControlButton>
      <ControlButton onClick={onToggleTerminal}>
        {terminalVisible ? "[Hide]" : "[Show]"} Terminal
      </ControlButton>

      <div className="h-3 w-px bg-cyan-500/30" />

      <IconControlButton
        onClick={onToggleCarouselTitle}
        icon={
          carouselTitleVisible ? (
            <EyeOffIcon className="h-3 w-3" />
          ) : (
            <EyeIcon className="h-3 w-3" />
          )
        }
        label="Carousel Title"
      />
      <IconControlButton
        onClick={onToggleTerminalTitle}
        icon={
          terminalTitleVisible ? (
            <EyeOffIcon className="h-3 w-3" />
          ) : (
            <EyeIcon className="h-3 w-3" />
          )
        }
        label="Terminal Title"
      />
    </div>
  )
}
