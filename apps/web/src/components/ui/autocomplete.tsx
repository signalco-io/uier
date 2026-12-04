"use client"

import { createContext, useContext, useState, type ComponentProps, type ReactNode } from "react"
import * as AutocompletePrimitive from "@ui-sdk/react/autocomplete"
import { cn } from "cn"
import { ChevronDownIcon } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/src/components/ui/input-group"
import { useAppI18n } from "@/src/lib/i18n/client"

type AutocompleteController = ReturnType<typeof AutocompletePrimitive.createAutocompleteController>

const AutocompleteField = createContext<{
  anchor: HTMLDivElement | null
  setAnchor: (element: HTMLDivElement | null) => void
  openOnInputClick: boolean
  controller: AutocompleteController
} | null>(null)

function Autocomplete({
  children,
  controller,
  openOnInputClick = false,
  ...props
}: AutocompletePrimitive.AutocompleteProps & { openOnInputClick?: boolean }) {
  const [defaultController] = useState(AutocompletePrimitive.createAutocompleteController)
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null)
  const fieldController = controller ?? defaultController
  return (
    <AutocompleteField.Provider value={{ anchor, setAnchor, openOnInputClick, controller: fieldController }}>
      <AutocompletePrimitive.Autocomplete controller={fieldController} {...props}>
        {children}
      </AutocompletePrimitive.Autocomplete>
    </AutocompleteField.Provider>
  )
}

function AutocompleteTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof AutocompletePrimitive.AutocompleteTrigger>) {
  return (
    <AutocompletePrimitive.AutocompleteTrigger
      className={(state) => cn("[&_svg:not([class*='size-'])]:size-4", typeof className === "function" ? className(state) : className)}
      {...props}
    >
      {(state) => (
        <>
          {typeof children === "function" ? children(state) : children}
          <ChevronDownIcon aria-hidden="true" className="pointer-events-none size-4 text-muted-foreground" />
        </>
      )}
    </AutocompletePrimitive.AutocompleteTrigger>
  )
}

function AutocompleteInput({
  className,
  children,
  disabled = false,
  showTrigger = true,
  triggerLabel = "Show suggestions",
  onClick,
  ...props
}: Omit<ComponentProps<typeof AutocompletePrimitive.AutocompleteInput>, "className"> & {
  className?: string
  children?: ReactNode
  showTrigger?: boolean
  /** The trigger's accessible name (it only has an icon) */
  triggerLabel?: string
}) {
  const { t } = useAppI18n()
  const field = useContext(AutocompleteField)
  return (
    <InputGroup ref={field?.setAnchor} className={cn("w-auto", className)}>
      <AutocompletePrimitive.AutocompleteInput
        render={<InputGroupInput disabled={disabled || undefined} />}
        onClick={(event) => {
          onClick?.(event)
          if (!event.defaultPrevented && field?.openOnInputClick) {
            field.controller.setOpen(true, { reason: "trigger-press", event: event.nativeEvent })
          }
        }}
        {...props}
      />
      {showTrigger && (
        <InputGroupAddon align="inline-end">
          <AutocompleteTrigger
            aria-label={triggerLabel === "Show suggestions" ? t("Show suggestions") : triggerLabel}
            render={<InputGroupButton size="icon-xs" variant="ghost" className="data-open:bg-transparent" disabled={disabled || undefined} />}
          />
        </InputGroupAddon>
      )}
      {children}
    </InputGroup>
  )
}

function AutocompleteContent({
  className,
  side = "bottom",
  sideOffset = 6,
  align = "start",
  alignOffset = 0,
  anchor,
  ...props
}: ComponentProps<typeof AutocompletePrimitive.AutocompleteContent>) {
  const field = useContext(AutocompleteField)
  return (
    <AutocompletePrimitive.AutocompleteContent
      side={side}
      sideOffset={sideOffset}
      align={align}
      alignOffset={alignOffset}
      anchor={anchor === undefined ? field?.anchor : anchor}
      className={(state) => cn(
        "group/autocomplete-content max-h-(--available-height) w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) overflow-hidden rounded-md bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 [--list-height:var(--available-height)] data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    />
  )
}

function AutocompleteList({
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof AutocompletePrimitive.AutocompleteList>, "children"> & {
  children?: ReactNode | ((item: string) => ReactNode)
}) {
  return (
    <AutocompletePrimitive.AutocompleteList
      className={(state) => cn(
        "no-scrollbar max-h-[min(calc(--spacing(72)---spacing(9)),var(--list-height))] scroll-py-1 overflow-y-auto overscroll-contain p-1 group-has-data-empty/autocomplete-content:p-0",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    >
      {typeof children === "function"
        ? (state) => state.items.filter((item): item is string => typeof item === "string").map(children)
        : children}
    </AutocompletePrimitive.AutocompleteList>
  )
}

function AutocompleteItem({
  className,
  ...props
}: ComponentProps<typeof AutocompletePrimitive.AutocompleteItem>) {
  return (
    <AutocompletePrimitive.AutocompleteItem
      className={(state) => cn(
        "relative flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    />
  )
}

function AutocompleteEmpty({
  className,
  ...props
}: ComponentProps<typeof AutocompletePrimitive.AutocompleteEmpty>) {
  return (
    <AutocompletePrimitive.AutocompleteEmpty
      className={(state) => cn(
        "hidden w-full items-center gap-2 px-3 py-2 text-sm text-muted-foreground data-empty:flex [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        typeof className === "function" ? className(state) : className
      )}
      {...props}
    />
  )
}

export {
  Autocomplete,
  AutocompleteInput,
  AutocompleteContent,
  AutocompleteList,
  AutocompleteItem,
  AutocompleteEmpty,
  AutocompleteTrigger,
}
