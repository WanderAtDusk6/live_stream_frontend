// ============================================
// 配置文件说明 / Configuration Instructions
// ============================================
// 你只需要修改 data/ 目录下的以下文件，就能更新网页内容：
// You only need to modify these files in data/ directory to update the web content:
//
// 1. config.json             - 配置文件 (TechScanner文字、走马灯设置、主题等)
// 2. carousel-1-about.md     - 走马灯卡片1内容 (关于主包)
// 3. carousel-2-live.md      - 走马灯卡片2内容 (当前直播)
// 4. carousel-3-tasks.md     - 走马灯卡片3内容 (今日任务)
// 5. carousel-4-avatar.md    - 走马灯卡片4内容 (头像卡片)
//
// 修改后保存，刷新网页即可看到变化！
// ============================================

import configData from "./config.json"
import type { CarouselItem, ContentType, Theme } from "@/components/live-stream/content-context"
import { parseMarkdown } from "@/lib/markdown"

const carouselContent1 = `# 关于主包

[日常+互动] AI心翎
[编程+其他] 工具人

---

当前阶段工具人代播

---

上方**SYSTEM ONLINE**时，可在弹幕与ai互动哦。`

const carouselContent2 = `# 当前直播

hihihihihi
内容内容内容`

const carouselContent3 = `# 今日直播目标

- [ ] [游戏] 鸣潮3.3
  - [x] 主线进度
  - [ ] 支线任务
  - [ ] 隐藏成就
- [ ] [游戏] 修改数据
  - [ ] 测试测试
  - [ ] 1111
- [x] [其他] 写代码`

const carouselContent4 = `vup: 心翎XinLing (号不创了)`

const carousel1Config = configData.carousel.find((c) => c.id === 1)!
const carousel2Config = configData.carousel.find((c) => c.id === 2)!
const carousel3Config = configData.carousel.find((c) => c.id === 3)!
const carousel4Config = configData.carousel.find((c) => c.id === 4)!

const carousel1 = parseMarkdown(carouselContent1)
const carousel2 = parseMarkdown(carouselContent2)
const carousel3 = parseMarkdown(carouselContent3)

export const appConfig = {
  techScannerText: configData.techScannerText || "SYSTEM ONLINE",
  carousel: {
    autoPlay: configData.carouselAutoPlay !== false,
    interval: configData.carouselInterval || 8000,
    pauseOnHover: false,
  },
  screenShare: {
    video: {
      cursor: "always",
      displaySurface: "monitor" as const,
    },
    audio: false,
  },
}

export const carouselData: CarouselItem[] = [
  {
    id: carousel1Config.id,
    title: carousel1.title || "未命名",
    theme: carousel1Config.theme as Theme,
    content: carousel1.content,
  },
  {
    id: carousel2Config.id,
    title: carousel2.title || "未命名",
    theme: carousel2Config.theme as Theme,
    content: carousel2.content,
  },
  {
    id: carousel3Config.id,
    title: carousel3.title || "未命名",
    theme: carousel3Config.theme as Theme,
    content: carousel3.content,
  },
  {
    id: carousel4Config.id,
    title: carousel4Config.title || "未命名",
    theme: carousel4Config.theme as Theme,
    content: parseMarkdown(carouselContent4).content,
    image: carousel4Config.image,
  },
]
