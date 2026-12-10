import { UserRole } from '@prisma/client'

export enum Permission {
  ACCOUNT_READ = 'account:read',
  ACCOUNT_PASSWORD_CHANGE = 'account:password:change',
  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write',
  CATEGORIES_READ = 'categories:read',
  BUSINESS_READ = 'business:read',
  BUSINESS_WRITE = 'business:write',
  PRODUCTS_READ = 'products:read',
  PRODUCTS_WRITE = 'products:write',
  SUPPLIERS_READ = 'suppliers:read',
  SUPPLIERS_WRITE = 'suppliers:write',
  STOCK_READ = 'stock:read',
  STOCK_WRITE = 'stock:write',
  PURCHASE_ORDERS_READ = 'purchase-orders:read',
  PURCHASE_ORDERS_WRITE = 'purchase-orders:write',
  PRICE_LISTS_READ = 'price-lists:read',
  PRICE_LISTS_WRITE = 'price-lists:write',
}

const staffPermissions: readonly Permission[] = [
  Permission.ACCOUNT_READ,
  Permission.ACCOUNT_PASSWORD_CHANGE,
  Permission.CATEGORIES_READ,
  Permission.BUSINESS_READ,
  Permission.PRODUCTS_READ,
  Permission.PRODUCTS_WRITE,
  Permission.SUPPLIERS_READ,
  Permission.SUPPLIERS_WRITE,
  Permission.STOCK_READ,
  Permission.STOCK_WRITE,
  Permission.PURCHASE_ORDERS_READ,
  Permission.PURCHASE_ORDERS_WRITE,
  Permission.PRICE_LISTS_READ,
  Permission.PRICE_LISTS_WRITE,
]

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  OWNER: Object.values(Permission),
  STAFF: staffPermissions,
}
