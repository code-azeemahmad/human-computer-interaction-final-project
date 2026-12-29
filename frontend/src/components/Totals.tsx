import { money } from '../lib/format'

interface TotalsProps {
  subtotal: number
  delivery: number
  total: number
}

export function Totals({ subtotal, delivery, total }: TotalsProps) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-y-2 tabular-nums">
      <dt>Medicines</dt>
      <dd className="text-right">{money(subtotal)}</dd>
      <dt>Delivery</dt>
      <dd className="text-right">{delivery === 0 ? 'Free' : money(delivery)}</dd>
      <dt className="border-t border-line pt-3 text-subheading">Total</dt>
      <dd className="border-t border-line pt-3 text-right text-subheading">{money(total)}</dd>
    </dl>
  )
}
