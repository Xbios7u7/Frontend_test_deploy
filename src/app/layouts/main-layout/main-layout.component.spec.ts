import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MainLayoutComponent } from './main-layout.component';
import { AuthService } from '../../core/auth';
import { UsersService } from '../../features/users/services/users.service';

describe('MainLayoutComponent', () => {
  let fixture: ComponentFixture<MainLayoutComponent>;
  let component: MainLayoutComponent;
  let authServiceMock: any;
  let usersServiceSpy: jasmine.SpyObj<UsersService>;

  beforeEach(async () => {
    authServiceMock = {
      isAuthenticated: () => true,
      profile: () => ({ id: 'u1', name: 'Pieero', email: 'p@duoc.cl', role: 'superadministrador' }),
      user: () => ({ email: 'p@duoc.cl', name: 'Pieero', avatarUrl: null }),
      isSuperAdmin: () => true,
      isAreaAdmin: () => false,
      isAreaUser: () => false,
      userRole: () => 'superadministrador',
      userAreaName: () => null,
      hasAnyRole: (roles: string[]) => roles.includes('superadministrador'),
      hasPermission: () => true,
      updateAvatarUrl: jasmine.createSpy('updateAvatarUrl'),
      logout: jasmine.createSpy('logout'),
    };

    usersServiceSpy = jasmine.createSpyObj<UsersService>('UsersService', ['getMyAvatar']);
    usersServiceSpy.getMyAvatar.and.returnValue(of({ url: 'https://s3.local/avatar.png' } as any));

    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: UsersService, useValue: usersServiceSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and compute Super Admin roleBadge and global nav sections', () => {
    expect(component).toBeTruthy();
    expect(component.roleBadge().label).toBe('Super Admin');
    const sectionTitles = component.filteredSections().map((s) => s.title);
    expect(sectionTitles).toContain('General');
    expect(sectionTitles).toContain('Administración Global');
    expect(sectionTitles).not.toContain('Mi Área');
  });

  it('should toggle sidebar collapsed state', () => {
    expect(component.collapsed()).toBeFalse();
    component.toggleSidebar();
    expect(component.collapsed()).toBeTrue();
  });
});

