import { useQueryClient } from '@tanstack/react-query'
import { LogOut, Menu, ShoppingCart, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useCart } from '../lib/cart'
import { useUser } from '../lib/session'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { Alert } from './States'

const ITEM =
  'flex h-12 items-center gap-2 rounded-control px-4 font-semibold hover:bg-gentian-tint aria-[current=page]:bg-gentian-tint aria-[current=page]:text-gentian'

const PUBLIC_DATA = new Set<unknown>(['me', 'medicines', 'medicine'])

function SignOutDialog({ note, onClose }: { note: string; onClose: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  async function signOut() {
    try {
      await api.signOut()
    } catch (reason) {
      setError((reason as Error).message)
      return
    }
    onClose()
    await navigate('/')
    queryClient.setQueryData(['me'], null)
    // The next person on this device must not see this person's orders or address.
    queryClient.removeQueries({ predicate: ({ queryKey }) => !PUBLIC_DATA.has(queryKey[0]) })
  }

  return (
    <Dialog title="Sign out?" onClose={onClose}>
      <p className="mb-6">{note}</p>
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-3">
        <Button variant="outline" onClick={onClose}>
          Stay signed in
        </Button>
        <Button onClick={signOut}>Sign out</Button>
      </div>
    </Dialog>
  )
}

const isRepeat = (search: string) => new URLSearchParams(search).has('again')

function CartLink() {
  const { packs } = useCart()
  const { pathname, search } = useLocation()
  // Checkout is part of the cart, unless it repeats an order from My orders.
  const isCurrent = pathname === '/cart' || (pathname === '/checkout' && !isRepeat(search))
  return (
    <Link to="/cart" className={ITEM} aria-current={isCurrent ? 'page' : undefined}>
      <ShoppingCart size={20} aria-hidden />
      Cart
      <span
        aria-live="polite"
        className="min-w-7 rounded-control bg-gentian px-2 text-center text-small leading-6 font-semibold text-surface tabular-nums"
      >
        {packs} <span className="sr-only">{packs === 1 ? 'pack' : 'packs'}</span>
      </span>
    </Link>
  )
}

export function TopBar() {
  const { data: user } = useUser()
  const { pathname, search } = useLocation()
  // The menu belongs to the page it was opened on, so it closes itself after moving.
  const [openOn, setOpenOn] = useState<string | null>(null)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const isOpen = openOn === pathname
  const isPharmacist = user?.role === 'pharmacist'
  const isInOrders = pathname === '/orders' || (pathname === '/checkout' && isRepeat(search))
  const isInShop = pathname === '/' || pathname.startsWith('/medicines/')

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-2 px-4 py-3 md:h-[72px] md:py-0">
        <Link to="/" className="mr-6 flex h-12 items-center gap-3 text-subheading font-bold">
          <img src="/icon.svg" alt="" className="size-9" />
          Gentian Pharmacy
        </Link>
        <Button
          variant="outline"
          className="ml-auto md:hidden"
          aria-expanded={isOpen}
          aria-controls="main-menu"
          onClick={() => setOpenOn(isOpen ? null : pathname)}
        >
          {isOpen ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          Menu
        </Button>
        <nav
          id="main-menu"
          aria-label="Main"
          className={`${isOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 pt-3 md:flex md:w-auto md:flex-1 md:flex-row md:items-center md:pt-0 md:-mr-4`}
        >
          <Link to="/" className={ITEM} aria-current={isInShop ? 'page' : undefined}>
            Shop
          </Link>
          {isPharmacist ? (
            <NavLink to="/review" className={ITEM}>
              Prescription review
            </NavLink>
          ) : (
            <Link to="/orders" className={ITEM} aria-current={isInOrders ? 'page' : undefined}>
              My orders
            </Link>
          )}
          <span className="hidden flex-1 md:block" />
          {!isPharmacist && <CartLink />}
          {user ? (
            <button type="button" className={ITEM} onClick={() => setIsSigningOut(true)}>
              <LogOut size={20} aria-hidden />
              Sign out
              <span className="font-normal text-ink-soft">{user.name}</span>
            </button>
          ) : (
            <NavLink to="/sign-in" className={ITEM}>
              Sign in
            </NavLink>
          )}
        </nav>
      </div>
      {isSigningOut && (
        <SignOutDialog
          note={isPharmacist ? 'Decisions you made are saved.' : 'Your cart stays on this device.'}
          onClose={() => setIsSigningOut(false)}
        />
      )}
    </header>
  )
}
