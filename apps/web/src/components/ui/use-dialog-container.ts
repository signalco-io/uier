"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}
const getBody = () => document.body
const getServerContainer = () => undefined

// Render modals and their backdrops outside app scroll regions. UI SDK preserves live
// regions during a modal, including status messages in other dialogs as they close.
export function useDialogContainer(container?: Element | DocumentFragment | null) {
  const body = useSyncExternalStore<HTMLElement | undefined>(subscribe, getBody, getServerContainer)
  return container ?? body
}
