import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import {
  amoxicillin,
  customer,
  failure,
  makeOrder,
  mockApi,
  openApp,
  pharmacist,
  runFramesAtOnce,
} from '../test/helpers'

const address = () => screen.getByTestId('address').textContent
const EMPTY_SHOP = { items: [], categories: [] }

describe('S5 My orders', () => {
  const signedIn = { 'GET /auth/me': { user: customer } }

  test('opens details with progress and the reason for a refusal', async () => {
    const order = makeOrder({
      status: 'rejected',
      prescription: { id: 4, original_name: 'rx.png', media_type: 'image/png' },
      events: [
        { status: 'awaiting_review', note: null, at: '2026-12-29T07:00:00Z' },
        { status: 'rejected', note: 'Too blurry', at: '2026-12-29T08:00:00Z' },
      ],
    })
    mockApi({ ...signedIn, 'GET /orders': { items: [order] } })
    const user = openApp('/orders')
    await user.click(await screen.findByRole('button', { name: 'Details of order FP-1007' }))
    expect(screen.getByText('Reason: Too blurry')).toBeInTheDocument()
    expect(screen.getByText('Sent to pharmacist')).toBeInTheDocument()
    expect(screen.queryByText('Delivered')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Cancel order/ })).not.toBeInTheDocument()
  })

  test('asks before cancelling', async () => {
    let order = makeOrder()
    const server = mockApi({
      ...signedIn,
      'GET /orders': () => ({ items: [order] }),
      'POST /orders/7/cancel': () => (order = makeOrder({ status: 'cancelled' })),
    })
    const user = openApp('/orders')
    await user.click(await screen.findByRole('button', { name: 'Cancel order FP-1007' }))
    await user.click(screen.getByRole('button', { name: 'Keep order' }))
    expect(server.calls('POST /orders/7/cancel')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Cancel order FP-1007' }))
    const dialog = screen.getByRole('dialog', { name: 'Cancel order FP-1007?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(await screen.findByText('Cancelled')).toBeInTheDocument()
  })

  test('explains when it is too late to cancel', async () => {
    mockApi({
      ...signedIn,
      'GET /orders': { items: [makeOrder()] },
      'POST /orders/7/cancel': failure(409, 'This order can no longer make that change.'),
    })
    const user = openApp('/orders')
    await user.click(await screen.findByRole('button', { name: 'Cancel order FP-1007' }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel order' }),
    )
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer')
  })

  test('is helpful when empty', async () => {
    mockApi({ ...signedIn, 'GET /orders': { items: [] } })
    openApp('/orders')
    expect(await screen.findByText('No orders yet')).toBeInTheDocument()
  })
})

describe('S6 Sign in', () => {
  test('returns to the page that asked for it', async () => {
    let user: typeof customer | null = null
    mockApi({
      'GET /auth/me': () => ({ user }),
      'POST /auth/sign-in': () => ({ user: (user = customer) }),
      'GET /orders': { items: [] },
    })
    const actor = openApp('/orders')
    await actor.type(await screen.findByLabelText('Email'), 'a@b.pk')
    await actor.type(screen.getByLabelText('Password'), 'long-enough{Enter}')
    expect(await screen.findByText('No orders yet')).toBeInTheDocument()
    expect(address()).toBe('/orders')
  })

  test('shows a wrong password', async () => {
    mockApi({ 'POST /auth/sign-in': failure(401, 'The email or password is not correct.') })
    const user = openApp('/sign-in')
    await user.type(await screen.findByLabelText('Password'), 'nope{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('not correct')
  })

  test('creates an account and marks bad fields', async () => {
    runFramesAtOnce()
    let isUsed = true
    mockApi({
      'GET /medicines': EMPTY_SHOP,
      'POST /auth/register': () =>
        isUsed ? failure(409, 'Used', { email: 'Already used' }) : { user: customer },
    })
    const user = openApp('/sign-in')
    await user.click(await screen.findByRole('button', { name: 'Create account' }))
    await user.type(screen.getByLabelText('Full name'), 'Ayesha')
    await user.click(screen.getAllByRole('button', { name: 'Create account' }).at(-1)!)
    expect(await screen.findByText('Already used')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveFocus())
    isUsed = false
    await user.click(screen.getAllByRole('button', { name: 'Create account' }).at(-1)!)
    expect(await screen.findByText('Ayesha Khan')).toBeInTheDocument()
    expect(address()).toBe('/')
  })

  test('signs out after asking and opens the shop', async () => {
    mockApi({
      'GET /auth/me': { user: customer },
      'GET /orders': { items: [] },
      'GET /medicines': EMPTY_SHOP,
      'POST /auth/sign-out': () => new Response(null, { status: 204 }),
    })
    const user = openApp('/orders')
    await user.click(await screen.findByRole('button', { name: /Sign out/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('link', { name: 'Sign in' })).toBeInTheDocument()
    expect(address()).toBe('/')
  })
})

describe('S7 Prescription review', () => {
  test('sign-out question does not mention a cart, because a pharmacist has none', async () => {
    mockApi({
      'GET /auth/me': { user: pharmacist },
      'GET /pharmacist/orders': { items: [], counts: {} },
    })
    const user = openApp('/review')
    await user.click(await screen.findByRole('button', { name: /Sign out/ }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Decisions you made are saved.')
    expect(screen.getByRole('dialog')).not.toHaveTextContent(/cart/)
  })

  const waiting = makeOrder({
    status: 'awaiting_review',
    items: [{ medicine: amoxicillin, quantity: 1, price_paisa: 6000 }],
    prescription: { id: 4, original_name: 'rx.png', media_type: 'image/png' },
  })
  const second = makeOrder({
    id: 8,
    number: 'FP-1008',
    status: 'awaiting_review',
    prescription: { id: 5, original_name: 'rx.pdf', media_type: 'application/pdf' },
  })
  const signedIn = { 'GET /auth/me': { user: pharmacist } }

  test('approves an order and opens the next one', async () => {
    let items = [waiting, second]
    const server = mockApi({
      ...signedIn,
      'GET /pharmacist/orders': () => ({ items, counts: { awaiting_review: items.length } }),
      'POST /pharmacist/orders/7/status': () => {
        items = [second]
        return waiting
      },
    })
    const user = openApp('/review')
    expect(await screen.findByAltText('Prescription from Ayesha Khan')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Approve order' }))
    expect(await screen.findByText('FP-1007 is approved.')).toBeInTheDocument()
    expect(server.lastBody('POST /pharmacist/orders/7/status')).toEqual({
      to: 'confirmed',
      reason: null,
    })
    expect(await screen.findByRole('heading', { name: 'Order FP-1008' })).toBeInTheDocument()
    expect(screen.getByTitle('Prescription')).toBeInTheDocument()
  })

  test('needs a reason to refuse', async () => {
    const server = mockApi({
      ...signedIn,
      'GET /pharmacist/orders': { items: [waiting, second], counts: {} },
      'POST /pharmacist/orders/8/status': (init?: RequestInit) =>
        JSON.parse(String(init?.body)).reason
          ? second
          : failure(422, 'x', { reason: 'Write a reason.' }),
    })
    const user = openApp('/review')
    await user.click(await screen.findByRole('button', { name: /FP-1008/ }))
    await user.click(screen.getByRole('button', { name: 'Do not approve' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Do not approve' }))
    expect(await within(dialog).findByText('Write a reason.')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: /out of date/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Do not approve' }))
    expect(await screen.findByText('FP-1008 was not approved.')).toBeInTheDocument()
    expect(server.lastBody('POST /pharmacist/orders/8/status').reason).toMatch(/out of date/)
  })

  test.each([
    ['To send', 'confirmed', 'Send for delivery', 'FP-1007 is out for delivery.'],
    ['On the way', 'out_for_delivery', 'Mark as delivered', 'FP-1007 is delivered.'],
  ] as const)('%s moves the order along', async (tab, status, action, message) => {
    mockApi({
      ...signedIn,
      'GET /pharmacist/orders': { items: [makeOrder({ status })], counts: {} },
      'POST /pharmacist/orders/7/status': makeOrder(),
    })
    const user = openApp('/review')
    await user.click(await screen.findByRole('button', { name: new RegExp(tab) }))
    await user.click(await screen.findByRole('button', { name: action }))
    expect(await screen.findByText(message)).toBeInTheDocument()
  })

  test('shows an empty list and an error', async () => {
    let isDown = false
    mockApi({
      ...signedIn,
      'GET /pharmacist/orders': () => (isDown ? failure(500, 'Down') : { items: [], counts: {} }),
    })
    const user = openApp('/review')
    expect(await screen.findByText('No prescriptions to check')).toBeInTheDocument()
    isDown = true
    await user.click(screen.getByRole('button', { name: 'Refresh list' }))
    expect(await screen.findByText('Down')).toBeInTheDocument()
  })
})

describe('access and errors', () => {
  test.each([
    [customer, '/review', 'Only pharmacists can review'],
    [pharmacist, '/orders', 'Only customers can order'],
  ])('keeps each role on its own screens', async (user, path, text) => {
    mockApi({ 'GET /auth/me': { user } })
    openApp(path)
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  test('explains when the account cannot load', async () => {
    mockApi({ 'GET /auth/me': failure(500, 'Down') })
    openApp('/orders')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })

  test('unknown addresses lead back to the shop', async () => {
    mockApi({})
    openApp('/nowhere')
    expect(screen.getByRole('link', { name: 'Back to shop' })).toHaveAttribute('href', '/')
  })

  test('a crash shows a way out', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockApi({ 'GET /medicines': { items: 'broken', categories: [] } })
    openApp('/')
    expect(await screen.findByText('This page stopped working')).toBeInTheDocument()
  })

  test('the phone menu opens and closes', async () => {
    mockApi({})
    const user = openApp('/cart')
    const menu = screen.getByRole('button', { name: 'Menu' })
    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'true')
    await user.click(menu)
    expect(menu).toHaveAttribute('aria-expanded', 'false')
  })
})
