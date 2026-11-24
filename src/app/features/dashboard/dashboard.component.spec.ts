import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import DashboardComponent from './dashboard.component';
import { AuthService } from '../../core/auth';
import { UsersService } from '../users/services/users.service';
import { AreasService } from '../areas/services/areas.service';
import { RolesService } from '../roles/services/roles.service';
import { ResourcesService } from '../resources/services/resources.service';
import { AuditService } from '../audit/services/audit.service';

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;

  const emptyPage = { data: [], total: 3, page: 1, limit: 1, totalPages: 3, hasNextPage: true, hasPreviousPage: false };

  beforeEach(async () => {
    const authServiceMock = {
      isSuperAdmin: () => true,
      isAreaAdmin: () => false,
      isAreaUser: () => false,
      userRole: () => 'superadministrador',
      userAreaId: () => null,
      userAreaName: () => null,
      profile: () => ({ id: 'u1', name: 'Pieero Flores', email: 'p@duoc.cl', role: 'superadministrador' }),
    };

    await TestBed.configureTestingModule({
      imports: [DashboardComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authServiceMock },
        { provide: UsersService, useValue: { findAll: () => of(emptyPage) } },
        { provide: AreasService, useValue: { findAll: () => of(emptyPage) } },
        { provide: RolesService, useValue: { findAll: () => of(emptyPage) } },
        { provide: ResourcesService, useValue: { findAll: () => of(emptyPage), findAllByArea: () => of(emptyPage) } },
        { provide: AuditService, useValue: { findAll: () => of(emptyPage), findAllByArea: () => of(emptyPage) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and compute global Super Admin dashboard title and roleBadge', () => {
    expect(component).toBeTruthy();
    expect(component.dashboardTitle()).toBe('Panel de Administración Global');
    expect(component.roleBadge().label).toBe('Super Admin');
    expect(component.stats().length).toBeGreaterThan(0);
  });
});

