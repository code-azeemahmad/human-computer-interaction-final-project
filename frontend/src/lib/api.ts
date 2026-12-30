import type {
  CartEntry,
  CheckedCart,
  Delivery,
  MedicineDetails,
  MedicineList,
  Order,
  OrderQueue,
  OrderStatus,
  Prescription,
  User,
} from './types'

const OFFLINE = 'We could not reach the pharmacy. Check your connection, then try again.'
const UNEXPECTED = 'Something went wrong on our side. Try again in a moment.'

export class ApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(status: number, message: string, fields: Record<string, string> = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

async function toApiError(response: Response): Promise<ApiError> {
  try {
    const { error } = await response.json()
    return new ApiError(response.status, error.message, error.fields)
  } catch {
    // A proxy or crashed server can answer without our JSON error shape.
    return new ApiError(response.status, UNEXPECTED)
  }
}

let lastCall: Promise<unknown> = Promise.resolve()

/**
 * Vercel starts another server when requests overlap, and each server has its own copy of the
 * demo database. Sending one request at a time keeps a visitor on the server that knows them.
 */
function send(path: string, init?: RequestInit): Promise<Response> {
  const call = () => fetch(`/api${path}`, init)
  if (import.meta.env.VITE_ONE_REQUEST_AT_A_TIME !== '1') return call()
  const response = lastCall.then(call)
  lastCall = response
    .then(
      (answer) => answer.clone().arrayBuffer(),
      () => undefined,
    )
    .catch(() => undefined)
  return response
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await send(path, init)
  } catch {
    throw new ApiError(0, OFFLINE)
  }
  if (!response.ok) throw await toApiError(response)
  return response.status === 204 ? (undefined as T) : response.json()
}

function post<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  })
}

export interface MedicineFilters {
  q: string
  category: string
  inStock: boolean
  noPrescription: boolean
}

function filterQuery({ q, category, inStock, noPrescription }: MedicineFilters): string {
  return new URLSearchParams({
    ...(q && { q }),
    ...(category && { category }),
    ...(inStock && { in_stock: 'true' }),
    ...(noPrescription && { no_prescription: 'true' }),
  }).toString()
}

export const api = {
  me: () => request<{ user: User | null }>('/auth/me').then(({ user }) => user),
  signIn: (body: { email: string; password: string }) =>
    post<{ user: User }>('/auth/sign-in', body),
  register: (body: { name: string; email: string; password: string }) =>
    post<{ user: User }>('/auth/register', body),
  signOut: () => post<void>('/auth/sign-out'),

  medicines: (filters: MedicineFilters) =>
    request<MedicineList>(`/medicines?${filterQuery(filters)}`),
  medicine: (slug: string) => request<MedicineDetails>(`/medicines/${encodeURIComponent(slug)}`),
  checkCart: (lines: CartEntry[]) => post<CheckedCart>('/cart/check', { lines }),

  uploadPrescription: (file: File) => {
    const body = new FormData()
    body.append('file', file)
    return request<Prescription>('/prescriptions', { method: 'POST', body })
  },
  placeOrder: (body: { lines: CartEntry[]; delivery: Delivery; prescription_id: number | null }) =>
    post<Order>('/orders', body),
  lastDelivery: () =>
    request<{ delivery: Delivery | null }>('/orders/last-delivery').then(
      ({ delivery }) => delivery,
    ),
  orders: () => request<{ items: Order[] }>('/orders').then(({ items }) => items),
  cancelOrder: (id: number) => post<Order>(`/orders/${id}/cancel`),

  queue: (status: OrderStatus) => request<OrderQueue>(`/pharmacist/orders?status=${status}`),
  setStatus: (id: number, to: OrderStatus, reason?: string) =>
    post<Order>(`/pharmacist/orders/${id}/status`, { to, reason: reason ?? null }),
}

export const prescriptionUrl = (id: number) => `/api/prescriptions/${id}/file`
