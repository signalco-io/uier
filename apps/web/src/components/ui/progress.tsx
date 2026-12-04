"use client"

import type { ComponentProps } from "react"
import * as ProgressPrimitive from "@ui-sdk/react/progress"
import { cn } from "cn"

function Progress({
  className,
  children,
  value,
  ...props
}: ComponentProps<typeof ProgressPrimitive.Progress>) {
  return (
    <ProgressPrimitive.Progress
      value={value}
      className={(state) => cn("flex flex-wrap gap-3", typeof className === "function" ? className(state) : className)}
      {...props}
    >
      {(state) => (
        <>
          {typeof children === "function" ? children(state) : children}
          <ProgressTrack>
            <ProgressIndicator />
          </ProgressTrack>
        </>
      )}
    </ProgressPrimitive.Progress>
  )
}

function ProgressTrack({ className, ...props }: ComponentProps<typeof ProgressPrimitive.ProgressTrack>) {
  return (
    <ProgressPrimitive.ProgressTrack
      className={(state) => cn(
        "relative flex h-1.5 w-full items-center overflow-x-hidden rounded-full bg-muted",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  ...props
}: ComponentProps<typeof ProgressPrimitive.ProgressIndicator>) {
  return (
    <ProgressPrimitive.ProgressIndicator
      className={(state) => cn("h-full bg-primary transition-all", typeof className === "function" ? className(state) : className)}
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ComponentProps<typeof ProgressPrimitive.ProgressLabel>) {
  return (
    <ProgressPrimitive.ProgressLabel
      className={(state) => cn("text-sm font-medium", typeof className === "function" ? className(state) : className)}
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ComponentProps<typeof ProgressPrimitive.ProgressValue>) {
  return (
    <ProgressPrimitive.ProgressValue
      className={(state) => cn(
        "ml-auto text-sm text-muted-foreground tabular-nums",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    />
  )
}

export {
  Progress,
  ProgressTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressValue,
}
