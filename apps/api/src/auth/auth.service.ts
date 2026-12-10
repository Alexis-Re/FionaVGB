import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common'
import { createHash, randomBytes } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'
import { hashPassword, verifyPassword } from './password'
import { AuthenticatedUser } from './auth.types'

const SESSION_TOKEN_BYTES = 32
const SESSION_MAX_AGE_DAYS = 30
const LOGIN_WINDOW_MS = 15 * 60 * 1000
const LOGIN_MAX_ATTEMPTS = 8
const MAX_TRACKED_LOGIN_IPS = 5_000

interface LoginAttempts {
  count: number
  expiresAt: number
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

function publicUser(user: AuthenticatedUser): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
  }
}

@Injectable()
export class AuthService {
  private readonly loginAttempts = new Map<string, LoginAttempts>()
  private readonly dummyPasswordHash = hashPassword('Fiona dummy account password never valid')

  constructor(private readonly prisma: PrismaService) {}

  async login(emailInput: string, password: string, clientIp: string) {
    const email = emailInput.trim().toLocaleLowerCase('en-US')
    this.assertLoginAllowed(clientIp)

    const user = await this.prisma.user.findUnique({ where: { email } })
    const hashToCheck = user?.isActive ? user.passwordHash : await this.dummyPasswordHash
    const passwordMatches = await verifyPassword(password, hashToCheck)

    if (!user || !user.isActive || !passwordMatches) {
      this.recordFailedLogin(clientIp)
      throw new UnauthorizedException('Correo o contraseña incorrectos.')
    }

    this.loginAttempts.delete(clientIp)

    const now = new Date()
    const expiresAt = new Date(now.getTime() + this.sessionTtlMs())
    const token = randomBytes(SESSION_TOKEN_BYTES).toString('base64url')

    await this.prisma.$transaction([
      this.prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { lastLoginAt: now },
      }),
      this.prisma.session.create({
        data: {
          tokenHash: hashToken(token),
          userId: user.id,
          expiresAt,
        },
      }),
    ])

    return {
      token,
      expiresAt,
      user: publicUser(user),
      maxAge: expiresAt.getTime() - now.getTime(),
    }
  }

  async authenticateSession(token: string) {
    const session = await this.prisma.session.findFirst({
      where: {
        tokenHash: hashToken(token),
        expiresAt: { gt: new Date() },
        user: { isActive: true },
      },
      include: { user: true },
    })

    if (!session) return null
    return {
      sessionId: session.id,
      user: publicUser(session.user),
    }
  }

  async logout(token: string | null) {
    if (token) {
      await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } })
    }
  }

  async changePassword(
    userId: string,
    currentSessionId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user || !user.isActive || !(await verifyPassword(currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('La contraseña actual no es correcta.')
    }
    if (currentPassword === newPassword) {
      throw new ConflictException('La nueva contraseña debe ser distinta de la actual.')
    }

    const passwordHash = await hashPassword(newPassword)
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.session.deleteMany({
        where: { userId, id: { not: currentSessionId } },
      }),
    ])
  }

  private sessionTtlMs() {
    const days = Number(process.env.SESSION_TTL_DAYS || 7)
    const safeDays = Number.isInteger(days) && days >= 1 && days <= SESSION_MAX_AGE_DAYS
      ? days
      : 7
    return safeDays * 24 * 60 * 60 * 1000
  }

  private assertLoginAllowed(clientIp: string) {
    const attempt = this.loginAttempts.get(clientIp)
    if (!attempt) return
    if (attempt.expiresAt <= Date.now()) {
      this.loginAttempts.delete(clientIp)
      return
    }
    if (attempt.count >= LOGIN_MAX_ATTEMPTS) {
      throw new HttpException(
        'Demasiados intentos. Esperá unos minutos e intentá nuevamente.',
        HttpStatus.TOO_MANY_REQUESTS,
      )
    }
  }

  private recordFailedLogin(clientIp: string) {
    const now = Date.now()
    const current = this.loginAttempts.get(clientIp)
    if (current && current.expiresAt > now) {
      current.count += 1
      return
    }

    if (this.loginAttempts.size >= MAX_TRACKED_LOGIN_IPS) {
      for (const [ip, attempt] of this.loginAttempts) {
        if (attempt.expiresAt <= now) this.loginAttempts.delete(ip)
      }
      if (this.loginAttempts.size >= MAX_TRACKED_LOGIN_IPS) {
        const oldestIp = this.loginAttempts.keys().next().value
        if (oldestIp) this.loginAttempts.delete(oldestIp)
      }
    }

    this.loginAttempts.set(clientIp, {
      count: 1,
      expiresAt: now + LOGIN_WINDOW_MS,
    })
  }
}
