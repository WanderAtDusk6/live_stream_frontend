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
import type {
  ScreenShareConfig,
  StudioConfig,
  StudioDocument,
} from "@/lib/studio"

export interface AppConfig extends StudioConfig {
  screenShare: ScreenShareConfig
}

interface ContentContextType {
  config: AppConfig | null
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  saveConfig: (document: StudioDocument) => Promise<StudioDocument>
}

const ContentContext = createContext<ContentContextType | null>(null)

const CONTENT_SYNC_CHANNEL = "tsubasa-live-content-sync"

function announceContentUpdate() {
  if (typeof BroadcastChannel === "undefined") return
  const channel = new BroadcastChannel(CONTENT_SYNC_CHANNEL)
  channel.postMessage({ type: "content-updated" })
  channel.close()
}

export function useContent() {
  const ctx = useContext(ContentContext)
  if (!ctx) {
    throw new Error("useContent must be used within ContentProvider")
  }
  return ctx
}

function messageFromResponse(body: unknown, fallback: string): string {
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string"
  ) {
    return body.error
  }
  return fallback
}

async function requestConfig(): Promise<AppConfig> {
  const response = await fetch("/api/content", { cache: "no-store" })
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    throw new Error(messageFromResponse(data, "公告加载失败，请稍后重试。"))
  }
  return data as AppConfig
}

export function ContentProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchConfig = useCallback(async () => {
    setLoading(true)
    try {
      const data = await requestConfig()
      setConfig(data)
      setError(null)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "公告加载失败，请稍后重试。"
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void requestConfig()
      .then((data) => {
        if (!active) return
        setConfig(data)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!active) return
        setError(
          err instanceof Error ? err.message : "公告加载失败，请稍后重试。"
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // The announcements editor is a separate route. When it saves, other open
  // tabs (the live view or another editor tab) read the latest local config.
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return
    const channel = new BroadcastChannel(CONTENT_SYNC_CHANNEL)
    const handleMessage = (event: MessageEvent<{ type?: string }>) => {
      if (event.data?.type !== "content-updated") return
      void requestConfig()
        .then((data) => {
          setConfig(data)
          setError(null)
        })
        .catch((err: unknown) => {
          setError(
            err instanceof Error ? err.message : "公告加载失败，请稍后重试。"
          )
        })
    }
    channel.addEventListener("message", handleMessage)
    return () => {
      channel.removeEventListener("message", handleMessage)
      channel.close()
    }
  }, [])

  const saveConfig = useCallback(async (document: StudioDocument) => {
    const response = await fetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(document),
    })
    const data: unknown = await response.json().catch(() => null)
    if (!response.ok) {
      throw new Error(messageFromResponse(data, "保存失败，请稍后重试。"))
    }
    const saved = data as AppConfig
    setConfig(saved)
    setError(null)
    announceContentUpdate()
    return saved
  }, [])

  const value = useMemo(
    () => ({ config, loading, error, refresh: fetchConfig, saveConfig }),
    [config, loading, error, fetchConfig, saveConfig]
  )

  return (
    <ContentContext.Provider value={value}>
      {children}
    </ContentContext.Provider>
  )
}
