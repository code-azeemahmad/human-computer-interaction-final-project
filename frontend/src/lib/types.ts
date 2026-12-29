export type Role = 'customer' | 'pharmacist'

export interface User {
  id: number
  name: string
  email: string
  role: Role
}

export interface Medicine {
  id: number
  slug: string
  name: string
  strength: string
  form: string
  category: string
  pack_label: string
  price_paisa: number
  stock: number
  max_per_order: number
  needs_prescription: boolean
}

export interface MedicineDetails extends Medicine {
  other_versions: Medicine[]
}

export interface MedicineList {
  items: Medicine[]
  categories: { name: string; count: number }[]
}

export interface CartEntry {
  medicine_id: number
  quantity: number
}

export type CartProblem = 'unavailable' | 'out_of_stock' | 'not_enough_stock' | 'over_limit'

export interface CartLine extends CartEntry {
  medicine: Medicine | null
  line_total_paisa: number
  problem: CartProblem | null
}

export interface CheckedCart {
  lines: CartLine[]
  subtotal_paisa: number
  delivery_paisa: number
  total_paisa: number
  needs_prescription: boolean
  can_check_out: boolean
}

export interface Delivery {
  name: string
  phone: string
  address: string
  area: string
}

export interface Prescription {
  id: number
  original_name: string
  media_type: string
}

export type OrderStatus =
  'awaiting_review' | 'confirmed' | 'out_for_delivery' | 'delivered' | 'rejected' | 'cancelled'

export interface Order extends Delivery {
  id: number
  number: string
  status: OrderStatus
  created_at: string
  customer_name: string
  subtotal_paisa: number
  delivery_paisa: number
  total_paisa: number
  prescription: Prescription | null
  items: { medicine: Medicine; quantity: number; price_paisa: number }[]
  events: { status: OrderStatus; note: string | null; at: string }[]
}

export interface OrderQueue {
  items: Order[]
  counts: Partial<Record<OrderStatus, number>>
}
