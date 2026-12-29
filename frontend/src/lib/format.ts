import type { CartLine, Medicine, OrderStatus } from './types'

const rupees = new Intl.NumberFormat('en-PK', { maximumFractionDigits: 2 })
const dayAndTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Karachi',
})

export const money = (paisa: number) => `Rs ${rupees.format(paisa / 100)}`
export const when = (iso: string) => dayAndTime.format(new Date(iso))
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const fullName = (m: Medicine) => `${m.name} ${m.strength} ${m.form.toLowerCase()}`

export const STATUS_LABEL: Record<OrderStatus, string> = {
  awaiting_review: 'Pharmacist is checking',
  confirmed: 'Confirmed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  rejected: 'Not approved',
  cancelled: 'Cancelled',
}

export function problemText({ problem, medicine }: CartLine): string | null {
  switch (problem) {
    case 'unavailable':
      return 'We no longer sell this. Remove it to continue.'
    case 'out_of_stock':
      return 'Out of stock. Remove it to continue.'
    case 'not_enough_stock':
      return `Only ${count(medicine?.stock ?? 0, 'pack')} left. Lower the quantity to continue.`
    case 'over_limit':
      return `The limit is ${count(medicine?.max_per_order ?? 0, 'pack')} per order. Lower the quantity to continue.`
    case null:
      return null
  }
}
