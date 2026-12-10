import type { IncomingHttpHeaders } from 'node:http'
import type { UserRole } from '@prisma/client'

export interface AuthenticatedUser {
  id: string
  email: string
  displayName: string
  role: UserRole
}

export interface AuthenticatedRequest {
  headers: IncomingHttpHeaders
  method: string
  socket: { remoteAddress?: string }
  user?: AuthenticatedUser
  sessionId?: string
}
