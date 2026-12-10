import type { IncomingHttpHeaders } from 'node:http'

export const SESSION_COOKIE_NAME = 'fiona_session'

export function getSessionToken(request: { headers: IncomingHttpHeaders }) {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return null

  const prefix = `${SESSION_COOKIE_NAME}=`
  const value = cookieHeader
    .split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(prefix))
    ?.slice(prefix.length)

  return value && /^[A-Za-z0-9_-]{40,60}$/.test(value) ? value : null
}

export function sessionCookieOptions(maxAge?: number) {
  const configuredSameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
  const sameSite: 'lax' | 'strict' | 'none' =
    configuredSameSite === 'none' || configuredSameSite === 'strict'
      ? configuredSameSite
      : 'lax'
  const secure = process.env.NODE_ENV === 'production' || sameSite === 'none'

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api',
    ...(maxAge === undefined ? {} : { maxAge }),
  }
}
