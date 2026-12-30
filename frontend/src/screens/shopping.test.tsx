import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import {
  amoxicillin,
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
  runFramesAtOnce,
} from '../test/helpers'

const LIST = {
  items: [paracetamol, amoxicillin],
  categories: [
    { name: 'Antibiotics', count: 1 },
    { name: 'Pain and fever', count: 1 },
  ],
}
// jsdom joins the parts of a name without spaces; browsers read "Cart 2 packs".
const cartWith = (packs: number) => new RegExp(`^Cart\\s*${packs}\\s*packs?$`)
const address = () => screen.getByTestId('address').textContent

describe('S1 Shop', () => {
  test('adds a medicine and counts it in the top bar', async () => {
    mockApi({ 'GET /medicines': LIST })
    const user = openApp('/')

    await user.click(
      await screen.findByRole('button', { name: 'Add to cart: Paracetamol 500 mg tablet' }),
    )
    await user.click(screen.getByRole('button', { name: 'One more Paracetamol 500 mg tablet' }))

    expect(screen.getByRole('link', { name: cartWith(2) })).toBeInTheDocument()
  })

  test('searches while typing and keeps the search in the address', async () => {
    const server = mockApi({ 'GET /medicines': LIST })
    const user = openApp('/')
    await user.type(screen.getByLabelText('Search by medicine or condition'), 'para')

    await waitFor(() => expect(address()).toBe('/?q=para'))
    expect(await screen.findByText(/for “para”/)).toBeInTheDocument()
    expect(server.calls('GET /medicines').at(-1)?.[0]).toBe('/api/medicines?q=para')

    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    await waitFor(() => expect(address()).toBe('/'))
  })

  test('filters by category and by prescription', async () => {
    const server = mockApi({ 'GET /medicines': LIST })
    const user = openApp('/')
    await user.click(await screen.findByRole('button', { name: /Antibiotics/ }))
    await user.click(screen.getByLabelText('No prescription needed'))
    await user.click(screen.getByLabelText('In stock'))
    await waitFor(() =>
      expect(server.calls('GET /medicines').at(-1)?.[0]).toBe(
        '/api/medicines?category=Antibiotics&in_stock=true&no_prescription=true',
      ),
    )
  })

  test('offers a way back when nothing matches', async () => {
    mockApi({ 'GET /medicines': { ...LIST, items: [] } })
    const user = openApp('/?q=zzz')
    await user.click(await screen.findByRole('button', { name: 'Show all medicines' }))
    expect(address()).toBe('/')
  })

  test('shows an error with a retry', async () => {
    let isDown = true
    mockApi({ 'GET /medicines': () => (isDown ? failure(500, 'Server is down') : LIST) })
    const user = openApp('/')
    expect(await screen.findByRole('alert')).toHaveTextContent('Server is down')
    isDown = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('2 medicines')).toBeInTheDocument()
  })

  test('has no cart for pharmacists', async () => {
    mockApi({ 'GET /medicines': LIST, 'GET /auth/me': { user: pharmacist } })
    openApp('/')
    await screen.findByText('2 medicines')
    await screen.findByRole('link', { name: 'Prescription review' })
    expect(screen.queryByRole('button', { name: /Add/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Cart/ })).not.toBeInTheDocument()
  })
})

describe('S2 Medicine details', () => {
  const PATH = `/medicines/${amoxicillin.slug}`

  test('adds the chosen quantity, then links to the cart', async () => {
    mockApi({ [`GET ${PATH}`]: { ...amoxicillin, other_versions: [paracetamol] } })
    const user = openApp(PATH)
    await user.click(await screen.findByRole('button', { name: /One more/ }))
    await user.click(screen.getByRole('button', { name: 'Add to cart' }))

    expect(screen.getByText('2 packs in your cart')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View cart' })).toHaveAttribute('href', '/cart')
    expect(screen.getByRole('link', { name: 'Antibiotics' })).toHaveAttribute(
      'href',
      '/?category=Antibiotics',
    )
    await user.click(screen.getByRole('button', { name: 'Remove from cart' }))
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeInTheDocument()
  })

  test('points to other packs when out of stock', async () => {
    mockApi({ [`GET ${PATH}`]: { ...amoxicillin, stock: 0, other_versions: [paracetamol] } })
    openApp(PATH)
    expect(await screen.findByText(/See the other packs below/)).toBeInTheDocument()
  })

  test('explains an unknown medicine', async () => {
    mockApi({ [`GET ${PATH}`]: failure(404, 'x') })
    openApp(PATH)
    expect(await screen.findByText('We do not stock this medicine')).toBeInTheDocument()
  })

  test('shows other errors with a retry', async () => {
    mockApi({ [`GET ${PATH}`]: failure(500, 'Broken') })
    openApp(PATH)
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})

describe('S3 Cart', () => {
  test('is helpful when empty', async () => {
    mockApi({})
    openApp('/cart')
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
  })

  test('blocks checkout until a problem is fixed', async () => {
    putInCart(paracetamol, 9)
    const cart = makeCart(paracetamol, { can_check_out: false })
    const lines = [{ ...cart.lines[0]!, problem: 'over_limit' as const }]
    mockApi({ 'POST /cart/check': { ...cart, lines } })
    const user = openApp('/cart')

    expect(await screen.findByText(/limit is 5 packs/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to checkout' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /Remove Paracetamol/ }))
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument()
  })

  test('can remove a medicine that is no longer sold', async () => {
    putInCart(paracetamol)
    const cart = makeCart(paracetamol, { can_check_out: false })
    const lines = [{ ...cart.lines[0]!, medicine: null, problem: 'unavailable' as const }]
    mockApi({ 'POST /cart/check': { ...cart, lines } })
    openApp('/cart')
    expect(await screen.findByRole('button', { name: 'Remove Unknown medicine' })).toBeEnabled()
  })

  test('asks guests to sign in and remembers checkout', async () => {
    putInCart(amoxicillin)
    mockApi({ 'POST /cart/check': makeCart(amoxicillin) })
    const user = openApp('/cart')
    expect(await screen.findByText(/photo or PDF of your prescription ready/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Go to checkout' }))
    await waitFor(() => expect(address()).toBe('/sign-in?next=%2Fcheckout'))
  })
})

describe('S4 Checkout', () => {
  const signedIn = { 'GET /auth/me': { user: customer } }

  test('orders with saved details in one click', async () => {
    putInCart(paracetamol)
    const placed = makeOrder()
    const server = mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': { delivery },
      'POST /orders': placed,
      'GET /orders': { items: [placed] },
    })
    const user = openApp('/checkout')
    expect(await screen.findByText(/House 12, Model Town/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Place order' }))

    expect(await screen.findByText('Order FP-1007 is placed.')).toBeInTheDocument()
    expect(server.lastBody('POST /orders')).toEqual({
      lines: [{ medicine_id: 1, quantity: 1 }],
      delivery,
      prescription_id: null,
    })
    await waitFor(() => expect(screen.getByRole('link', { name: cartWith(0) })).toBeInTheDocument())
  })

  test('lets the customer change saved details', async () => {
    putInCart(paracetamol)
    mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': { delivery },
    })
    const user = openApp('/checkout')
    await user.click(await screen.findByRole('button', { name: 'Change details' }))
    expect(screen.getByLabelText('Area in Lahore')).toHaveValue('Model Town')
  })

  test('never shows the address of the customer who signed out before', async () => {
    putInCart(paracetamol)
    const answers = [delivery, null]
    mockApi({
      ...signedIn,
      'GET /medicines': { items: [], categories: [] },
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': () => ({ delivery: answers.shift() }),
      'POST /auth/sign-out': () => new Response(null, { status: 204 }),
      'POST /auth/sign-in': { user: { ...customer, id: 99, name: 'Omar Malik' } },
    })
    const user = openApp('/checkout')
    await screen.findByText(/House 12, Model Town/)
    await user.click(screen.getByRole('button', { name: /^Sign out/ }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sign out' }))

    await user.click(await screen.findByRole('link', { name: 'Sign in' }))
    await user.type(screen.getByLabelText('Email'), 'omar@example.com')
    await user.type(screen.getByLabelText('Password'), 'farooq-demo')
    await user.click(screen.getAllByRole('button', { name: 'Sign in' }).at(-1)!)
    await screen.findByText('Omar Malik')
    await user.click(screen.getByRole('link', { name: cartWith(1) }))
    await user.click(await screen.findByRole('button', { name: 'Go to checkout' }))

    expect(await screen.findByLabelText('House and street')).toHaveValue('')
    expect(screen.queryByText(/House 12/)).not.toBeInTheDocument()
  })

  test('shows field errors and moves to the first one', async () => {
    runFramesAtOnce()
    putInCart(paracetamol)
    mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': failure(500, 'x'),
      'POST /orders': failure(422, 'Some details need fixing.', {
        phone: 'Enter a mobile number.',
      }),
    })
    const user = openApp('/checkout')
    await user.type(await screen.findByLabelText('House and street'), 'House 1')
    await user.click(screen.getByRole('button', { name: 'Place order' }))
    expect(await screen.findByText('Enter a mobile number.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Mobile number')).toHaveFocus())
  })

  test('refuses a wrong file, then accepts a good one', async () => {
    putInCart(amoxicillin)
    let isBad = true
    mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(amoxicillin),
      'GET /orders/last-delivery': { delivery },
      'POST /prescriptions': () =>
        isBad
          ? failure(415, 'Choose a JPG, PNG or PDF.')
          : { id: 3, original_name: 'rx.png', media_type: 'image/png' },
    })
    const user = openApp('/checkout')
    const input = await screen.findByLabelText(/Choose prescription file/)
    await user.upload(input, new File(['x'], 'rx.png', { type: 'image/png' }))
    expect(await screen.findByText('Choose a JPG, PNG or PDF.')).toBeInTheDocument()
    isBad = false
    await user.upload(input, new File(['x'], 'rx.png', { type: 'image/png' }))
    expect(await screen.findByText('rx.png')).toBeInTheDocument()
  })

  test('links to the cart when stock runs out during checkout', async () => {
    putInCart(paracetamol)
    mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': { delivery },
      'POST /orders': failure(409, 'Your cart changed.'),
    })
    const user = openApp('/checkout')
    await user.click(await screen.findByRole('button', { name: 'Place order' }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('link', { name: 'Open cart' })).toBeInTheDocument()
  })

  test('repeats an order without touching the cart', async () => {
    putInCart(amoxicillin)
    const order = makeOrder()
    const server = mockApi({
      ...signedIn,
      'POST /cart/check': makeCart(paracetamol),
      'GET /orders/last-delivery': { delivery },
      'GET /orders': { items: [order] },
      'POST /orders': order,
    })
    const user = openApp('/orders')
    await user.click(await screen.findByRole('link', { name: 'Order again: FP-1007' }))
    await user.click(await screen.findByRole('button', { name: 'Place order' }))

    expect(await screen.findByText('Order FP-1007 is placed.')).toBeInTheDocument()
    expect(server.lastBody('POST /orders').lines).toEqual([{ medicine_id: 1, quantity: 2 }])
    expect(screen.getByRole('link', { name: cartWith(1) })).toBeInTheDocument()
  })

  test('moves a repeated order to the cart when it needs changes', async () => {
    const cart = makeCart(paracetamol, { can_check_out: false })
    const lines = [{ ...cart.lines[0]!, problem: 'not_enough_stock' as const }]
    mockApi({
      ...signedIn,
      'POST /cart/check': { ...cart, lines },
      'GET /orders/last-delivery': { delivery },
      'GET /orders': { items: [makeOrder()] },
    })
    const user = openApp('/checkout?again=7')
    await user.click(await screen.findByRole('link', { name: 'Fix in cart' }))
    expect(address()).toBe('/cart')
    expect(screen.getByRole('link', { name: cartWith(2) })).toBeInTheDocument()
  })

  test('has nothing to do with an empty cart', async () => {
    mockApi({ ...signedIn, 'GET /orders/last-delivery': { delivery: null } })
    openApp('/checkout')
    expect(await screen.findByText('There is nothing to check out')).toBeInTheDocument()
  })
})
