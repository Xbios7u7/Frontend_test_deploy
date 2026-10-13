import { inject } from '@angular/core';
import { CanActivateFn, Router, ActivatedRouteSnapshot } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Guard que protege rutas según el rol del usuario autenticado.
 *
 * Uso en rutas:
 * ```ts
 * {
 *   path: 'users',
 *   canActivate: [roleGuard],
 *   data: { roles: ['superadministrador'] },
 *   loadComponent: () => import('./features/users/user-list/user-list.component'),
 * }
 * ```
 *
 * Roles válidos del backend:
 * - 'superadministrador'
 * - 'administrador'
 * - 'usuario normal'
 */
export const roleGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Si no está autenticado, redirigir al login
  if (!authService.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }

  const allowedRoles: string[] = route.data?.['roles'] ?? [];
  const requiredPermission: string | undefined = route.data?.['permission'];

  // Validar rol si está especificado
  if (allowedRoles.length > 0 && !authService.hasAnyRole(allowedRoles)) {
    router.navigate(['/dashboard']);
    return false;
  }

  // Validar permiso si está especificado
  if (requiredPermission && !authService.hasPermission(requiredPermission)) {
    router.navigate(['/dashboard']);
    return false;
  }

  return true;
};

/**
 * Guard específico para validar un permiso en particular definido en route.data['permission'].
 */
export const permissionGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isAuthenticated()) {
    router.navigate(['/login']);
    return false;
  }

  const requiredPermission: string | undefined = route.data?.['permission'];
  if (!requiredPermission || authService.hasPermission(requiredPermission)) {
    return true;
  }

  router.navigate(['/dashboard']);
  return false;
};

