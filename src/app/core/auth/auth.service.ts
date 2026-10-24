import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CookieService } from '../services/cookie.service';
import { decodeJwt, isTokenExpired, JwtPayload } from './jwt.util';
import { resolveAreaName } from '../utils/area-map.util';

/* ═══════════════════════ INTERFACES ═══════════════════════════ */

export interface GoogleUser {
  googleSub: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
}

/**
 * Perfil completo devuelto por /auth/me del backend.
 * Incluye el rol asignado para poder usar el roleGuard.
 */
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string | null;
  isActive?: boolean;
  roleId?: number;
  role: string | {
    id: number;
    name: string;
    isActive?: boolean;
  };
  areaId?: string | null;
  area?: {
    id: string;
    name: string;
  } | null;
  permissions?: string[];
  lastLoginAt?: string | null;
}

export interface AuthState {
  user: GoogleUser | null;
  profile: UserProfile | null;
  token: string | null;
}

/* ═══════════════════════ SERVICIO ══════════════════════════════ */

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly cookieService = inject(CookieService);
  private readonly authBaseUrl = environment.apis.auth;

  private readonly _authState = signal<AuthState>(this.initAuthState());

  private initAuthState(): AuthState {
    // 1. Priorizar lectura del token JWT desde cookie segura
    const cookieToken = this.cookieService.get('sgar_token') || this.cookieService.get('auth_token');
    const localToken = typeof localStorage !== 'undefined' ? localStorage.getItem('auth_token') : null;
    const candidateToken = cookieToken || localToken;

    // 2. Validar expiración del JWT
    const validToken = candidateToken && !isTokenExpired(candidateToken) ? candidateToken : null;

    if (candidateToken && !validToken) {
      // Token expirado: limpiar cookies y almacenamiento
      this.cookieService.delete('auth_token');
      this.cookieService.delete('sgar_token');
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        localStorage.removeItem('auth_profile');
      }
    } else if (validToken && !cookieToken) {
      // Sincronizar hacia cookie si solo estaba en localStorage
      this.cookieService.set('sgar_token', validToken, {
        expires: 1,
        secure: environment.production,
        sameSite: 'Strict',
        path: '/',
      });
    }

    const storedProfile = validToken ? this.loadFromStorage<UserProfile>('auth_profile') : null;
    let enrichedProfile = storedProfile;
    if (storedProfile) {
      const areaId = storedProfile.areaId || (storedProfile.area && typeof storedProfile.area === 'object' ? storedProfile.area.id : null);
      if (areaId && (!storedProfile.area || !storedProfile.area.name)) {
        const areaName = resolveAreaName(areaId);
        if (areaName) {
          enrichedProfile = {
            ...storedProfile,
            areaId,
            area: { id: areaId, name: areaName },
          };
          try {
            localStorage.setItem('auth_profile', JSON.stringify(enrichedProfile));
          } catch {
            // Ignore storage quota
          }
        }
      }
    }

    return {
      user: validToken ? this.loadFromStorage<GoogleUser>('auth_user') : null,
      profile: enrichedProfile,
      token: validToken,
    };
  }

  /** Usuario básico de Google o inferido desde el perfil autenticado */
  readonly user = computed(() => {
    const u = this._authState().user;
    const p = this._authState().profile;
    if (u) {
      return {
        ...u,
        avatarUrl: p?.avatarUrl !== undefined ? p.avatarUrl : u.avatarUrl,
      };
    }
    if (p) {
      return {
        googleSub: '',
        email: p.email,
        name: p.name,
        avatarUrl: p.avatarUrl ?? null,
        emailVerified: true,
      };
    }
    return null;
  });

  /** Perfil completo con rol y área (cargado desde /auth/me) */
  readonly profile = computed(() => this._authState().profile);

  /** Token JWT de sesión */
  readonly token = computed(() => this._authState().token);

  /** Claims decodificados del token JWT activo */
  readonly tokenClaims = computed<JwtPayload | null>(() => decodeJwt<JwtPayload>(this.token()));

  /** True si hay token activo y vigente */
  readonly isAuthenticated = computed(() => {
    const t = this._authState().token;
    return !!t && !isTokenExpired(t);
  });

  /** Nombre del rol activo recibido del backend */
  readonly userRole = computed(() => {
    const p = this._authState().profile;
    if (!p) return null;
    const r: unknown = p.role;
    if (typeof r === 'string') return r.toLowerCase().trim();
    if (r && typeof r === 'object' && 'name' in r && typeof (r as any).name === 'string') {
      return (r as any).name.toLowerCase().trim();
    }
    return null;
  });

  /**
   * Rol canónico estandarizado:
   * - 'superadministrador': Super Administrador global
   * - 'administrador': Administrador de Área
   * - 'usuario normal': Operador / Usuario de Área
   */
  readonly canonicalRole = computed<'superadministrador' | 'administrador' | 'usuario normal' | null>(() => {
    const r = this.userRole();
    if (!r) return null;
    const lower = r.toLowerCase().trim();
    if (lower.includes('super')) return 'superadministrador';
    if (lower.includes('admin')) return 'administrador';
    if (lower.includes('usuario') || lower.includes('operador') || lower.includes('normal')) return 'usuario normal';
    return null;
  });

  /** ID del área asignada (solo para 'administrador' y 'usuario normal') */
  readonly userAreaId = computed(() => {
    const p = this._authState().profile;
    if (!p) return null;
    if (p.areaId) return p.areaId;
    if (p.area && typeof p.area === 'object' && 'id' in p.area) {
      return p.area.id;
    }
    return null;
  });

  /** Nombre del área asignada (solo para usuarios desde area_admin hacia abajo) */
  readonly userAreaName = computed(() => {
    if (this.isSuperAdmin()) return null;
    const p = this._authState().profile;
    if (!p) return null;
    if (p.area?.name) return p.area.name;
    const areaId = this.userAreaId();
    if (areaId) {
      return resolveAreaName(areaId);
    }
    return null;
  });

  /* ─────────────────────────── LOGIN ─────────────────────────── */

  /**
   * Login con Google: envía el id_token al backend.
   * El backend devuelve el accessToken en la respuesta.
   * Luego carga el perfil completo con /auth/me.
   */
  loginWithGoogle(credential: string): Observable<{ accessToken: string; user?: any }> {
    return this.http
      .post<{ accessToken: string; user?: any }>(`${this.authBaseUrl}/auth/google`, { idToken: credential })
      .pipe(
        tap((res: { accessToken: string; user?: any }) => {
          this._authState.update((s) => ({
            ...s,
            token: res.accessToken,
            user: res.user ? {
              googleSub: '',
              email: res.user.email,
              name: res.user.name,
              avatarUrl: res.user.avatarUrl ?? null,
              emailVerified: true,
            } : s.user,
          }));
          // Almacenar token en Cookie segura (SameSite=Strict, Secure)
          this.cookieService.set('auth_token', res.accessToken, {
            expires: 1,
            secure: environment.production,
            sameSite: 'Strict',
            path: '/',
          });
          this.cookieService.set('sgar_token', res.accessToken, {
            expires: 1,
            secure: environment.production,
            sameSite: 'Strict',
            path: '/',
          });
          localStorage.setItem('auth_token', res.accessToken);
          if (res.user) {
            localStorage.setItem('auth_user', JSON.stringify({
              googleSub: '',
              email: res.user.email,
              name: res.user.name,
              avatarUrl: res.user.avatarUrl ?? null,
              emailVerified: true,
            }));
          }
          // Cargar el perfil completo después del login
          this.loadProfile().subscribe();
        })
      );
  }

  /**
   * Carga el perfil completo desde /auth/me.
   * Requiere token ya guardado (el interceptor lo agrega automáticamente).
   */
  loadProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>(`${this.authBaseUrl}/auth/me`).pipe(
      tap((profile) => {
        const areaId = profile.areaId || (profile.area && typeof profile.area === 'object' ? profile.area.id : null);
        const resolvedName = profile.area?.name || resolveAreaName(areaId);
        const enrichedProfile: UserProfile = {
          ...profile,
          areaId: areaId ?? null,
          area: areaId && resolvedName ? { id: areaId, name: resolvedName } : (profile.area ?? null),
        };
        this._authState.update((s) => ({
          ...s,
          profile: enrichedProfile,
          user: s.user ?? {
            googleSub: '',
            email: profile.email,
            name: profile.name,
            avatarUrl: profile.avatarUrl ?? null,
            emailVerified: true,
          },
        }));
        localStorage.setItem('auth_profile', JSON.stringify(enrichedProfile));
        this.router.navigate(['/dashboard']);
      })
    );
  }

  /* ─────────────────────────── LOGOUT ────────────────────────── */

  logout(): void {
    // Notificar al backend (best-effort, no bloqueante)
    if (this.token()) {
      this.http.post(`${this.authBaseUrl}/auth/logout`, {}).subscribe({ error: () => {} });
    }

    this._authState.set({ user: null, profile: null, token: null });
    // Limpiar cookies de sesión
    this.cookieService.delete('auth_token');
    this.cookieService.delete('sgar_token');
    localStorage.removeItem('auth_user');
    localStorage.removeItem('auth_profile');
    localStorage.removeItem('auth_token');
    this.router.navigate(['/login']);
  }

  /* ─────────────────────────── PERMISOS ──────────────────────── */

  /**
   * Verifica si el usuario tiene un rol específico, soportando
   * variantes y nombres canónicos ('administrador', 'administrador de área', etc.)
   */
  hasRole(role: string): boolean {
    if (!role) return false;
    const target = role.toLowerCase().trim();
    const canonical = this.canonicalRole();
    if (canonical) {
      if (target === canonical) return true;
      if (canonical === 'superadministrador' && (target === 'superadmin' || target === 'superadministrador')) return true;
      if (canonical === 'administrador' && (target === 'administrador' || target.includes('área') || target.includes('area') || target === 'admin')) return true;
      if (canonical === 'usuario normal' && (target === 'usuario normal' || target === 'operador' || target === 'usuario')) return true;
    }
    const raw = this.userRole();
    return !!raw && raw === target;
  }

  /** Verifica si el usuario tiene al menos uno de los roles proporcionados */
  hasAnyRole(roles: string[]): boolean {
    if (!roles || roles.length === 0) return true;
    return roles.some((r) => this.hasRole(r));
  }

  /** True si es superadministrador */
  isSuperAdmin(): boolean {
    return this.canonicalRole() === 'superadministrador';
  }

  /** True si es administrador de área */
  isAreaAdmin(): boolean {
    return this.canonicalRole() === 'administrador';
  }

  /** True si es usuario normal / operador */
  isAreaUser(): boolean {
    return this.canonicalRole() === 'usuario normal';
  }

  /** Alias para isAreaUser */
  isOperator(): boolean {
    return this.isAreaUser();
  }

  /** Lista de permisos del usuario activo */
  readonly permissions = computed(() => this._authState().profile?.permissions ?? []);

  /** Verifica si el usuario tiene un permiso específico (superadministrador tiene todos) */
  hasPermission(permission: string): boolean {
    if (this.isSuperAdmin()) return true;
    return this.permissions().includes(permission);
  }

  /** Actualiza la URL del avatar en el estado de autenticación y localStorage */
  updateAvatarUrl(url: string | null): void {
    this._authState.update((state) => {
      const updatedProfile = state.profile ? { ...state.profile, avatarUrl: url } : null;
      if (updatedProfile) {
        localStorage.setItem('auth_profile', JSON.stringify(updatedProfile));
      }
      return {
        ...state,
        profile: updatedProfile,
      };
    });
  }

  /* ─────────────────────────── HELPERS ───────────────────────── */

  private loadFromStorage<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}
