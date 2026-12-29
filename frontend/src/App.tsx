import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router'
import { ErrorBoundary } from './components/ErrorBoundary'
import { RequireRole } from './components/RequireRole'
import { TopBar } from './components/TopBar'
import { ApiError } from './lib/api'
import { CartProvider } from './lib/cart'
import { Cart } from './screens/Cart'
import { Checkout } from './screens/Checkout'
import { MedicineDetails } from './screens/MedicineDetails'
import { MyOrders } from './screens/MyOrders'
import { NotFound } from './screens/NotFound'
import { PrescriptionReview } from './screens/PrescriptionReview'
import { Shop } from './screens/Shop'
import { SignIn } from './screens/SignIn'

// Trying again helps when the server is busy, not when it has already said no.
const shouldRetry = (failures: number, error: Error) =>
  failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500)

export function createQueryClient(): QueryClient {
  // The session can end while the site is open. Then the site has to stop looking signed in.
  const onError = (error: Error) => {
    if (error instanceof ApiError && error.status === 401) client.setQueryData(['me'], null)
  }
  const client = new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: { queries: { retry: shouldRetry } },
  })
  return client
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    // Braces matter: newer browsers return a promise here, and React would call it as clean-up.
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export function App({ queryClient }: { queryClient: QueryClient }) {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <ScrollToTop />
        <TopBar />
        <ErrorBoundary>
          <Routes>
            <Route path="/" element={<Shop />} />
            <Route path="/medicines/:slug" element={<MedicineDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route
              path="/checkout"
              element={
                <RequireRole only="customer">
                  <Checkout />
                </RequireRole>
              }
            />
            <Route
              path="/orders"
              element={
                <RequireRole only="customer">
                  <MyOrders />
                </RequireRole>
              }
            />
            <Route path="/sign-in" element={<SignIn />} />
            <Route
              path="/review"
              element={
                <RequireRole only="pharmacist">
                  <PrescriptionReview />
                </RequireRole>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </ErrorBoundary>
      </CartProvider>
    </QueryClientProvider>
  )
}
