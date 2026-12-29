import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { signInPath, useUser } from '../lib/session'
import type { Role } from '../lib/types'
import { ButtonLink } from './Button'
import { Screen } from './Screen'
import { Empty, Loading, LoadError } from './States'

/** Sends guests to sign in and brings them back. The API makes the real access decision. */
export function RequireRole({ only, children }: { only: Role; children: ReactNode }) {
  const { data: user, error, isPending, refetch } = useUser()
  const { pathname, search } = useLocation()

  if (isPending) return <Loading>Loading your account</Loading>
  if (error) {
    return (
      <Screen id="error" title="We could not load your account">
        <LoadError error={error} onRetry={refetch} />
      </Screen>
    )
  }
  if (!user) return <Navigate to={signInPath(pathname + search)} replace />
  if (user.role === only) return children
  return (
    <Screen id="not-allowed" title="This page is for another account type">
      <Empty
        title={only === 'customer' ? 'Only customers can order' : 'Only pharmacists can review'}
      >
        <ButtonLink to="/">Back to shop</ButtonLink>
      </Empty>
    </Screen>
  )
}
