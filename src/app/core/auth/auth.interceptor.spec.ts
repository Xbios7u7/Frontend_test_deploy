import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';
import { CookieService } from '../services/cookie.service';
import { ApiGatewayService } from '../services/api-gateway.service';

function createValidJwt(): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) + 3600 }));
  return `${header}.${payload}.sig`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let cookieServiceSpy: jasmine.SpyObj<CookieService>;
  let gatewaySpy: jasmine.SpyObj<ApiGatewayService>;

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['token', 'logout']);
    cookieServiceSpy = jasmine.createSpyObj<CookieService>('CookieService', ['get']);
    gatewaySpy = jasmine.createSpyObj<ApiGatewayService>('ApiGatewayService', ['getGatewayHeaders']);
    gatewaySpy.getGatewayHeaders.and.returnValue({});

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authServiceSpy },
        { provide: CookieService, useValue: cookieServiceSpy },
        { provide: ApiGatewayService, useValue: gatewaySpy },
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should attach Authorization Bearer header and withCredentials on relative URLs', () => {
    const validJwt = createValidJwt();
    cookieServiceSpy.get.and.returnValue(validJwt);

    http.get('/api/users').subscribe();

    const req = httpMock.expectOne('/api/users');
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${validJwt}`);
    expect(req.request.withCredentials).toBeTrue();
    req.flush([]);
  });

  it('should call authService.logout() when backend responds with 401 Unauthorized', () => {
    const validJwt = createValidJwt();
    cookieServiceSpy.get.and.returnValue(validJwt);
    let capturedStatus = 0;

    http.get('/api/resources').subscribe({
      error: (err) => {
        capturedStatus = err.status;
      },
    });

    const req = httpMock.expectOne('/api/resources');
    req.flush('Unauthorized', { status: 401, statusText: 'Unauthorized' });

    expect(capturedStatus).toBe(401);
    expect(authServiceSpy.logout).toHaveBeenCalled();
  });

  it('should prevent request and call logout() when local token is already expired', () => {
    const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({ sub: 'u1', exp: Math.floor(Date.now() / 1000) - 120 }));
    cookieServiceSpy.get.and.returnValue(`${header}.${payload}.sig`);

    let errored = false;
    http.get('/api/areas').subscribe({
      error: () => {
        errored = true;
      },
    });

    httpMock.expectNone('/api/areas');
    expect(errored).toBeTrue();
    expect(authServiceSpy.logout).toHaveBeenCalled();
  });
});

