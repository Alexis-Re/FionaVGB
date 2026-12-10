import { SetMetadata } from '@nestjs/common'
import type { Permission } from './permissions'

export const IS_PUBLIC_KEY = 'fiona:is-public'
export const REQUIRED_PERMISSIONS_KEY = 'fiona:required-permissions'

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true)
export const Permissions = (...permissions: Permission[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions)
