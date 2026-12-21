import type { Metadata } from "next"

import { ContentProvider } from "@/components/live-stream/content-context"
import { AnnouncementStudio } from "@/components/live-stream/studio-desk"

export const metadata: Metadata = {
  title: "公告播控台 · 虚拟主播直播间",
  description: "在独立页面编辑、排序并发布直播间轮播公告。",
}

export default function AnnouncementsRoute() {
  return (
    <ContentProvider>
      <AnnouncementStudio />
    </ContentProvider>
  )
}
