import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { FileText, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Carton } from '../components/Carton'
import { FieldError } from '../components/Field'
import { QuantityPicker } from '../components/QuantityPicker'
import { Screen } from '../components/Screen'
import { Empty, Loading, LoadError } from '../components/States'
import { PrescriptionTag } from '../components/Tags'
import { Totals } from '../components/Totals'
import { api } from '../lib/api'
import { useCart } from '../lib/cart'
import { fullName, money, problemText } from '../lib/format'
import type { CartLine, CheckedCart } from '../lib/types'

function Line({ line }: { line: CartLine }) {
  const { quantityOf, setQuantity } = useCart()
  const { medicine } = line
  const name = medicine ? fullName(medicine) : 'Unknown medicine'
  const problem = problemText(line)
  return (
    <li className="flex flex-wrap items-center gap-4 p-4">
      {medicine && <Carton medicine={medicine} className="h-20" />}
      <div className="min-w-48 flex-1">
        {medicine ? (
          <Link
            to={`/medicines/${medicine.slug}`}
            className="font-semibold text-gentian underline underline-offset-4"
          >
            {name}
          </Link>
        ) : (
          <p className="font-semibold">{name}</p>
        )}
        {medicine && (
          <p className="mb-1 text-small text-ink-soft">
            {medicine.pack_label}, {money(medicine.price_paisa)} each
          </p>
        )}
        {medicine?.needs_prescription && <PrescriptionTag />}
        {problem && <FieldError>{problem}</FieldError>}
      </div>
      {medicine && medicine.stock > 0 && (
        <QuantityPicker
          medicine={medicine}
          quantity={quantityOf(medicine.id)}
          onChange={(quantity) => setQuantity(medicine.id, quantity)}
        />
      )}
      <p className="w-24 text-right font-semibold tabular-nums">{money(line.line_total_paisa)}</p>
      <Button
        variant="outline"
        size="small"
        aria-label={`Remove ${name}`}
        onClick={() => setQuantity(line.medicine_id, 0)}
      >
        <Trash2 size={20} aria-hidden />
        Remove
      </Button>
    </li>
  )
}

function Summary({ cart }: { cart: CheckedCart }) {
  const navigate = useNavigate()
  return (
    <aside
      aria-label="Order summary"
      className="flex flex-col gap-4 self-start rounded-panel border border-line bg-surface p-6 lg:w-80"
    >
      <Totals
        subtotal={cart.subtotal_paisa}
        delivery={cart.delivery_paisa}
        total={cart.total_paisa}
      />
      {cart.needs_prescription && (
        <p className="flex gap-2 rounded-control bg-iodine-tint p-3 text-small text-iodine">
          <FileText size={20} className="shrink-0" aria-hidden />
          Have a photo or PDF of your prescription ready for the next step.
        </p>
      )}
      <Button disabled={!cart.can_check_out} onClick={() => navigate('/checkout')}>
        Go to checkout
      </Button>
      {!cart.can_check_out && (
        <p className="text-small text-danger">Fix the marked medicines to continue.</p>
      )}
      <ButtonLink to="/" variant="quiet">
        Keep shopping
      </ButtonLink>
    </aside>
  )
}

export function Cart() {
  const { lines } = useCart()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['cart', lines],
    queryFn: () => api.checkCart(lines),
    enabled: lines.length > 0,
    placeholderData: keepPreviousData,
  })

  return (
    <Screen id="S3" title="Cart" trail={[{ label: 'Shop', to: '/' }]}>
      {lines.length === 0 && (
        <Empty title="Your cart is empty">
          <p>Search for a medicine, or repeat an earlier order.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink to="/">Find a medicine</ButtonLink>
            <ButtonLink to="/orders" variant="quiet">
              My orders
            </ButtonLink>
          </div>
        </Empty>
      )}
      {lines.length > 0 && isPending && <Loading>Checking prices and stock</Loading>}
      {lines.length > 0 && error && <LoadError error={error} onRetry={refetch} />}
      {lines.length > 0 && data && (
        <div className="flex flex-col gap-6 lg:flex-row">
          <ul className="flex-1 divide-y divide-line self-start rounded-panel border border-line bg-surface">
            {data.lines.map((line) => (
              <Line key={line.medicine_id} line={line} />
            ))}
          </ul>
          <Summary cart={data} />
        </div>
      )}
    </Screen>
  )
}
