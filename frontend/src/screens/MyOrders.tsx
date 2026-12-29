import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, CircleCheck, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { OrderSteps } from '../components/OrderSteps'
import { Screen } from '../components/Screen'
import { Alert, Empty, Loading, LoadError } from '../components/States'
import { StatusTag } from '../components/Tags'
import { Totals } from '../components/Totals'
import { api, prescriptionUrl } from '../lib/api'
import { useCart } from '../lib/cart'
import { fullName, money, when } from '../lib/format'
import type { Order } from '../lib/types'

function CancelDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const queryClient = useQueryClient()
  const cancel = useMutation({
    mutationFn: () => api.cancelOrder(order.id),
    onSuccess: onClose,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['orders'] }),
  })
  return (
    <Dialog title={`Cancel order ${order.number}?`} onClose={onClose}>
      <p className="mb-6">Nothing will be delivered or charged. You can order again later.</p>
      {cancel.error && <Alert>{cancel.error.message}</Alert>}
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Keep order
        </Button>
        <Button variant="danger" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
          Cancel order
        </Button>
      </div>
    </Dialog>
  )
}

function OrderDetails({ order }: { order: Order }) {
  return (
    <div className="grid gap-8 border-t border-line p-6 md:grid-cols-3">
      <section aria-label="Progress">
        <OrderSteps order={order} />
      </section>
      <section aria-label="Delivery">
        <h3 className="mb-2 font-semibold">Deliver to</h3>
        <address className="not-italic">
          {order.name}
          <br />
          {order.address}
          <br />
          {order.area}, Lahore
          <br />
          {order.phone}
        </address>
        {order.prescription && (
          <a
            href={prescriptionUrl(order.prescription.id)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-gentian underline underline-offset-4"
          >
            View prescription (opens in a new tab)
          </a>
        )}
      </section>
      <section aria-label="Payment">
        <Totals
          subtotal={order.subtotal_paisa}
          delivery={order.delivery_paisa}
          total={order.total_paisa}
        />
        <p className="mt-2 text-small text-ink-soft">Cash on delivery</p>
      </section>
    </div>
  )
}

function OrderPanel({ order, isOpenAtStart }: { order: Order; isOpenAtStart: boolean }) {
  const navigate = useNavigate()
  const { quantityOf, setQuantity } = useCart()
  const [isOpen, setIsOpen] = useState(isOpenAtStart)
  const [isCancelling, setIsCancelling] = useState(false)
  const canCancel = order.status === 'awaiting_review' || order.status === 'confirmed'

  function orderAgain() {
    for (const { medicine, quantity } of order.items) {
      setQuantity(medicine.id, Math.max(quantity, quantityOf(medicine.id)))
    }
    void navigate('/cart')
  }

  return (
    <li className="rounded-panel border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-4 p-6">
        <div className="min-w-60 flex-1">
          <h2 className="mb-1 flex flex-wrap items-center gap-3 text-subheading">
            Order {order.number} <StatusTag status={order.status} />
          </h2>
          <ul>
            {order.items.map(({ medicine, quantity }) => (
              <li key={medicine.id}>
                {quantity} × {fullName(medicine)}
              </li>
            ))}
          </ul>
          <p className="text-small text-ink-soft">
            {when(order.created_at)}, {money(order.total_paisa)}
          </p>
        </div>
        <Button
          variant="outline"
          size="small"
          aria-expanded={isOpen}
          aria-label={`Details of order ${order.number}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          Details
          <ChevronDown size={20} className={isOpen ? 'rotate-180' : ''} aria-hidden />
        </Button>
        {canCancel && (
          <Button
            variant="outline"
            size="small"
            aria-label={`Cancel order ${order.number}`}
            onClick={() => setIsCancelling(true)}
          >
            Cancel order
          </Button>
        )}
        <Button size="small" aria-label={`Order ${order.number} again`} onClick={orderAgain}>
          <RotateCcw size={20} aria-hidden />
          Order again
        </Button>
      </div>
      {isOpen && <OrderDetails order={order} />}
      {isCancelling && <CancelDialog order={order} onClose={() => setIsCancelling(false)} />}
    </li>
  )
}

function PlacedNotice({ order }: { order: Order }) {
  return (
    <div role="status" className="mb-6 flex gap-3 rounded-control bg-success-tint p-4 text-success">
      <CircleCheck size={24} className="shrink-0" aria-hidden />
      <p>
        <strong className="font-semibold">Order {order.number} is placed.</strong>{' '}
        {order.status === 'awaiting_review'
          ? 'A pharmacist checks your prescription next. The result will show here.'
          : 'We are packing it now.'}
      </p>
    </div>
  )
}

export function MyOrders() {
  const [params] = useSearchParams()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['orders'],
    queryFn: api.orders,
  })
  const placed = data?.find((order) => String(order.id) === params.get('placed'))

  return (
    <Screen id="S5" title="My orders" trail={[{ label: 'Shop', to: '/' }]}>
      {isPending && <Loading>Loading your orders</Loading>}
      {error && <LoadError error={error} onRetry={refetch} />}
      {placed && <PlacedNotice order={placed} />}
      {data?.length === 0 && (
        <Empty title="No orders yet">
          <p>Your orders and their progress will show here.</p>
          <ButtonLink to="/">Find a medicine</ButtonLink>
        </Empty>
      )}
      {data && data.length > 0 && (
        <ul className="flex flex-col gap-4">
          {data.map((order) => (
            <OrderPanel key={order.id} order={order} isOpenAtStart={order === placed} />
          ))}
        </ul>
      )}
    </Screen>
  )
}
