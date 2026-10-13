/**
 * Estructura estándar de los claims de un token JWT emitido por el backend SGAR.
 */
export interface JwtPayload {
  sub?: string;          // User UUID
  sid?: string;          // Session UUID
  token_use?: string;    // 'access' | 'refresh'
  email?: string;
  name?: string;
  role?: string;
  exp?: number;          // Expiration epoch en segundos
  iat?: number;          // Issued at epoch en segundos
  [key: string]: unknown;
}

/**
 * Decodifica el payload de un token JWT en Base64Url sin librerías externas.
 */
export function decodeJwt<T = JwtPayload>(token: string | null | undefined): T | null {
  if (!token || typeof token !== 'string') return null;

  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    let base64Url = parts[1];
    let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');

    // Añadir padding '=' si es necesario
    const pad = base64.length % 4;
    if (pad) {
      if (pad === 1) return null;
      base64 += new Array(5 - pad).join('=');
    }

    // Decodificar Base64 respetando caracteres UTF-8
    const rawData = atob(base64);
    const output = decodeURIComponent(
      Array.prototype.map
        .call(rawData, (c: string) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    return JSON.parse(output) as T;
  } catch {
    return null;
  }
}

/**
 * Determina si un token JWT ha expirado.
 * @param token Token JWT
 * @param offsetSeconds Margen de seguridad en segundos (por defecto 10s antes del vencimiento)
 */
export function isTokenExpired(token: string | null | undefined, offsetSeconds = 10): boolean {
  const payload = decodeJwt<JwtPayload>(token);
  if (!payload || !payload.exp) {
    // Si no tiene exp, se asume inválido o caducado por seguridad
    return true;
  }

  const expirationDate = payload.exp * 1000;
  const nowWithOffset = Date.now() + offsetSeconds * 1000;
  return expirationDate <= nowWithOffset;
}

/**
 * Obtiene la fecha y hora de expiración de un JWT.
 */
export function getTokenExpirationDate(token: string | null | undefined): Date | null {
  const payload = decodeJwt<JwtPayload>(token);
  if (!payload || !payload.exp) return null;

  return new Date(payload.exp * 1000);
}
