export interface Category {
  id: string
  name: string
  slug: string
}

export type UserRole = 'OWNER' | 'STAFF'

export interface AuthUser {
  id: string
  email: string
  displayName: string
  role: UserRole
}

export interface ManagedUser extends AuthUser {
  isActive: boolean
  lastLoginAt: string | null
  createdAt: string
}

export interface NewUser {
  email: string
  displayName: string
  password: string
  role: UserRole
}

export interface UserUpdate {
  role?: UserRole
  isActive?: boolean
}

export interface BusinessProfile {
  id: string
  name: string
  address: string | null
  city: string | null
  province: string | null
  postalCode: string | null
  phone: string | null
}

export interface UpdateBusinessProfile {
  name: string
  address: string
  city: string
  province: string
  postalCode: string
  phone: string
}

export interface Product {
  id: string
  name: string
  internalCode: string | null
  barcode: string | null
  unit: string
  salePrice: string | number | null
  idealStock: string | number | null
  active: boolean
  category: Category
}

export interface NewProduct {
  name: string
  categoryId: string
  internalCode?: string
  barcode?: string
  unit: string
  salePrice?: number
  idealStock?: number
}

export interface Supplier {
  id: string
  name: string
  contactName: string | null
  phone: string | null
  email: string | null
  notes: string | null
  active: boolean
}

export interface NewSupplier {
  name: string
  contactName?: string
  phone?: string
  email?: string
  notes?: string
}

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Fiona-Client': '1',
      ...init?.headers,
    },
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: string | string[] } | null
    const message = Array.isArray(body?.message) ? body.message.join(', ') : body?.message
    if (response.status === 401 && path !== '/auth/login' && typeof window !== 'undefined') {
      window.dispatchEvent(new Event('fiona:unauthorized'))
    }
    throw new ApiError(message || `Error ${response.status}: no se pudo completar la operación.`, response.status)
  }

  return response.json() as Promise<T>
}

export const api = {
  getCurrentUser: () => request<AuthUser>('/auth/me'),
  login: (email: string, password: string) => request<AuthUser>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
  logout: () => request<{ signedOut: boolean }>('/auth/logout', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) => request<{
    passwordChanged: boolean
    signedOut: boolean
  }>('/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  }),
  getUsers: () => request<ManagedUser[]>('/users'),
  createUser: (user: NewUser) => request<ManagedUser>('/users', {
    method: 'POST',
    body: JSON.stringify(user),
  }),
  updateUser: (id: string, user: UserUpdate) => request<ManagedUser>(`/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(user),
  }),
  getBusinessProfile: () => request<BusinessProfile>('/business-profile'),
  updateBusinessProfile: (profile: UpdateBusinessProfile) => request<BusinessProfile>('/business-profile', {
    method: 'PATCH',
    body: JSON.stringify(profile),
  }),
  getCategories: () => request<Category[]>('/categories'),
  getProducts: (search = '', categoryId = '') => {
    const params = new URLSearchParams()
    if (search.trim()) params.set('search', search.trim())
    if (categoryId) params.set('categoryId', categoryId)
    const query = params.size ? `?${params.toString()}` : ''
    return request<Product[]>(`/products${query}`)
  },
  getSuppliers: () => request<Supplier[]>('/suppliers'),
  createProduct: (product: NewProduct) => request<Product>('/products', {
    method: 'POST',
    body: JSON.stringify(product),
  }),
  updateProduct: (id: string, product: NewProduct) => request<Product>(`/products/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(product),
  }),
  createSupplier: (supplier: NewSupplier) => request<Supplier>('/suppliers', {
    method: 'POST',
    body: JSON.stringify(supplier),
  }),
  updateSupplier: (id: string, supplier: NewSupplier) => request<Supplier>(`/suppliers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(supplier),
  }),
  archiveSupplier: (id: string) => request<Supplier>(`/suppliers/${id}`, {
    method: 'DELETE',
  }),
  archiveProduct: (id: string) => request<Product>(`/products/${id}`, {
    method: 'DELETE',
  }),
}

export function formatMoney(value: Product['salePrice']): string {
  if (value === null || value === undefined || value === '') return 'Precio pendiente'

  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2,
  }).format(Number(value))
}
