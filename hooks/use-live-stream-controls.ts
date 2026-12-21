"use client"

import { useState, useCallback } from "react"

interface LiveStreamControls {
  carouselVisible: boolean
  carouselPaused: boolean
  terminalVisible: boolean
  carouselTitleVisible: boolean
  terminalTitleVisible: boolean
  systemStatus: "online" | "offline"
  toggleCarousel: () => void
  toggleCarouselPause: () => void
  toggleTerminal: () => void
  toggleCarouselTitle: () => void
  toggleTerminalTitle: () => void
  toggleSystemStatus: () => void
}

export function useLiveStreamControls(): LiveStreamControls {
  const [carouselVisible, setCarouselVisible] = useState(true)
  const [carouselPaused, setCarouselPaused] = useState(false)
  const [terminalVisible, setTerminalVisible] = useState(true)
  const [carouselTitleVisible, setCarouselTitleVisible] = useState(false)
  const [terminalTitleVisible, setTerminalTitleVisible] = useState(false)
  const [systemStatus, setSystemStatus] = useState<"online" | "offline">("offline")

  const toggleCarousel = useCallback(() => setCarouselVisible((v) => !v), [])
  const toggleCarouselPause = useCallback(() => setCarouselPaused((v) => !v), [])
  const toggleTerminal = useCallback(() => setTerminalVisible((v) => !v), [])
  const toggleCarouselTitle = useCallback(() => setCarouselTitleVisible((v) => !v), [])
  const toggleTerminalTitle = useCallback(() => setTerminalTitleVisible((v) => !v), [])
  const toggleSystemStatus = useCallback(
    () => setSystemStatus((s) => (s === "online" ? "offline" : "online")),
    []
  )

  return {
    carouselVisible,
    carouselPaused,
    terminalVisible,
    carouselTitleVisible,
    terminalTitleVisible,
    systemStatus,
    toggleCarousel,
    toggleCarouselPause,
    toggleTerminal,
    toggleCarouselTitle,
    toggleTerminalTitle,
    toggleSystemStatus,
  }
}
