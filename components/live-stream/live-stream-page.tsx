"use client"

import {
  CollapsibleItem,
  MainArea,
  RightPanel,
  CarouselSection,
  TerminalSection,
  TechScanner,
  ControlPanel,
} from "@/components/live-stream"
import { useLiveStreamControls } from "@/hooks/use-live-stream-controls"

export function LiveStreamPage() {
  const controls = useLiveStreamControls()

  return (
    <div className="flex flex-1 gap-1 p-2">
      <MainArea />

      <RightPanel>
        <TechScanner
          className="mb-2"
          text={`SYSTEM ${controls.systemStatus.toUpperCase()}`}
          status={controls.systemStatus}
          onClick={controls.toggleSystemStatus}
        />

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {controls.carouselVisible && (
            <CollapsibleItem
              title="Carousel"
              defaultOpen
              showTitle={controls.carouselTitleVisible}
            >
              <CarouselSection isPaused={controls.carouselPaused} />
            </CollapsibleItem>
          )}

          {controls.terminalVisible && (
            <CollapsibleItem
              title="Terminal"
              defaultOpen
              showTitle={controls.terminalTitleVisible}
            >
              <TerminalSection />
            </CollapsibleItem>
          )}
        </div>

        <ControlPanel
          carouselVisible={controls.carouselVisible}
          carouselPaused={controls.carouselPaused}
          terminalVisible={controls.terminalVisible}
          carouselTitleVisible={controls.carouselTitleVisible}
          terminalTitleVisible={controls.terminalTitleVisible}
          onToggleCarouselPause={controls.toggleCarouselPause}
          onToggleCarousel={controls.toggleCarousel}
          onToggleTerminal={controls.toggleTerminal}
          onToggleCarouselTitle={controls.toggleCarouselTitle}
          onToggleTerminalTitle={controls.toggleTerminalTitle}
        />
      </RightPanel>
    </div>
  )
}
