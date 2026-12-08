import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import RoleListComponent from './role-list.component';
import { RolesService } from '../services/roles.service';
import { PermissionsService } from '../../permissions/services/permissions.service';

describe('RoleListComponent', () => {
  let fixture: ComponentFixture<RoleListComponent>;
  let component: RoleListComponent;

  const rolesPage = {
    data: [{ id: 1, name: 'superadministrador', description: 'Global', isActive: true, createdAt: '', updatedAt: '' }],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RoleListComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: RolesService, useValue: { findAll: () => of(rolesPage), getPermissions: () => of([]) } },
        { provide: PermissionsService, useValue: { findAll: () => of({ data: [{ id: 1, key: 'users.read', name: 'Ver', module: 'users', isActive: true }] }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load roles and active permissions on init', () => {
    expect(component).toBeTruthy();
    expect(component.roles.length).toBe(1);
    expect(component.roles[0].name).toBe('superadministrador');
    expect(component.allPermissions.length).toBe(1);
  });

  it('should open permissions modal cleanly from role detail modal', () => {
    component.openViewModal(component.roles[0]);
    expect(component.isModalOpen).toBeTrue();
    expect(component.selectedRole).toBe(component.roles[0]);

    component.openPermissionsFromDetail();
    expect(component.isModalOpen).toBeFalse();
    expect(component.isPermissionsModalOpen).toBeTrue();
    expect(component.roleForPermissions?.id).toBe(1);
  });
});
