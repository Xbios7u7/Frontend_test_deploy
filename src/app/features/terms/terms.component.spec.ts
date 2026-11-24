import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { Router } from '@angular/router';
import TermsComponent from './terms.component';
import { AuthService } from '../../core/auth';

describe('TermsComponent', () => {
  let fixture: ComponentFixture<TermsComponent>;
  let component: TermsComponent;
  let routerSpy: jasmine.SpyObj<Router>;
  let authServiceMock: { isAuthenticated: jasmine.Spy };

  beforeEach(async () => {
    routerSpy = jasmine.createSpyObj<Router>('Router', ['navigate']);
    authServiceMock = { isAuthenticated: jasmine.createSpy('isAuthenticated').and.returnValue(false) };

    await TestBed.configureTestingModule({
      imports: [TermsComponent, NoopAnimationsModule],
      providers: [
        { provide: Router, useValue: routerSpy },
        { provide: AuthService, useValue: authServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TermsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and expose version metadata', () => {
    expect(component).toBeTruthy();
    expect(component.version).toBe('2.1.0');
  });

  it('should navigate to /login when unauthenticated and to /dashboard when authenticated on goBack()', () => {
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/login']);

    authServiceMock.isAuthenticated.and.returnValue(true);
    component.goBack();
    expect(routerSpy.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});

