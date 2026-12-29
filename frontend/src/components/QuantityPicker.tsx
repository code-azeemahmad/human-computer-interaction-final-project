import { Minus, Plus } from 'lucide-react'
import { fullName } from '../lib/format'
import type { Medicine } from '../lib/types'

interface QuantityPickerProps {
  medicine: Medicine
  quantity: number
  onChange: (quantity: number) => void
  smallest?: 0 | 1
}

const BUTTON =
  'grid size-10 place-items-center rounded-control bg-gentian-tint text-gentian hover:bg-line disabled:bg-page disabled:text-ink-soft disabled:cursor-not-allowed'

export function QuantityPicker({
  medicine,
  quantity,
  onChange,
  smallest = 1,
}: QuantityPickerProps) {
  const most = Math.min(medicine.stock, medicine.max_per_order)
  const name = fullName(medicine)
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="flex items-center gap-1">
      <button
        type="button"
        className={BUTTON}
        aria-label={`One less ${name}`}
        disabled={quantity <= smallest}
        onClick={() => onChange(quantity - 1)}
      >
        <Minus size={20} aria-hidden />
      </button>
      <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        className={BUTTON}
        data-next-focus
        aria-label={`One more ${name}`}
        disabled={quantity >= most}
        onClick={() => onChange(quantity + 1)}
      >
        <Plus size={20} aria-hidden />
      </button>
    </div>
  )
}
