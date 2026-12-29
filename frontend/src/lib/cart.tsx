import { createContext, type ReactNode, use, useEffect, useMemo, useState } from 'react'
import type { CartEntry } from './types'

const STORAGE_KEY = 'gentian-cart'

function isEntry(value: unknown): value is CartEntry {
  const entry = value as CartEntry | null
  return Number.isInteger(entry?.medicine_id) && Number.isInteger(entry?.quantity)
}

/** Stored text can be old or edited by hand, so anything unexpected gives an empty cart. */
export function readCart(text: string | null): CartEntry[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(value) && value.every(isEntry) ? value : []
  } catch {
    return []
  }
}

/** Returns a new cart with this quantity. Zero removes the medicine. */
export function withQuantity(
  lines: CartEntry[],
  medicineId: number,
  quantity: number,
): CartEntry[] {
  const exists = lines.some((line) => line.medicine_id === medicineId)
  if (quantity <= 0) return lines.filter((line) => line.medicine_id !== medicineId)
  if (!exists) return [...lines, { medicine_id: medicineId, quantity }]
  return lines.map((line) => (line.medicine_id === medicineId ? { ...line, quantity } : line))
}

interface CartValue {
  lines: CartEntry[]
  packs: number
  quantityOf: (medicineId: number) => number
  setQuantity: (medicineId: number, quantity: number) => void
  clear: () => void
}

const CartContext = createContext<CartValue | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState(() => readCart(localStorage.getItem(STORAGE_KEY)))

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
  }, [lines])

  // Another tab changed the cart, for example by placing the order.
  useEffect(() => {
    const update = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setLines(readCart(event.newValue))
    }
    window.addEventListener('storage', update)
    return () => window.removeEventListener('storage', update)
  }, [])

  const value = useMemo<CartValue>(
    () => ({
      lines,
      packs: lines.reduce((sum, line) => sum + line.quantity, 0),
      quantityOf: (id) => lines.find((line) => line.medicine_id === id)?.quantity ?? 0,
      setQuantity: (id, quantity) => setLines((now) => withQuantity(now, id, quantity)),
      clear: () => setLines([]),
    }),
    [lines],
  )
  return <CartContext value={value}>{children}</CartContext>
}

export function useCart(): CartValue {
  const value = use(CartContext)
  if (!value) throw new Error('useCart needs a CartProvider')
  return value
}
