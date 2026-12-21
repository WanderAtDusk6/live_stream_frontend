"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { TechCarouselCard } from "./tech-carousel-card"
import { useContent } from "./content-context"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselApi,
} from "@/components/ui/carousel"

interface CarouselSectionProps {
  className?: string
  isPaused?: boolean
}

/**
 * 直播画面的原版紧凑轮播：280px 高的画框、底部圆点、悬浮在右下角。
 * 数据改读统一公告模型；这里不加入管理按钮或任何额外的工具栏。
 */
export function CarouselSection({
  className = "",
  isPaused = false,
}: CarouselSectionProps) {
  const { config } = useContent()
  const carouselApiRef = useRef<CarouselApi | null>(null)
  const [api, setApi] = useState<CarouselApi | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)

  const slides = config?.slides.filter((slide) => slide.enabled) ?? []
  const autoPlay = config?.autoPlay ?? true
  const interval = config?.interval ?? 8000

  const setCarouselApi = useCallback((nextApi: CarouselApi) => {
    carouselApiRef.current = nextApi
    setApi(nextApi)
  }, [])

  // Keep the original dots in sync with the real slide position.
  useEffect(() => {
    if (!api) return
    const syncActiveIndex = () => {
      const count = api.scrollSnapList().length
      const selected = api.selectedScrollSnap()
      setActiveIndex(count > 0 ? ((selected % count) + count) % count : 0)
    }
    api.on("select", syncActiveIndex)
    api.on("reInit", syncActiveIndex)
    return () => {
      api.off("select", syncActiveIndex)
      api.off("reInit", syncActiveIndex)
    }
  }, [api])

  const goToSlide = useCallback((index: number) => {
    carouselApiRef.current?.scrollTo(index)
  }, [])

  const nextSlide = useCallback(() => {
    carouselApiRef.current?.scrollNext()
  }, [])

  useEffect(() => {
    if (!autoPlay || isPaused || slides.length <= 1) return
    const timer = window.setInterval(nextSlide, interval)
    return () => window.clearInterval(timer)
  }, [autoPlay, interval, isPaused, nextSlide, slides.length])

  return (
    <div className={`relative ${className}`}>
      <div className="relative h-[280px] overflow-hidden border border-[#333]">
        {slides.length > 0 ? (
          <Carousel
            setApi={setCarouselApi}
            className="h-full"
            opts={{
              watchDrag: false,
              loop: slides.length > 1,
            }}
          >
            <CarouselContent className="h-full" style={{ height: "280px" }}>
              {slides.map((item) => (
                <CarouselItem
                  key={item.id}
                  className="h-full pl-0"
                  style={{ height: "280px" }}
                >
                  <TechCarouselCard item={item} />
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        ) : (
          config && (
            <div className="flex h-full items-center justify-center px-6 text-center text-xs text-cyan-200/40">
              暂无上屏公告
            </div>
          )
        )}

        {slides.length > 0 && (
          <div className="absolute right-0 bottom-2 left-0 flex justify-center gap-2">
            {slides.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                aria-label={`查看第 ${idx + 1} 条公告：${item.title}`}
                aria-current={activeIndex === idx ? "true" : undefined}
                onClick={() => goToSlide(idx)}
                className={`h-2 w-2 cursor-pointer rounded-full transition-all ${
                  activeIndex === idx
                    ? "bg-white shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                    : "bg-white/50 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
