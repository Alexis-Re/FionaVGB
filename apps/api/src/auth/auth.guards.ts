import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { AuthService } from './auth.service'
import { AuthenticatedRequest } from './auth.types'
import { IS_PUBLIC_KEY, REQUIRED_PERMISSIONS_KEY } from './auth.decorators'
import { Permission, ROLE_PERMISSIONS } from './permissions'
import { getSessionToken } from './session-cookie'

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authService: AuthService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const token = getSessionToken(request)
    if (!token) throw new UnauthorizedException('Iniciá sesión para continuar.')

    const session = await this.authService.authenticateSession(token)
    if (!session) throw new UnauthorizedException('La sesión venció. Iniciá sesión nuevamente.')

    request.user = session.user
    request.sessionId = session.sessionId
    return true
  }
}

@Injectable()
export class CsrfProtectionGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true

    if (request.headers['x-fiona-client'] !== '1') {
      throw new ForbiddenException('Falta el encabezado requerido para esta operación.')
    }

    return true
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])
    if (isPublic) return true

    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    )

    // Routes must explicitly declare permissions (an empty list means any
    // authenticated user); this makes new endpoints deny access by default.
    if (requiredPermissions === undefined) {
      throw new ForbiddenException('Este endpoint todavía no tiene permisos configurados.')
    }
    if (requiredPermissions.length === 0) return true

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const role = request.user?.role
    if (!role) throw new UnauthorizedException('Iniciá sesión para continuar.')

    const granted = ROLE_PERMISSIONS[role]
    if (!requiredPermissions.some((permission) => granted.includes(permission))) {
      throw new ForbiddenException('Tu cuenta no tiene permiso para realizar esta operación.')
    }

    return true
  }
}
