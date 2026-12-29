import { Check } from 'lucide-react'
import { STATUS_LABEL, when } from '../lib/format'
import type { Order, OrderStatus } from '../lib/types'

const NORMAL_STEPS: OrderStatus[] = ['confirmed', 'out_for_delivery', 'delivered']

/** What happened so far, then what comes next. */
export function OrderSteps({ order }: { order: Order }) {
  const done = order.events.map((event) => event.status)
  const hasStopped = order.status === 'rejected' || order.status === 'cancelled'
  const next = hasStopped ? [] : NORMAL_STEPS.filter((status) => !done.includes(status))
  return (
    <ol className="flex flex-col gap-3">
      {order.events.map((event) => (
        <li key={event.status} className="flex gap-3">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-gentian text-surface">
            <Check size={14} strokeWidth={3} aria-hidden />
          </span>
          <div>
            <p className="font-semibold">
              {event.status === 'awaiting_review'
                ? 'Sent to pharmacist'
                : STATUS_LABEL[event.status]}
            </p>
            <p className="text-small text-ink-soft">{when(event.at)}</p>
            {event.note && <p className="mt-1">Reason: {event.note}</p>}
          </div>
        </li>
      ))}
      {next.map((status) => (
        <li key={status} className="flex gap-3 text-ink-soft">
          <span className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-field-line" />
          <p>{STATUS_LABEL[status]}</p>
        </li>
      ))}
    </ol>
  )
}
