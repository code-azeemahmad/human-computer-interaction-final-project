import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { vi } from 'vitest'
import { App, createQueryClient } from '../App'
import type { CheckedCart, Medicine, Order, User } from '../lib/types'

export const paracetamol: Medicine = {
  id: 1,
  slug: 'paracetamol-500-mg-tablet',
  name: 'Paracetamol',
  strength: '500 mg',
  form: 'Tablet',
  category: 'Pain and fever',
  pack_label: '20 tablets',
  price_paisa: 6000,
  stock: 40,
  max_per_order: 5,
  needs_prescription: false,
}
export const amoxicillin: Medicine = {
  ...paracetamol,
  id: 2,
  slug: 'amoxicillin-500-mg-capsule',
  name: 'Amoxicillin',
  form: 'Capsule',
  category: 'Antibiotics',
  needs_prescription: true,
  stock: 4,
}
export const customer: User = { id: 1, name: 'Ayesha Khan', email: 'a@b.pk', role: 'customer' }
export const pharmacist: User = { id: 2, name: 'Sana Malik', email: 's@b.pk', role: 'pharmacist' }
export const delivery = {
  name: 'Ayesha Khan',
  phone: '03001234567',
  address: 'House 12',
  area: 'Model Town',
}

export function makeOrder(changes: Partial<Order> = {}): Order {
  return {
    ...delivery,
    id: 7,
    number: 'FP-1007',
    status: 'confirmed',
    created_at: '2026-12-29T07:00:00Z',
    customer_name: 'Ayesha Khan',
    subtotal_paisa: 12000,
    delivery_paisa: 15000,
    total_paisa: 27000,
    prescription: null,
    items: [{ medicine: paracetamol, quantity: 2, price_paisa: 6000 }],
    events: [{ status: 'confirmed', note: null, at: '2026-12-29T07:00:00Z' }],
    ...changes,
  }
}

export function makeCart(medicine: Medicine, changes: Partial<CheckedCart> = {}): CheckedCart {
  return {
    lines: [
      { medicine_id: medicine.id, quantity: 1, medicine, line_total_paisa: 6000, problem: null },
    ],
    subtotal_paisa: 6000,
    delivery_paisa: 15000,
    total_paisa: 21000,
    needs_prescription: medicine.needs_prescription,
    can_check_out: true,
    ...changes,
  }
}

export const failure = (status: number, message: string, fields = {}) =>
  new Response(JSON.stringify({ error: { code: 'X', message, fields } }), { status })

type Reply = unknown | ((init?: RequestInit) => unknown)

/** Answers fetch calls from a table such as { 'GET /auth/me': { user } }. */
export function mockApi(replies: Record<string, Reply>) {
  const all: Record<string, Reply> = { 'GET /auth/me': { user: null }, ...replies }
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace('/api', '').split('?')[0]
    const key = `${init?.method ?? 'GET'} ${path}`
    if (!(key in all)) throw new Error(`No mock for ${key}`)
    const reply = all[key]
    const body = typeof reply === 'function' ? await reply(init) : reply
    return body instanceof Response ? body.clone() : new Response(JSON.stringify(body))
  })
  vi.stubGlobal('fetch', fetchMock)
  return {
    calls: (key: string) =>
      fetchMock.mock.calls.filter(
        ([url, init]) =>
          `${init?.method ?? 'GET'} ${url.replace('/api', '').split('?')[0]}` === key,
      ),
    lastBody: (key: string) => {
      const found = fetchMock.mock.calls.filter(
        ([url, init]) => `${init?.method ?? 'GET'} ${url.replace('/api', '')}` === key,
      )
      return JSON.parse(String(found.at(-1)?.[1]?.body))
    },
  }
}

function Address() {
  const { pathname, search } = useLocation()
  return <output data-testid="address">{pathname + search}</output>
}

export function openApp(path: string) {
  const queryClient = createQueryClient()
  queryClient.setDefaultOptions({ queries: { retry: false } })
  render(
    <MemoryRouter initialEntries={[path]} useTransitions={false}>
      <App queryClient={queryClient} />
      <Address />
    </MemoryRouter>,
  )
  return userEvent.setup()
}

export const putInCart = (medicine: Medicine, quantity = 1) =>
  localStorage.setItem('farooq-cart', JSON.stringify([{ medicine_id: medicine.id, quantity }]))

/** The next frame can come before React shows a new error, so focus must not depend on frames. */
export const runFramesAtOnce = () =>
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0)
    return 0
  })
