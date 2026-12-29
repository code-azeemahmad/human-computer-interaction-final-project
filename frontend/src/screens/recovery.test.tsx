// What happens when something changes behind the user's back: another tab, a lost session,
// another person, or a slow or failing connection.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import {
  customer,
  delivery,
  failure,
  makeCart,
  makeOrder,
  mockApi,
  openApp,
  paracetamol,
  pharmacist,
  putInCart,
} from '../test/helpers'

const signedIn = { 'GET /auth/me': { user: customer } }
const LIST = { items: [paracetamol], categories: [] }
const cartWith = (packs: number) => new RegExp(`^Cart\\s*${packs}\\s*packs?$`)
const address = () => screen.getByTestId('address').textContent

test('asks to sign in again when the session has ended', async () => {
  mockApi({ ...signedIn, 'GET /orders': failure(401, 'Sign in to continue.') })
  openApp('/orders')
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
  expect(address()).toBe('/sign-in?next=%2Forders')
  expect(screen.queryByText('Ayesha Khan')).not.toBeInTheDocument()
})

test('follows the cart when another tab changes it', async () => {
  putInCart(paracetamol, 2)
  mockApi({ 'GET /medicines': LIST })
  openApp('/')
  expect(await screen.findByRole('link', { name: cartWith(2) })).toBeInTheDocument()
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: 'gentian-cart', newValue: '[]' }))
  })
  expect(screen.getByRole('link', { name: cartWith(0) })).toBeInTheDocument()
})

test('counts every quick click on + while prices are still being checked', async () => {
  putInCart(paracetamol)
  let answered = 0
  mockApi({
    'POST /cart/check': () =>
      (answered += 1) === 1 ? makeCart(paracetamol) : new Promise(() => {}),
  })
  const user = openApp('/cart')
  const more = await screen.findByRole('button', { name: /^One more/ })
  await user.click(more)
  await user.click(more)
  expect(screen.getByRole('link', { name: cartWith(3) })).toBeInTheDocument()
})

test('keeps the focus on the control that replaces Add to cart, and back', async () => {
  mockApi({ 'GET /medicines': LIST })
  const user = openApp('/')
  await user.click(await screen.findByRole('button', { name: /^Add to cart/ }))
  expect(screen.getByRole('button', { name: /^One more/ })).toHaveFocus()
  await user.click(screen.getByRole('button', { name: /^One less/ }))
  expect(screen.getByRole('button', { name: /^Add to cart/ })).toHaveFocus()
})

test('stops saying that an order is being packed after it was cancelled', async () => {
  mockApi({ ...signedIn, 'GET /orders': { items: [makeOrder({ status: 'cancelled' })] } })
  openApp('/orders?placed=7')
  expect(await screen.findByRole('heading', { name: /GP-1007/ })).toBeInTheDocument()
  expect(screen.queryByText(/packing it now/)).not.toBeInTheDocument()
})

describe('checkout', () => {
  const base = { ...signedIn, 'GET /orders/last-delivery': { delivery } }

  test('puts a repeated order in the cart when its stock runs out', async () => {
    mockApi({
      ...base,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders': { items: [makeOrder()] },
      'POST /orders': failure(409, 'Your cart changed.'),
    })
    const user = openApp('/checkout?again=7')
    await user.click(await screen.findByRole('button', { name: 'Place order' }))
    const alert = await screen.findByRole('alert')
    await user.click(within(alert).getByRole('link', { name: 'Open cart' }))
    expect(address()).toBe('/cart')
    expect(screen.getByRole('link', { name: cartWith(2) })).toBeInTheDocument()
  })

  test('keeps typed details when a refresh in the background fails', async () => {
    putInCart(paracetamol)
    let isDown = false
    const server = mockApi({
      ...base,
      'POST /cart/check': () => (isDown ? failure(500, 'Down') : makeCart(paracetamol)),
    })
    const user = openApp('/checkout')
    await user.click(await screen.findByRole('button', { name: 'Change details' }))
    await user.type(screen.getByLabelText('House and street'), ' B')
    isDown = true
    fireEvent(window, new Event('visibilitychange'))
    await waitFor(() => expect(server.calls('POST /cart/check')).toHaveLength(2))
    expect(await screen.findByLabelText('House and street')).toHaveValue('House 12 B')
    expect(screen.queryByText('Down')).not.toBeInTheDocument()
  })
})

test('tells the pharmacist when the customer cancelled the order first', async () => {
  let items = [makeOrder({ status: 'awaiting_review' }), makeOrder({ id: 8, number: 'GP-1008' })]
  mockApi({
    'GET /auth/me': { user: pharmacist },
    'GET /pharmacist/orders': () => ({ items, counts: {} }),
    'POST /pharmacist/orders/7/status': () => {
      items = items.slice(1)
      return failure(409, 'This order can no longer make that change.')
    },
  })
  const user = openApp('/review')
  await user.click(await screen.findByRole('button', { name: 'Approve order' }))
  await screen.findByRole('heading', { name: 'Order GP-1008' })
  expect(
    screen.getByText('GP-1007: This order can no longer make that change.'),
  ).toBeInTheDocument()
})
