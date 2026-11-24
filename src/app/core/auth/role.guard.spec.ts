import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';
import { roleGuard, permissionGuard } from './role.guard';
import { AuthService } from './auth.service';

describe('roleGuard & permissionGuard', () => {
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let routerSpy: jasmine.SpyObj<Router>;
  const mockState = {} as RouterStateSnapshot;

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', [
      'isAuthenticated',
      'hasAnyRole',
      'hasPermission',
    ]);
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        { provide: Router, useValue: routerSpy },
      ],
    });
  });

  it('roleGuard should redirect to /login if unauthenticated', () => {
    authServiceSpy.isAuthenticated.and.returnValue(false);
    const route = { data: { roles: ['superadministrador'] } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() => roleGuard(route, mockState));

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);
  });

  it('roleGuard should deny access and redirect to /dashboard when role is not allowed', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);
    authServiceSpy.hasAnyRole.and.returnValue(false);
    const route = { data: { roles: ['superadministrador'] } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() => roleGuard(route, mockState));

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });

  it('roleGuard should allow access when role matches', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);
    authServiceSpy.hasAnyRole.and.returnValue(true);
    const route = { data: { roles: ['superadministrador'] } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() => roleGuard(route, mockState));

    expect(result).toBeTrue();
  });

  it('permissionGuard should check required permission and redirect on failure', () => {
    authServiceSpy.isAuthenticated.and.returnValue(true);
    authServiceSpy.hasPermission.and.returnValue(false);
    const route = { data: { permission: 'AREA_CREATE' } } as unknown as ActivatedRouteSnapshot;

    const result = TestBed.runInInjectionContext(() => permissionGuard(route, mockState));

    expect(result).toBeFalse();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});

