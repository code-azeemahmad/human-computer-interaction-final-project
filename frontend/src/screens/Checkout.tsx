import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Field } from '../components/Field'
import { PrescriptionUpload } from '../components/PrescriptionUpload'
import { Screen } from '../components/Screen'
import { Alert, Empty, Loading, LoadError } from '../components/States'
import { Totals } from '../components/Totals'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import { fullName, money } from '../lib/format'
import { useUser } from '../lib/session'
import type { CartEntry, CheckedCart, Delivery, Prescription } from '../lib/types'

const TRAIL = [
  { label: 'Shop', to: '/' },
  { label: 'Cart', to: '/cart' },
]
const CART_CHANGED = 409

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-panel border border-line bg-surface p-6">
      <h2 className="mb-4 text-heading">{title}</h2>
      {children}
    </section>
  )
}

interface DeliveryFieldsProps {
  value: Delivery
  errors: Record<string, string>
  onChange: (delivery: Delivery) => void
}

function DeliveryFields({ value, errors, onChange }: DeliveryFieldsProps) {
  const field = (name: keyof Delivery) => ({
    name,
    value: value[name],
    error: errors[name],
    required: true,
    onChange: (event: { target: { value: string } }) =>
      onChange({ ...value, [name]: event.target.value }),
  })
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Full name" autoComplete="name" {...field('name')} />
      <Field
        label="Mobile number"
        type="tel"
        autoComplete="tel"
        placeholder="03001234567"
        {...field('phone')}
      />
      <Field label="House and street" autoComplete="street-address" {...field('address')} />
      <Field label="Area in Lahore" autoComplete="address-level3" {...field('area')} />
    </div>
  )
}

function OrderSummary({ cart, children }: { cart: CheckedCart; children: ReactNode }) {
  return (
    <aside
      aria-label="Order summary"
      className="flex flex-col gap-4 self-start rounded-panel border border-line bg-surface p-6 lg:w-88"
    >
      <h2 className="text-heading">Your order</h2>
      <ul className="flex flex-col gap-2">
        {cart.lines.map((line) => (
          <li key={line.medicine_id} className="flex justify-between gap-4">
            <span>
              {line.quantity} × {line.medicine && fullName(line.medicine)}
            </span>
            <span className="tabular-nums">{money(line.line_total_paisa)}</span>
          </li>
        ))}
      </ul>
      <Totals
        subtotal={cart.subtotal_paisa}
        delivery={cart.delivery_paisa}
        total={cart.total_paisa}
      />
      {children}
    </aside>
  )
}

function CheckoutForm({ cart, lines }: { cart: CheckedCart; lines: CartEntry[] }) {
  const { data: user } = useUser()
  const { clear } = useCart()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const [prescription, setPrescription] = useState<Prescription | null>(null)
  const [delivery, setDelivery] = useState<Delivery>({
    name: user?.name ?? '',
    phone: '',
    address: '',
    area: '',
  })

  const order = useMutation({
    mutationFn: () =>
      api.placeOrder({ lines, delivery, prescription_id: prescription?.id ?? null }),
    onSuccess: async (placed) => {
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
      await navigate(`/orders?placed=${placed.id}`)
      clear()
      void queryClient.invalidateQueries({ queryKey: ['medicines'] })
    },
    onError: () =>
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(),
      ),
  })
  const errors = order.error instanceof ApiError ? order.error.fields : {}
  const isCartChanged = order.error instanceof ApiError && order.error.status === CART_CHANGED

  function submit(event: FormEvent) {
    event.preventDefault()
    order.mutate()
  }

  return (
    <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-6 lg:flex-row">
      <div className="flex flex-1 flex-col gap-6">
        {cart.needs_prescription && (
          <Section title="Prescription">
            <PrescriptionUpload
              value={prescription}
              onChange={setPrescription}
              error={prescription ? undefined : errors.prescription}
            />
          </Section>
        )}
        <Section title="Delivery details">
          <DeliveryFields value={delivery} errors={errors} onChange={setDelivery} />
        </Section>
        <Section title="Payment">
          <p>Pay {money(cart.total_paisa)} in cash when your order arrives.</p>
        </Section>
      </div>
      <OrderSummary cart={cart}>
        {order.error && (
          <Alert>
            {order.error.message}{' '}
            {isCartChanged && (
              <Link to="/cart" className="font-semibold underline">
                Open cart
              </Link>
            )}
          </Alert>
        )}
        <Button type="submit" disabled={order.isPending}>
          {order.isPending ? 'Placing order' : 'Place order'}
        </Button>
        <ButtonLink to="/cart" variant="quiet">
          Back to cart
        </ButtonLink>
      </OrderSummary>
    </form>
  )
}

export function Checkout() {
  const { lines } = useCart()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['cart', lines],
    queryFn: () => api.checkCart(lines),
    enabled: lines.length > 0,
  })

  return (
    <Screen id="S4" title="Checkout" trail={TRAIL}>
      {lines.length === 0 && (
        <Empty title="There is nothing to check out">
          <ButtonLink to="/">Find a medicine</ButtonLink>
        </Empty>
      )}
      {lines.length > 0 && isPending && <Loading>Checking prices and stock</Loading>}
      {error && <LoadError error={error} onRetry={refetch} />}
      {data && !data.can_check_out && (
        <Empty title="Some medicines need your attention">
          <p>Stock or limits changed since you added them.</p>
          <ButtonLink to="/cart">Open cart</ButtonLink>
        </Empty>
      )}
      {data?.can_check_out && <CheckoutForm cart={data} lines={lines} />}
    </Screen>
  )
}
