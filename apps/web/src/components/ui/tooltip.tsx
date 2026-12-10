"use client"

import * as React from "react"
import * as TooltipPrimitive from "@ui-sdk/react/tooltip"
import { cn } from "cn"

const TooltipDelay = React.createContext(0)

function TooltipProvider({ delay = 0, children }: { delay?: number; children: React.ReactNode }) {
  return <TooltipDelay.Provider value={delay}>{children}</TooltipDelay.Provider>
}

function Tooltip({ delay, ...props }: TooltipPrimitive.TooltipProps) {
  const defaultDelay = React.useContext(TooltipDelay)
  return <TooltipPrimitive.Tooltip delay={delay ?? defaultDelay} {...props} />
}

function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.TooltipTrigger>) {
  return <TooltipPrimitive.TooltipTrigger {...props} />
}

function TooltipContent({
  className,
  side = "top",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  children,
  ...props
}: Omit<React.ComponentProps<typeof TooltipPrimitive.TooltipContent>, "children"> & { children?: React.ReactNode }) {
  return (
    <TooltipPrimitive.TooltipContent
      align={align}
      alignOffset={alignOffset}
      side={side}
      sideOffset={sideOffset}
      className={cn(
        "inline-flex w-fit max-w-xs origin-(--transform-origin) items-center gap-1.5 rounded-md bg-foreground px-3 py-1.5 text-xs text-background has-data-[slot=kbd]:pr-1.5 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 **:data-[slot=kbd]:relative **:data-[slot=kbd]:isolate **:data-[slot=kbd]:z-50 **:data-[slot=kbd]:rounded-sm data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-instant:animate-none",
        className
      )}
      {...props}
    >
      {children}
      <TooltipPrimitive.TooltipArrow className="absolute size-2.5 rotate-45 rounded-[2px] bg-foreground data-[side=bottom]:-top-1 data-[side=left]:-right-1 data-[side=right]:-left-1 data-[side=top]:-bottom-1" />
    </TooltipPrimitive.TooltipContent>
  )
}

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider }
