"use client"

import { useState } from "react"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

interface CollapsibleItemProps {
  title: string
  defaultOpen?: boolean
  showTitle?: boolean
  children: React.ReactNode
}

export function CollapsibleItem({
  title,
  defaultOpen = false,
  showTitle = true,
  children,
}: CollapsibleItemProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="w-full">
      {showTitle && (
        <CollapsibleTrigger className="flex w-full items-center justify-between border-b border-cyan-500/30 py-2 text-cyan-300 hover:text-cyan-200 hover:no-underline">
          <span>{title}</span>
          {isOpen ? (
            <ChevronUpIcon className="h-4 w-4" />
          ) : (
            <ChevronDownIcon className="h-4 w-4" />
          )}
        </CollapsibleTrigger>
      )}
      <CollapsibleContent className="py-2 text-xs text-cyan-200/80">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
