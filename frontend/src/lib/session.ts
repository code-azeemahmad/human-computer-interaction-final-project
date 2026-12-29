import { useQuery } from '@tanstack/react-query'
import { api } from './api'

export const useUser = () => useQuery({ queryKey: ['me'], queryFn: api.me, staleTime: Infinity })

/** Pharmacists look medicines up in the shop but do not order. */
export const useCanOrder = () => useUser().data?.role !== 'pharmacist'

/** Only paths inside this site, so a crafted link cannot send people elsewhere after sign-in. */
export function safeNext(next: string | null): string | null {
  return next && /^\/(?![/\\])[^\t\r\n]*$/.test(next) ? next : null
}

export const signInPath = (next: string) => `/sign-in?next=${encodeURIComponent(next)}`
