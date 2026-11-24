import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import PermissionListComponent from './permission-list.component';
import { PermissionsService } from '../services/permissions.service';
import { AreasService } from '../../areas/services/areas.service';

describe('PermissionListComponent', () => {
  let fixture: ComponentFixture<PermissionListComponent>;
  let component: PermissionListComponent;

  const permsPage = {
    data: [{ id: 1, key: 'users.read', name: 'Ver Usuarios', module: 'users', isActive: true, createdAt: '', updatedAt: '' }],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PermissionListComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: PermissionsService, useValue: { findAll: () => of(permsPage) } },
        { provide: AreasService, useValue: { findAll: () => of({ data: [] }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PermissionListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load permissions and validate create modal form pattern', () => {
    expect(component).toBeTruthy();
    expect(component.permissions.length).toBe(1);
    expect(component.permissions[0].key).toBe('users.read');

    component.openCreateModal();
    expect(component.isModalOpen).toBeTrue();
    component.permissionForm.patchValue({ key: 'invalid', name: 'Test', module: 'users' });
    expect(component.permissionForm.get('key')?.invalid).toBeTrue();
  });
});
