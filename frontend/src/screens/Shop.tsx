import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronDown, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { Carton } from '../components/Carton'
import { QuantityPicker } from '../components/QuantityPicker'
import { Screen } from '../components/Screen'
import { Empty, LoadError } from '../components/States'
import { PrescriptionTag, StockText } from '../components/Tags'
import { api, type MedicineFilters } from '../lib/api'
import { useCart } from '../lib/cart'
import { useFocusAfterSwap } from '../lib/focus'
import { count, fullName, money } from '../lib/format'
import { useCanOrder } from '../lib/session'
import type { Medicine, MedicineList } from '../lib/types'

const SEARCH_DELAY_MS = 200

function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  const input = useRef<HTMLInputElement>(null)
  // The address changed from outside, for example with the browser's back button.
  if (value !== lastValue) {
    setLastValue(value)
    if (value !== text.trim()) setText(value)
  }

  useEffect(() => {
    if (text.trim() === value) return
    const timer = setTimeout(() => onSearch(text.trim()), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, value, onSearch])

  return (
    <form
      role="search"
      className="relative max-w-3xl"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(text.trim())
      }}
    >
      <Search size={24} className="absolute top-4 left-4 text-ink-soft" aria-hidden />
      <input
        ref={input}
        aria-label="Search by medicine or condition"
        placeholder="Medicine name"
        className="h-14 w-full rounded-control bg-surface pr-14 pl-13 text-subheading font-normal text-ink placeholder:text-ink-soft"
        value={text}
        maxLength={80}
        onChange={(event) => setText(event.target.value)}
      />
      {text && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute top-2 right-2 grid size-10 place-items-center rounded-control text-ink-soft hover:bg-page"
          onClick={() => {
            setText('')
            onSearch('')
            input.current?.focus()
          }}
        >
          <X size={20} aria-hidden />
        </button>
      )}
    </form>
  )
}

function CartControl({ medicine }: { medicine: Medicine }) {
  const { quantityOf, setQuantity } = useCart()
  const quantity = quantityOf(medicine.id)
  const { box, follow } = useFocusAfterSwap(quantity > 0)

  function change(next: number) {
    if (next === 0 || quantity === 0) follow()
    setQuantity(medicine.id, next)
  }

  return (
    <div ref={box}>
      {quantity > 0 ? (
        <QuantityPicker medicine={medicine} quantity={quantity} smallest={0} onChange={change} />
      ) : (
        <Button
          size="small"
          data-next-focus
          disabled={medicine.stock === 0}
          aria-label={`Add to cart: ${fullName(medicine)}`}
          onClick={() => change(1)}
        >
          Add to cart
        </Button>
      )}
    </div>
  )
}

function Shelf({ medicine }: { medicine: Medicine }) {
  const canOrder = useCanOrder()
  return (
    <li className="flex flex-col">
      <div className="flex h-40 items-end justify-center border-b-8 border-line px-4">
        <Carton medicine={medicine} className="h-32" />
      </div>
      <div className="flex flex-1 flex-col items-start gap-1 px-4 pt-3 pb-8">
        <h3 className="text-subheading">
          <Link
            to={`/medicines/${medicine.slug}`}
            className="underline-offset-4 hover:text-gentian hover:underline"
          >
            {medicine.name} {medicine.strength}
          </Link>
        </h3>
        <p className="text-small text-ink-soft">
          {medicine.form}, {medicine.pack_label}
        </p>
        <p className="flex items-baseline gap-3">
          <span className="text-subheading tabular-nums">{money(medicine.price_paisa)}</span>
          <StockText medicine={medicine} />
        </p>
        {medicine.needs_prescription && <PrescriptionTag />}
        {canOrder && (
          <div className="mt-auto pt-2">
            <CartControl medicine={medicine} />
          </div>
        )}
      </div>
    </li>
  )
}

const SHELVES = 'grid grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]'

function LoadingShelves() {
  return (
    <div role="status" aria-label="Loading medicines" className={SHELVES}>
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="animate-pulse pb-8">
          <div className="flex h-40 items-end justify-center border-b-8 border-line">
            <div className="h-24 w-28 rounded-carton bg-line" />
          </div>
          <div className="mx-4 mt-4 h-5 rounded-carton bg-line" />
          <div className="mx-4 mt-3 h-5 w-1/2 rounded-carton bg-line" />
        </div>
      ))}
    </div>
  )
}

interface FiltersProps {
  list: MedicineList | undefined
  filters: MedicineFilters
  onChange: (name: string, value: string) => void
}

function Filters({ list, filters, onChange }: FiltersProps) {
  const row =
    'flex w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left hover:bg-gentian-tint aria-pressed:bg-gentian-tint aria-pressed:font-semibold aria-pressed:text-gentian'
  const total = list?.categories.reduce((sum, category) => sum + category.count, 0)
  const rows = [{ name: '', count: total }, ...(list?.categories ?? [])]
  const [isOpen, setIsOpen] = useState(false)
  return (
    <section aria-label="Filters" className="lg:w-60 lg:shrink-0">
      <Button
        variant="outline"
        className="w-full lg:hidden"
        aria-expanded={isOpen}
        aria-controls="filters"
        onClick={() => setIsOpen(!isOpen)}
      >
        Filters
        <ChevronDown size={20} className={isOpen ? 'rotate-180' : ''} aria-hidden />
      </Button>
      <div
        id="filters"
        className={`${isOpen ? 'flex' : 'hidden'} flex-col gap-6 pt-4 lg:flex lg:pt-0`}
      >
        <div>
          <h2 className="mb-2 px-3 text-subheading">Category</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-1">
            {rows.map(({ name, count: size }) => (
              <li key={name}>
                <button
                  type="button"
                  className={row}
                  aria-pressed={filters.category === name}
                  onClick={() => onChange('category', name)}
                >
                  {name || 'All medicines'}
                  <span className="text-small font-normal text-ink-soft tabular-nums">{size}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <fieldset className="px-3">
          <legend className="mb-2 text-subheading">Show only</legend>
          {[
            { name: 'in_stock', label: 'In stock', isOn: filters.inStock },
            {
              name: 'no_prescription',
              label: 'No prescription needed',
              isOn: filters.noPrescription,
            },
          ].map(({ name, label, isOn }) => (
            <label key={name} className="flex min-h-10 items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-gentian"
                checked={isOn}
                onChange={() => onChange(name, isOn ? '' : '1')}
              />
              {label}
            </label>
          ))}
        </fieldset>
      </div>
    </section>
  )
}

export function Shop() {
  const [params, setParams] = useSearchParams()
  const filters: MedicineFilters = {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    inStock: params.has('in_stock'),
    noPrescription: params.has('no_prescription'),
  }
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery({
    queryKey: ['medicines', filters],
    queryFn: () => api.medicines(filters),
    placeholderData: keepPreviousData,
  })

  const setFilter = (name: string, value: string) =>
    setParams(
      (now) => {
        const next = new URLSearchParams(now)
        if (value) next.set(name, value)
        else next.delete(name)
        return next
      },
      { replace: name === 'q' },
    )

  const band = (
    <div className="on-dark bg-gentian-dark text-surface">
      <div className="mx-auto max-w-[1200px] px-4 py-8">
        <h1 className="mb-4 text-title">Find your medicine</h1>
        <SearchBox value={filters.q} onSearch={(q) => setFilter('q', q)} />
      </div>
    </div>
  )

  return (
    <Screen id="S1" title="Shop" band={band}>
      <div className="flex flex-col gap-8 lg:flex-row">
        <Filters list={data} filters={filters} onChange={setFilter} />
        <section aria-label="Medicines" className="min-w-0 flex-1">
          {isPending && <LoadingShelves />}
          {error && <LoadError error={error} onRetry={refetch} />}
          {data && (
            <>
              <div role="status">
                <h2 className="mb-2 px-4 text-subheading">
                  {count(data.items.length, 'medicine')}
                  {filters.q && ` for “${filters.q}”`}
                  {filters.category && ` in ${filters.category}`}
                </h2>
              </div>
              {data.items.length === 0 ? (
                <Empty title="No medicines match">
                  <p>Check the spelling, or remove the filters to see everything we stock.</p>
                  <Button variant="quiet" onClick={() => setParams({})}>
                    Show all medicines
                  </Button>
                </Empty>
              ) : (
                <ul className={`${SHELVES} ${isPlaceholderData ? 'opacity-60' : ''}`}>
                  {data.items.map((medicine) => (
                    <Shelf key={medicine.id} medicine={medicine} />
                  ))}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </Screen>
  )
}
