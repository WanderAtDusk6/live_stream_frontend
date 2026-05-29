import { ContentProvider } from "@/components/live-stream/content-context"
import { LiveStreamLayout, LiveStreamPage } from "@/components/live-stream"

export default function LiveStreamRoute() {
  return (
    <ContentProvider>
      <LiveStreamLayout>
        <LiveStreamPage />
      </LiveStreamLayout>
    </ContentProvider>
  )
}
