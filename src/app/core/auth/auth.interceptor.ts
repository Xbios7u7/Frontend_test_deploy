import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';
import { CookieService } from '../services/cookie.service';
import { ApiGatewayService } from '../services/api-gateway.service';
import { isTokenExpired } from './jwt.util';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const cookieService = inject(CookieService);
  const apiGatewayService = inject(ApiGatewayService);

  // 1. Obtener token: priorizar cookie segura, con fallback al estado de AuthService
  const cookieToken = cookieService.get('sgar_token') || cookieService.get('auth_token');
  const token = cookieToken || authService.token();

  // 2. Si el token está expirado, cerrar sesión preventivamente
  if (token && isTokenExpired(token)) {
    authService.logout();
    return throwError(() => new Error('Sesión expirada. Por favor vuelve a iniciar sesión.'));
  }

  // 3. Preparar cabeceras: Bearer token + Cabeceras de trazabilidad para API Gateway
  const headersToSet: Record<string, string> = {
    ...apiGatewayService.getGatewayHeaders(),
  };

  if (token) {
    headersToSet['Authorization'] = `Bearer ${token}`;
  }

  // 4. Clonar petición con headers. withCredentials se aplica en URLs relativas (proxy/Gateway) o si se especifica en environment
  const isRelativeUrl = req.url.startsWith('/') || req.url.startsWith('./');
  const allowCredentials = isRelativeUrl || Boolean((environment as any).apiGateway?.withCredentials);

  const authReq = req.clone({
    setHeaders: headersToSet,
    withCredentials: allowCredentials,
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      // 401 Unauthorized: token vencido, revocado o sesión inválida
      if (error.status === 401) {
        authService.logout();
      }
      return throwError(() => error);
    })
  );
};

