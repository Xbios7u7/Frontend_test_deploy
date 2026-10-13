import { Injectable } from '@angular/core';

export interface CookieOptions {
  /** Días de expiración (número) o fecha exacta */
  expires?: number | Date;
  /** Ruta donde la cookie es válida. Por defecto '/' */
  path?: string;
  /** Dominio de la cookie */
  domain?: string;
  /** Solo transmitir sobre HTTPS. Por defecto true en HTTPS */
  secure?: boolean;
  /** Política SameSite contra ataques CSRF. Por defecto 'Strict' */
  sameSite?: 'Strict' | 'Lax' | 'None';
}

/**
 * Servicio para gestión segura de cookies en el frontend (JWT, sesiones).
 * Implementa atributos de seguridad recomendados: SameSite=Strict, Secure y Path.
 */
@Injectable({ providedIn: 'root' })
export class CookieService {
  /**
   * Guarda una cookie con opciones de seguridad configurables.
   */
  set(name: string, value: string, options: CookieOptions = {}): void {
    if (typeof document === 'undefined') return;

    let cookieString = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`;

    // Expiración
    if (options.expires) {
      if (typeof options.expires === 'number') {
        const d = new Date();
        d.setTime(d.getTime() + options.expires * 24 * 60 * 60 * 1000);
        cookieString += `; expires=${d.toUTCString()}`;
      } else if (options.expires instanceof Date) {
        cookieString += `; expires=${options.expires.toUTCString()}`;
      }
    }

    // Path
    const path = options.path ?? '/';
    cookieString += `; path=${path}`;

    // Domain
    if (options.domain) {
      cookieString += `; domain=${options.domain}`;
    }

    // Secure (HTTPS)
    const isHttps = typeof location !== 'undefined' && location.protocol === 'https:';
    const secure = options.secure !== undefined ? options.secure : isHttps;
    if (secure) {
      cookieString += '; Secure';
    }

    // SameSite (por defecto 'Strict' para máxima protección contra CSRF)
    const sameSite = options.sameSite ?? 'Strict';
    cookieString += `; SameSite=${sameSite}`;

    document.cookie = cookieString;
  }

  /**
   * Obtiene el valor de una cookie por su nombre.
   */
  get(name: string): string | null {
    if (typeof document === 'undefined') return null;

    const prefix = `${encodeURIComponent(name)}=`;
    const cookies = document.cookie ? document.cookie.split('; ') : [];

    for (const cookie of cookies) {
      if (cookie.startsWith(prefix)) {
        return decodeURIComponent(cookie.substring(prefix.length));
      }
    }

    return null;
  }

  /**
   * Verifica si existe una cookie.
   */
  check(name: string): boolean {
    return this.get(name) !== null;
  }

  /**
   * Elimina una cookie expirándola inmediatamente.
   */
  delete(name: string, path = '/', domain?: string): void {
    if (typeof document === 'undefined') return;

    let cookieString = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}`;
    if (domain) {
      cookieString += `; domain=${domain}`;
    }
    // Para asegurar que coincida con SameSite al borrar
    cookieString += '; SameSite=Strict';

    document.cookie = cookieString;
  }

  /**
   * Obtiene todas las cookies en formato clave-valor.
   */
  getAll(): Record<string, string> {
    if (typeof document === 'undefined') return {};

    const result: Record<string, string> = {};
    const cookies = document.cookie ? document.cookie.split('; ') : [];

    for (const cookie of cookies) {
      const separatorIndex = cookie.indexOf('=');
      if (separatorIndex > -1) {
        const key = decodeURIComponent(cookie.substring(0, separatorIndex));
        const val = decodeURIComponent(cookie.substring(separatorIndex + 1));
        result[key] = val;
      }
    }

    return result;
  }
}
