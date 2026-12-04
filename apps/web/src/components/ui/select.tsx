"use client"

import * as React from "react"
import * as SelectPrimitive from "@ui-sdk/react/select"
import { cn } from "cn"
import { ChevronDownIcon, CheckIcon, ChevronUpIcon } from "lucide-react"

type SelectItems<T> = { items?: SelectPrimitive.ListData<T> | Record<string, string> }
type SingleSelectProps<T> = Omit<Extract<SelectPrimitive.SelectProps<T, false>, { multiple?: false }>, "items"> & SelectItems<T>
type MultipleSelectProps<T> = Omit<SelectPrimitive.SelectProps<T, true>, "items"> & SelectItems<T>

function Select<T extends string = string>(props: MultipleSelectProps<T>): React.ReactElement
function Select<T extends string = string>(props: SingleSelectProps<T>): React.ReactElement
function Select<T extends string = string>(props: SingleSelectProps<T> | MultipleSelectProps<T>) {
  const { items } = props
  const options = Array.isArray(items) || !items
    ? items
    : Object.entries(items).map(([value, label]) => ({ value: value as T, label }))
  if (props.multiple) {
    return <SelectPrimitive.Select<T, true> {...props} items={options} />
  }
  return <SelectPrimitive.Select<T, false> {...props} items={options} />
}

function SelectGroup({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.SelectGroup>) {
  return (
    <SelectPrimitive.SelectGroup
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  )
}

function SelectValue<T = string | null>({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectValue>, "children"> & {
  children?: React.ReactNode | ((value: T) => React.ReactNode)
}) {
  const content = typeof children === "function"
    ? (state: SelectPrimitive.SelectValueState) => children(state.value as T)
    : children
  return (
    <SelectPrimitive.SelectValue
      className={cn("flex flex-1 text-left", className)}
      {...props}
    >
      {content}
    </SelectPrimitive.SelectValue>
  )
}

function SelectTrigger({
  className,
  size = "default",
  children,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectTrigger>, "children"> & {
  children?: React.ReactNode
  size?: "sm" | "default"
}) {
  return (
    <SelectPrimitive.SelectTrigger
      data-size={size}
      className={cn(
        "flex w-fit items-center justify-between gap-1.5 rounded-md border border-input bg-transparent py-2 pr-2 pl-2.5 text-sm whitespace-nowrap transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground data-[size=default]:h-9 data-[size=sm]:h-8 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <ChevronDownIcon aria-hidden="true" className="pointer-events-none size-4 text-muted-foreground" />
    </SelectPrimitive.SelectTrigger>
  )
}

function SelectContent({
  className,
  children,
  side = "bottom",
  sideOffset = 4,
  align = "center",
  alignOffset = 0,
  alignItemWithTrigger = true,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectContent>) {
  return (
    <SelectPrimitive.SelectContent
      data-align-trigger={alignItemWithTrigger}
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      alignItemWithTrigger={alignItemWithTrigger}
      className={cn("relative max-h-(--available-height) w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 data-[align-trigger=true]:animate-none data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95", className)}
      {...props}
    >
      <SelectScrollUpButton />
      <SelectPrimitive.SelectList>{children}</SelectPrimitive.SelectList>
      <SelectScrollDownButton />
    </SelectPrimitive.SelectContent>
  )
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectGroupLabel>) {
  return (
    <SelectPrimitive.SelectGroupLabel
      className={cn("px-2 py-1.5 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

function SelectItem({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.SelectItem<string>>, "children"> & {
  children?: React.ReactNode
}) {
  return (
    <SelectPrimitive.SelectItem
      className={cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground not-data-[variant=destructive]:data-highlighted:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <SelectPrimitive.SelectItemText className="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
        {typeof children === "string" ? children : () => children}
      </SelectPrimitive.SelectItemText>
      <SelectPrimitive.SelectItemIndicator className="pointer-events-none absolute right-2 flex size-4 items-center justify-center">
        <CheckIcon className="pointer-events-none" />
      </SelectPrimitive.SelectItemIndicator>
    </SelectPrimitive.SelectItem>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectSeparator>) {
  return (
    <SelectPrimitive.SelectSeparator
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectScrollUpArrow>) {
  return (
    <SelectPrimitive.SelectScrollUpArrow
      className={cn(
        "top-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronUpIcon />
    </SelectPrimitive.SelectScrollUpArrow>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.SelectScrollDownArrow>) {
  return (
    <SelectPrimitive.SelectScrollDownArrow
      className={cn(
        "bottom-0 z-10 flex w-full cursor-default items-center justify-center bg-popover py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronDownIcon />
    </SelectPrimitive.SelectScrollDownArrow>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
