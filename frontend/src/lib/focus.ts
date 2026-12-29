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
