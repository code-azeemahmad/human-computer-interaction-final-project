import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { Carton } from '../components/Carton'
import { QuantityPicker } from '../components/QuantityPicker'
import { Screen } from '../components/Screen'
import { Empty, Loading, LoadError } from '../components/States'
import { PrescriptionTag, StockText } from '../components/Tags'
import { api, ApiError } from '../lib/api'
import { useCart } from '../lib/cart'
import { useFocusAfterSwap } from '../lib/focus'
import { count, fullName, money } from '../lib/format'
import { useCanOrder } from '../lib/session'
import type { MedicineDetails as Details } from '../lib/types'

const SHOP = { label: 'Shop', to: '/' }

function AddToCart({ medicine }: { medicine: Details }) {
  const { quantityOf, setQuantity } = useCart()
  const inCart = quantityOf(medicine.id)
  const [wanted, setWanted] = useState(1)
  const canOrder = useCanOrder()
  const { box, follow } = useFocusAfterSwap(inCart > 0)

  function change(quantity: number) {
    follow()
    setQuantity(medicine.id, quantity)
  }

  if (medicine.stock === 0) {
    return (
      <p className="rounded-control bg-danger-tint p-4 text-danger">
        This pack is out of stock.
        {medicine.other_versions.length > 0 && ' See the other packs below.'}
      </p>
    )
  }
  if (!canOrder) return null
  if (inCart > 0) {
    return (
      <div ref={box} className="flex flex-wrap items-center gap-4">
        <p role="status" className="font-semibold text-success">
          {count(inCart, 'pack')} in your cart
        </p>
        <ButtonLink to="/cart" data-next-focus>
          View cart
        </ButtonLink>
        <Button variant="quiet" onClick={() => change(0)}>
          Remove from cart
        </Button>
      </div>
    )
  }
  return (
    <div ref={box} className="flex flex-wrap items-center gap-4">
      <QuantityPicker medicine={medicine} quantity={wanted} onChange={setWanted} />
      <Button onClick={() => change(wanted)}>Add to cart</Button>
    </div>
  )
}

function OtherVersions({ medicine }: { medicine: Details }) {
  if (medicine.other_versions.length === 0) return null
  return (
    <section className="mt-12">
      <h2 className="mb-3 text-heading">Other {medicine.name.toLowerCase()} packs</h2>
      <ul className="divide-y divide-line rounded-panel border border-line bg-surface">
        {medicine.other_versions.map((other) => (
          <li key={other.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-4 py-3">
            <Carton medicine={other} className="h-14" />
            <Link
              to={`/medicines/${other.slug}`}
              className="font-semibold text-gentian underline underline-offset-4"
            >
              {fullName(other)}
            </Link>
            <span className="text-ink-soft">{other.pack_label}</span>
            <StockText medicine={other} />
            <span className="ml-auto font-semibold tabular-nums">{money(other.price_paisa)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function MedicineDetails() {
  const { slug = '' } = useParams()
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['medicine', slug],
    queryFn: () => api.medicine(slug),
  })

  if (isPending || error) {
    const isMissing = error instanceof ApiError && error.status === 404
    return (
      <Screen id="S2" title={isMissing ? 'Medicine not found' : 'Medicine details'} trail={[SHOP]}>
        {isPending && <Loading>Loading medicine</Loading>}
        {isMissing && (
          <Empty title="We do not stock this medicine">
            <ButtonLink to="/">Back to shop</ButtonLink>
          </Empty>
        )}
        {error && !isMissing && <LoadError error={error} onRetry={refetch} />}
      </Screen>
    )
  }

  const category = {
    label: data.category,
    to: `/?${new URLSearchParams({ category: data.category })}`,
  }
  return (
    <Screen id="S2" title={fullName(data)} trail={[SHOP, category]}>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="flex items-end justify-center rounded-panel border border-line bg-surface px-8 pt-12">
          <Carton medicine={data} className="w-full max-w-sm border-b-12 border-line" />
        </div>
        <div className="flex flex-col items-start gap-4">
          <p className="flex items-baseline gap-4">
            <span className="text-title tabular-nums">{money(data.price_paisa)}</span>
            <StockText medicine={data} />
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-ink-soft">Pack</dt>
            <dd>{data.pack_label}</dd>
            <dt className="text-ink-soft">Strength</dt>
            <dd>{data.strength}</dd>
            <dt className="text-ink-soft">Form</dt>
            <dd>{data.form}</dd>
            <dt className="text-ink-soft">Limit</dt>
            <dd>{count(data.max_per_order, 'pack')} per order</dd>
          </dl>
          {data.needs_prescription && (
            <div className="flex flex-col items-start gap-2">
              <PrescriptionTag />
              <p>
                You add a photo or PDF of it at checkout. A pharmacist checks it before delivery.
              </p>
            </div>
          )}
          <AddToCart key={data.id} medicine={data} />
          <p className="text-small text-ink-soft">
            For how to take this medicine, read the leaflet in the pack or ask a pharmacist.
          </p>
        </div>
      </div>
      <OtherVersions medicine={data} />
    </Screen>
  )
}
