"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

// ============================================
// Types
// ============================================

export type ContentType =
  | { type: "status"; content: string }
  | { type: "text"; content: string; italic?: boolean }
  | {
      type: "task"
      text: string
      checked: boolean
      level: number
      children?: ContentType[]
    }
  | { type: "divider" }

export type Theme = "tech-blue" | "tech-purple" | "tech-green" | "tech-red"

export interface CarouselItem {
  id: number
  title: string
  theme: Theme
  content: ContentType[]
  image?: string
}

interface ScreenShareConfig {
  video: {
    cursor: string
    displaySurface: "monitor" | "window" | "browser"
  }
  audio: boolean
  pictureInPicture: boolean
}

export interface AppConfig {
  techScannerText: string
  carousel: {
    autoPlay: boolean
    interval: number
    pauseOnHover: boolean
    data: CarouselItem[]
  }
  screenShare: ScreenShareConfig
}

// ============================================
// Context
// ============================================

interface ContentContextType {
  config: AppConfig | null
  loading: boolean
  error: string | null
  refresh: () => void
}

const ContentContext = createContext<ContentContextType | null>(null)

export function useContent() {
  const ctx = useContext(ContentContext)
  if (!ctx) {
    throw new Error("useContent must be used within ContentProvider")
  }
  return ctx
}

// ============================================
// Provider
// ============================================

export function ContentProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchConfig = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetch("/api/content")
      if (!response.ok) {
        throw new Error("Failed to fetch content")
      }
      const data = (await response.json()) as AppConfig
      setConfig(data)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchConfig()
  }, [fetchConfig])

  const value = useMemo(
    () => ({ config, loading, error, refresh: fetchConfig }),
    [config, loading, error, fetchConfig]
  )

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  )
}
