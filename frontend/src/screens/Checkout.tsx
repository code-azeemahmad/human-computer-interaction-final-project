import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type ReactNode, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Field } from '../components/Field'
import { PrescriptionUpload } from '../components/PrescriptionUpload'
import { type Crumb, Screen } from '../components/Screen'
import { Alert, Empty, Loading, LoadError } from '../components/States'
import { Totals } from '../components/Totals'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import { fullName, money, problemText } from '../lib/format'
import { useUser } from '../lib/session'
import type { CartEntry, CheckedCart, Delivery, Prescription } from '../lib/types'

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

function SavedDelivery({ value, onEdit }: { value: Delivery; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <address className="not-italic">
        <strong className="font-semibold">{value.name}</strong>, {value.phone}
        <br />
        {value.address}, {value.area}, Lahore
      </address>
      <Button variant="outline" size="small" onClick={onEdit}>
        Change details
      </Button>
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

/** Where the medicines come from: the cart, or an earlier order that is being repeated. */
interface Source {
  lines: CartEntry[]
  back: Crumb
  isRepeat: boolean
}

interface CheckoutFormProps {
  cart: CheckedCart
  source: Source
  saved: Delivery | null
}

function CheckoutForm({ cart, source, saved }: CheckoutFormProps) {
  const { data: user } = useUser()
  const { clear } = useCart()
  const fillCart = useFillCart(source)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const [prescription, setPrescription] = useState<Prescription | null>(null)
  const [isEditing, setIsEditing] = useState(!saved)
  const [delivery, setDelivery] = useState<Delivery>(
    saved ?? { name: user?.name ?? '', phone: '', address: '', area: '' },
  )

  const order = useMutation({
    mutationFn: () =>
      api.placeOrder({
        lines: source.lines,
        delivery,
        prescription_id: prescription?.id ?? null,
      }),
    onSuccess: async (placed) => {
      await queryClient.invalidateQueries({ queryKey: ['orders'] })
      await navigate(`/orders?placed=${placed.id}`)
      if (!source.isRepeat) clear()
      void queryClient.invalidateQueries({ queryKey: ['medicines'] })
      void queryClient.invalidateQueries({ queryKey: ['last-delivery'] })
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
          {isEditing ? (
            <DeliveryFields value={delivery} errors={errors} onChange={setDelivery} />
          ) : (
            <SavedDelivery value={delivery} onEdit={() => setIsEditing(true)} />
          )}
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
              <Link to="/cart" className="font-semibold underline" onClick={fillCart}>
                Open cart
              </Link>
            )}
          </Alert>
        )}
        <Button type="submit" disabled={order.isPending}>
          {order.isPending ? 'Placing order' : 'Place order'}
        </Button>
        <ButtonLink to={source.back.to} variant="quiet">
          Back to {source.back.label.toLowerCase()}
        </ButtonLink>
      </OrderSummary>
    </form>
  )
}

/** A repeated order is not in the cart yet, so it is copied there before the cart opens. */
function useFillCart(source: Source) {
  const { setQuantity } = useCart()
  return () => {
    if (!source.isRepeat) return
    for (const line of source.lines) setQuantity(line.medicine_id, line.quantity)
  }
}

/** Stock or limits changed. The cart is where people fix quantities, so send them there. */
function CannotCheckOut({ cart, source }: { cart: CheckedCart; source: Source }) {
  const fillCart = useFillCart(source)

  return (
    <Empty title="Some medicines need your attention">
      <ul>
        {cart.lines
          .filter((line) => line.problem)
          .map((line) => (
            <li key={line.medicine_id}>
              {line.medicine && `${fullName(line.medicine)}: `}
              {problemText(line)}
            </li>
          ))}
      </ul>
      <ButtonLink to="/cart" onClick={fillCart}>
        Fix in cart
      </ButtonLink>
    </Empty>
  )
}

function CheckoutSteps({ source }: { source: Source }) {
  const { lines } = source
  const cart = useQuery({
    queryKey: ['cart', lines],
    queryFn: () => api.checkCart(lines),
    enabled: lines.length > 0,
  })
  // Without saved details the form is simply empty, so a failure here must not block the order.
  const saved = useQuery({ queryKey: ['last-delivery'], queryFn: api.lastDelivery, gcTime: 0 })

  if (lines.length === 0) {
    return (
      <Empty title="There is nothing to check out">
        <ButtonLink to="/">Find a medicine</ButtonLink>
      </Empty>
    )
  }
  // A failed refresh keeps the form, so typed details are not lost.
  if (cart.error && !cart.data) return <LoadError error={cart.error} onRetry={cart.refetch} />
  if (cart.isPending || saved.isPending) return <Loading>Checking prices and stock</Loading>
  if (!cart.data.can_check_out) return <CannotCheckOut cart={cart.data} source={source} />
  return <CheckoutForm cart={cart.data} source={source} saved={saved.data ?? null} />
}

const SHOP = { label: 'Shop', to: '/' }
const CART = { label: 'Cart', to: '/cart' }
const ORDERS = { label: 'My orders', to: '/orders' }

function CartCheckout() {
  const { lines } = useCart()
  return (
    <Screen id="S4" title="Checkout" trail={[SHOP, CART]}>
      <CheckoutSteps source={{ lines, back: CART, isRepeat: false }} />
    </Screen>
  )
}

function RepeatCheckout({ orderId }: { orderId: string }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: api.orders,
  })
  const items = data?.find((order) => String(order.id) === orderId)?.items ?? []
  const lines = items.map(({ medicine, quantity }) => ({ medicine_id: medicine.id, quantity }))
  return (
    <Screen id="S4" title="Checkout" trail={[SHOP, ORDERS]}>
      {isPending && <Loading>Loading your order</Loading>}
      {error && <LoadError error={error} onRetry={refetch} />}
      {data && <CheckoutSteps source={{ lines, back: ORDERS, isRepeat: true }} />}
    </Screen>
  )
}

export function Checkout() {
  const [params] = useSearchParams()
  const again = params.get('again')
  return again ? <RepeatCheckout orderId={again} /> : <CartCheckout />
}
