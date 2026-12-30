import { useEffect, useRef } from 'react'

/**
 * For a control that replaces itself, such as Add to cart: moves the focus to the last control in
 * the new content, so keyboard users keep their place. Call `follow` when the user presses it.
 */
export function useFocusAfterSwap(shown: boolean) {
  const box = useRef<HTMLDivElement>(null)
  const isFollowing = useRef(false)
  useEffect(() => {
    if (!isFollowing.current) return
    isFollowing.current = false
    box.current
      ?.querySelector<HTMLElement>('[data-next-focus]:enabled, a[data-next-focus]')
      ?.focus()
  }, [shown])
  return { box, follow: () => (isFollowing.current = true) }
}

/** For a form: moves the focus to the first wrong field once a new error is on the screen. */
export function useFocusOnError(error: Error | null) {
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (error) form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus()
  }, [error])
  return form
}
