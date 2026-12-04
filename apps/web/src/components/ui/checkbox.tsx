"use client"

import type { ComponentProps } from "react"
import { Checkbox as CheckboxPrimitive, CheckboxIndicator } from "@ui-sdk/react/checkbox"
import { renderElement } from "@ui-sdk/react/primitive"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

type CheckboxProps = ComponentProps<typeof CheckboxPrimitive>

function Checkbox({
  className,
  checked,
  defaultChecked,
  indeterminate,
  onCheckedChange,
  render,
  tabIndex,
  ...props
}: Omit<CheckboxProps, "onCheckedChange"> & {
  indeterminate?: boolean
  onCheckedChange?: (checked: boolean, details: Parameters<NonNullable<CheckboxProps["onCheckedChange"]>>[1]) => void
}) {
  return (
    <CheckboxPrimitive
      className={(state) => cn(
        "peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input transition-shadow outline-none group-has-disabled/field:opacity-50 group-has-[:focus-visible]/field-label:ring-0 group-has-[:focus-visible]/field-label:not-data-checked:border-input after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 data-disabled:cursor-not-allowed data-disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground group-has-[:focus-visible]/field-label:data-checked:border-primary dark:data-checked:bg-primary",
        typeof className === "function" ? className(state) : className
      )}
      checked={indeterminate && checked !== undefined ? "indeterminate" : checked}
      defaultChecked={indeterminate ? "indeterminate" : defaultChecked}
      onCheckedChange={(next, details) => onCheckedChange?.(next === true, details)}
      render={tabIndex === undefined ? render : (attributes, state) =>
        renderElement("button", { ...attributes, tabIndex }, render, state)}
      {...props}
    >
      <CheckboxIndicator
        className="grid place-content-center text-current transition-none [&>svg]:size-3.5"
      >
        <CheckIcon />
      </CheckboxIndicator>
    </CheckboxPrimitive>
  )
}

export { Checkbox }
