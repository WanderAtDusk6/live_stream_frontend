import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { parseMarkdown } from "@/lib/markdown"

const DATA_DIR = path.join(process.cwd(), "data")

type Theme = "tech-blue" | "tech-purple" | "tech-green" | "tech-red"

interface CarouselConfig {
  id: number
  title?: string
  theme: Theme
  image?: string
}

interface ConfigData {
  techScannerText: string
  carouselAutoPlay: boolean
  carouselInterval: number
  carousel: CarouselConfig[]
}

export async function GET() {
  try {
    const configContent = fs.readFileSync(
      path.join(DATA_DIR, "config.json"),
      "utf-8"
    )
    const config: ConfigData = JSON.parse(configContent)

    const carouselFiles = [
      { id: 1, file: "carousel-1-about.md" },
      { id: 2, file: "carousel-2-live.md" },
      { id: 3, file: "carousel-3-tasks.md" },
      { id: 4, file: "carousel-4-avatar.md" },
    ]

    const carouselData = carouselFiles.map(({ id, file }) => {
      const content = fs.readFileSync(path.join(DATA_DIR, file), "utf-8")
      const parsed = parseMarkdown(content)
      const cardConfig = config.carousel.find((c) => c.id === id)!
      return {
        id,
        title: cardConfig.title || parsed.title || "未命名",
        theme: cardConfig.theme,
        content: parsed.content,
        image: cardConfig.image,
      }
    })

    return NextResponse.json({
      techScannerText: config.techScannerText || "SYSTEM ONLINE",
      carousel: {
        autoPlay: config.carouselAutoPlay !== false,
        interval: config.carouselInterval || 8000,
        pauseOnHover: false,
        data: carouselData,
      },
      screenShare: {
        video: {
          cursor: "always",
          displaySurface: "monitor" as const,
        },
        audio: false,
        pictureInPicture: false,
      },
    })
  } catch (error) {
    console.error("Error reading content files:", error)
    return NextResponse.json(
      { error: "Failed to load content" },
      { status: 500 }
    )
  }
}
