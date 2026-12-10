import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
} from '@nestjs/common'
import type { Response } from 'express'
import { AuthService } from './auth.service'
import { AuthenticatedRequest } from './auth.types'
import { Permissions, Public } from './auth.decorators'
import { Permission } from './permissions'
import { ChangePasswordDto } from './dto/change-password.dto'
import { LoginDto } from './dto/login.dto'
import { getSessionToken, SESSION_COOKIE_NAME, sessionCookieOptions } from './session-cookie'

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    const clientIp = request.socket.remoteAddress || 'unknown'
    const result = await this.authService.login(dto.email, dto.password, clientIp)
    response.cookie(SESSION_COOKIE_NAME, result.token, sessionCookieOptions(result.maxAge))
    return result.user
  }

  @Public()
  @Post('logout')
  async logout(
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.logout(getSessionToken(request))
    response.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions())
    return { signedOut: true }
  }

  @Permissions()
  @Get('me')
  currentUser(@Req() request: AuthenticatedRequest) {
    return request.user
  }

  @Permissions(Permission.ACCOUNT_PASSWORD_CHANGE)
  @Post('password')
  async changePassword(
    @Body() dto: ChangePasswordDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.authService.changePassword(
      request.user!.id,
      request.sessionId!,
      dto.currentPassword,
      dto.newPassword,
    )
    response.clearCookie(SESSION_COOKIE_NAME, sessionCookieOptions())
    return { passwordChanged: true, signedOut: true }
  }
}
