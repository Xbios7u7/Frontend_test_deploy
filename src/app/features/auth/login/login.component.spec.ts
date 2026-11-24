import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import LoginComponent from './login.component';
import { AuthService } from '../../../core/auth';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let component: LoginComponent;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(async () => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['loginWithGoogle']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create login component and expose test accounts in dev mode', () => {
    expect(component).toBeTruthy();
    expect(component.testAccounts.length).toBeGreaterThan(0);
  });

  it('should call authService.loginWithGoogle() on loginDev()', () => {
    authServiceSpy.loginWithGoogle.and.returnValue(of({ accessToken: 'mock-jwt' }));

    component.loginDev('ren.campos@duocuc.cl');

    expect(authServiceSpy.loginWithGoogle).toHaveBeenCalledWith('dev-token:ren.campos@duocuc.cl');
    expect(component.error()).toBeNull();
  });

  it('should set error signal and stop loading when loginDev() fails', () => {
    authServiceSpy.loginWithGoogle.and.returnValue(
      throwError(() => ({ error: { message: 'Cuenta desactivada' } }))
    );

    component.loginDev('inactivo@duoc.cl');

    expect(component.isLoading()).toBeFalse();
    expect(component.error()).toBe('Cuenta desactivada');
  });
});

