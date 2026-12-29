import { FileText } from 'lucide-react'
import { STATUS_LABEL } from '../lib/format'
import type { Medicine, OrderStatus } from '../lib/types'

const TAG = 'inline-flex items-center gap-1.5 rounded-control px-2.5 py-1 text-small font-semibold'

const STATUS_LOOK: Record<OrderStatus, string> = {
  awaiting_review: 'bg-iodine-tint text-iodine',
  confirmed: 'bg-success-tint text-success',
  out_for_delivery: 'bg-gentian-tint text-gentian',
  delivered: 'bg-success-tint text-success',
  rejected: 'bg-danger-tint text-danger',
  cancelled: 'bg-page text-ink-soft',
}

export function StatusTag({ status }: { status: OrderStatus }) {
  return <span className={`${TAG} ${STATUS_LOOK[status]}`}>{STATUS_LABEL[status]}</span>
}

export function PrescriptionTag() {
  return (
    <span className={`${TAG} bg-iodine-tint text-iodine`}>
      <FileText size={16} aria-hidden />
      Prescription needed
    </span>
  )
}

const LOW_STOCK = 5

export function StockText({ medicine: { stock } }: { medicine: Medicine }) {
  if (stock === 0) return <span className="text-small text-danger">Out of stock</span>
  if (stock <= LOW_STOCK) return <span className="text-small text-iodine">Only {stock} left</span>
  return <span className="text-small text-success">In stock</span>
}
