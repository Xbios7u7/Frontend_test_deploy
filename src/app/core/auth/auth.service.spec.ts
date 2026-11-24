import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { AuthService, UserProfile } from './auth.service';
import { CookieService } from '../services/cookie.service';
import { environment } from '../../../environments/environment';

function createValidJwt(role = 'superadministrador'): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({
    sub: 'user-uuid-1',
    email: 'admin@duoc.cl',
    role,
    exp: Math.floor(Date.now() / 1000) + 3600,
  }));
  return `${header}.${payload}.sig`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let routerSpy: jasmine.SpyObj<Router>;
  let cookieServiceSpy: jasmine.SpyObj<CookieService>;

  beforeEach(() => {
    localStorage.clear();
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
    cookieServiceSpy = jasmine.createSpyObj<CookieService>('CookieService', ['get', 'set', 'delete']);
    cookieServiceSpy.get.and.returnValue(null);

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: Router, useValue: routerSpy },
        { provide: CookieService, useValue: cookieServiceSpy },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('should authenticate with loginWithGoogle(), store token and load profile', () => {
    const validJwt = createValidJwt('superadministrador');
    const mockProfile: UserProfile = {
      id: 'user-uuid-1',
      name: 'Pieero Flores',
      email: 'admin@duoc.cl',
      role: 'superadministrador',
      permissions: ['USER_READ', 'AREA_CREATE'],
    };

    service.loginWithGoogle('google-id-token').subscribe((res) => {
      expect(res.accessToken).toBe(validJwt);
    });

    const loginReq = httpMock.expectOne(`${environment.apis.auth}/auth/google`);
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.body).toEqual({ idToken: 'google-id-token' });
    loginReq.flush({
      accessToken: validJwt,
      user: { email: 'admin@duoc.cl', name: 'Pieero Flores', avatarUrl: null },
    });

    const meReq = httpMock.expectOne(`${environment.apis.auth}/auth/me`);
    expect(meReq.request.method).toBe('GET');
    meReq.flush(mockProfile);

    expect(service.token()).toBe(validJwt);
    expect(service.isAuthenticated()).toBeTrue();
    expect(service.canonicalRole()).toBe('superadministrador');
    expect(service.isSuperAdmin()).toBeTrue();
    expect(service.hasPermission('ANY_PERMISSION')).toBeTrue();
    expect(cookieServiceSpy.set).toHaveBeenCalledWith('sgar_token', validJwt, jasmine.any(Object));
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('should clear signals, cookies and localStorage on logout()', () => {
    const validJwt = createValidJwt('administrador');
    service.loginWithGoogle('google-token').subscribe();

    httpMock.expectOne(`${environment.apis.auth}/auth/google`).flush({ accessToken: validJwt });
    httpMock.expectOne(`${environment.apis.auth}/auth/me`).flush({
      id: 'u-2',
      name: 'Renato Campos',
      email: 'renato@duoc.cl',
      role: 'administrador',
      areaId: 'area-ti',
      permissions: ['RESOURCE_READ'],
    });

    expect(service.isAreaAdmin()).toBeTrue();
    expect(service.hasAnyRole(['administrador', 'superadministrador'])).toBeTrue();

    service.logout();

    const logoutReq = httpMock.expectOne(`${environment.apis.auth}/auth/logout`);
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush({});

    expect(service.token()).toBeNull();
    expect(service.user()).toBeNull();
    expect(service.profile()).toBeNull();
    expect(service.isAuthenticated()).toBeFalse();
    expect(cookieServiceSpy.delete).toHaveBeenCalledWith('auth_token');
    expect(cookieServiceSpy.delete).toHaveBeenCalledWith('sgar_token');
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });
});

