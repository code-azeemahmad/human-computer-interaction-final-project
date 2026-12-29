import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { FieldError } from '../components/Field'
import { Screen } from '../components/Screen'
import { Alert, Empty, Loading, LoadError } from '../components/States'
import { PrescriptionTag } from '../components/Tags'
import { api, ApiError, prescriptionUrl } from '../lib/api'
import { count, fullName, when } from '../lib/format'
import type { Order, OrderStatus } from '../lib/types'

const TABS = [
  { status: 'awaiting_review', label: 'To check', empty: 'No prescriptions to check' },
  { status: 'confirmed', label: 'To send', empty: 'No orders to send' },
  { status: 'out_for_delivery', label: 'On the way', empty: 'No orders on the way' },
] as const

const REASONS = [
  'The prescription is hard to read. Send a clearer photo.',
  'The prescription is out of date.',
  'The medicine or strength does not match the prescription.',
]

interface Outcome {
  text: string
  isError?: boolean
}

function useMove(order: Order, onDone: (outcome: Outcome) => void) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ to, reason }: { to: OrderStatus; reason?: string; done: string }) =>
      api.setStatus(order.id, to, reason),
    onSuccess: (_, { done }) => onDone({ text: `${order.number} ${done}` }),
    // Somebody else changed the order, so it leaves this list. The reason has to stay on the page.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        onDone({ text: `${order.number}: ${error.message}`, isError: true })
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['queue'] }),
  })
}

interface RejectDialogProps {
  order: Order
  move: ReturnType<typeof useMove>
  onClose: () => void
}

function RejectDialog({ order, move, onClose }: RejectDialogProps) {
  const [reason, setReason] = useState('')
  const fieldError = move.error instanceof ApiError ? move.error.fields.reason : undefined

  function submit(event: FormEvent) {
    event.preventDefault()
    move.mutate({ to: 'rejected', reason, done: 'was not approved.' }, { onSuccess: onClose })
  }

  return (
    <Dialog title={`Do not approve ${order.number}?`} onClose={onClose}>
      <form onSubmit={submit}>
        <p className="mb-3">The order stops and {order.customer_name} sees your reason.</p>
        <div className="mb-3 flex flex-col items-start gap-2">
          {REASONS.map((text) => (
            <button
              key={text}
              type="button"
              aria-pressed={reason === text}
              className="w-full rounded-control border border-line px-3 py-2 text-left hover:bg-page aria-pressed:border-gentian aria-pressed:bg-gentian-tint"
              onClick={() => setReason(text)}
            >
              {text}
            </button>
          ))}
        </div>
        <label htmlFor="reject-reason" className="mb-1 block font-semibold">
          Reason
        </label>
        <textarea
          id="reject-reason"
          className="h-24 w-full rounded-control border border-field-line p-3"
          maxLength={300}
          value={reason}
          aria-invalid={Boolean(fieldError)}
          aria-describedby="reject-error"
          onChange={(event) => setReason(event.target.value)}
        />
        {move.error && (
          <FieldError id="reject-error">{fieldError ?? move.error.message}</FieldError>
        )}
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Go back
          </Button>
          <Button type="submit" variant="danger" disabled={move.isPending}>
            Do not approve
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

function PrescriptionFile({ order }: { order: Order }) {
  if (!order.prescription) {
    return <p className="p-6 text-ink-soft">This order does not need a prescription.</p>
  }
  const url = prescriptionUrl(order.prescription.id)
  return (
    <figure className="p-4">
      {order.prescription.media_type === 'application/pdf' ? (
        <iframe src={url} title="Prescription" className="h-120 w-full" />
      ) : (
        <img
          src={url}
          alt={`Prescription from ${order.customer_name}`}
          className="max-h-120 w-full object-contain"
        />
      )}
      <figcaption className="mt-2 text-center text-small">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-gentian underline underline-offset-4"
        >
          Open full size (new tab)
        </a>
      </figcaption>
    </figure>
  )
}

function Decision({ order, onDone }: { order: Order; onDone: (outcome: Outcome) => void }) {
  const move = useMove(order, onDone)
  const [isRejecting, setIsRejecting] = useState(false)
  return (
    <div className="flex flex-col gap-3">
      {move.error && !isRejecting && <Alert>{move.error.message}</Alert>}
      {order.status === 'awaiting_review' && (
        <>
          <Button
            disabled={move.isPending}
            onClick={() => move.mutate({ to: 'confirmed', done: 'is approved.' })}
          >
            Approve order
          </Button>
          <Button variant="outline" onClick={() => setIsRejecting(true)}>
            Do not approve
          </Button>
        </>
      )}
      {order.status === 'confirmed' && (
        <Button
          disabled={move.isPending}
          onClick={() => move.mutate({ to: 'out_for_delivery', done: 'is out for delivery.' })}
        >
          Send for delivery
        </Button>
      )}
      {order.status === 'out_for_delivery' && (
        <Button
          disabled={move.isPending}
          onClick={() => move.mutate({ to: 'delivered', done: 'is delivered.' })}
        >
          Mark as delivered
        </Button>
      )}
      {isRejecting && (
        <RejectDialog
          order={order}
          move={move}
          onClose={() => {
            setIsRejecting(false)
            move.reset()
          }}
        />
      )}
    </div>
  )
}

function OrderReview({ order, onDone }: { order: Order; onDone: (outcome: Outcome) => void }) {
  return (
    <section
      aria-label={`Order ${order.number}`}
      className="grid flex-1 self-start rounded-panel border border-line bg-surface md:grid-cols-[3fr_2fr] md:divide-x md:divide-line"
    >
      <PrescriptionFile order={order} />
      <div className="flex flex-col gap-6 p-6">
        <div>
          <h2 className="text-heading">Order {order.number}</h2>
          <p>
            {order.customer_name}, {order.phone}
          </p>
          <p className="text-ink-soft">
            {order.address}, {order.area}
          </p>
        </div>
        <div>
          <h3 className="mb-2 font-semibold">Medicines ordered</h3>
          <ul className="flex flex-col gap-3">
            {order.items.map(({ medicine, quantity }) => (
              <li key={medicine.id} className="flex flex-col items-start gap-1">
                <span>
                  <strong className="font-semibold">{fullName(medicine)}</strong>
                  <br />
                  {count(quantity, 'pack')} of {medicine.pack_label}
                </span>
                {medicine.needs_prescription && <PrescriptionTag />}
              </li>
            ))}
          </ul>
        </div>
        <Decision order={order} onDone={onDone} />
      </div>
    </section>
  )
}

export function PrescriptionReview() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find(({ status }) => status === params.get('status')) ?? TABS[0]
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [outcome, setOutcome] = useState<Outcome>({ text: '' })
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['queue', tab.status],
    queryFn: () => api.queue(tab.status),
  })
  // After a decision the order leaves the list, so the next one opens by itself.
  const selected = data?.items.find((order) => order.id === selectedId) ?? data?.items[0]

  return (
    <Screen id="S7" title="Prescription review" trail={[{ label: 'Shop', to: '/' }]}>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {TABS.map(({ status, label }) => (
          <button
            key={status}
            type="button"
            aria-pressed={status === tab.status}
            className="h-12 rounded-control border border-line bg-surface px-4 font-semibold hover:bg-gentian-tint aria-pressed:border-gentian aria-pressed:bg-gentian-tint aria-pressed:text-gentian"
            onClick={() => {
              setParams({ status })
              setOutcome({ text: '' })
            }}
          >
            {label} ({data?.counts[status] ?? 0})
          </button>
        ))}
        <p
          role="status"
          className={`ml-2 font-semibold ${outcome.isError ? 'text-danger' : 'text-success'}`}
        >
          {outcome.text}
        </p>
      </div>
      {isPending && <Loading>Loading orders</Loading>}
      {error && <LoadError error={error} onRetry={refetch} />}
      {data && !selected && (
        <Empty title={tab.empty}>
          <p>New orders show here. Refresh the list to look again.</p>
          <Button variant="quiet" onClick={() => refetch()}>
            Refresh list
          </Button>
        </Empty>
      )}
      {data && selected && (
        <div className="flex flex-col gap-6 lg:flex-row">
          <ul aria-label="Orders, oldest first" className="flex flex-col gap-2 lg:w-64">
            {data.items.map((order) => (
              <li key={order.id}>
                <button
                  type="button"
                  aria-pressed={order.id === selected.id}
                  className="w-full rounded-control border border-line bg-surface p-4 text-left hover:bg-gentian-tint aria-pressed:border-gentian aria-pressed:bg-gentian-tint"
                  onClick={() => setSelectedId(order.id)}
                >
                  <span className="block font-semibold">{order.number}</span>
                  <span className="block">{order.customer_name}</span>
                  <span className="block text-small text-ink-soft">{when(order.created_at)}</span>
                </button>
              </li>
            ))}
          </ul>
          <OrderReview key={selected.id} order={selected} onDone={setOutcome} />
        </div>
      )}
    </Screen>
  )
}
