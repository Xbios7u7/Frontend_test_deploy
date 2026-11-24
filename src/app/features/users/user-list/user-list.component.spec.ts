import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import UserListComponent from './user-list.component';
import { UsersService } from '../services/users.service';
import { RolesService } from '../../roles/services/roles.service';
import { AreasService } from '../../areas/services/areas.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { AuthService } from '../../../core/auth';

describe('UserListComponent', () => {
  let fixture: ComponentFixture<UserListComponent>;
  let component: UserListComponent;

  const emptyPage = { data: [], total: 0, page: 1, limit: 20, totalPages: 0, hasNextPage: false, hasPreviousPage: false };

  const createSetup = async (areaScoped: boolean) => {
    const usersServiceMock = {
      findAll: jasmine.createSpy('findAll').and.returnValue(of({
        ...emptyPage,
        data: [{ id: 'u1', name: 'Pieero Flores', email: 'p@duoc.cl', roleId: 1, areaId: 'a1', isActive: true }],
        total: 1,
        totalPages: 1,
      })),
      findAllByArea: jasmine.createSpy('findAllByArea').and.returnValue(of({
        ...emptyPage,
        data: [{ id: 'u2', name: 'Renato Campos', email: 'r@duoc.cl', roleId: 2, areaId: 'a1', isActive: true }],
        total: 1,
        totalPages: 1,
      })),
    };

    const authServiceMock = {
      isSuperAdmin: () => !areaScoped,
      isAreaAdmin: () => areaScoped,
      userAreaId: () => (areaScoped ? 'a1' : null),
      userAreaName: () => (areaScoped ? 'TI' : null),
      profile: () => ({ id: 'u1', areaId: areaScoped ? 'a1' : null, area: areaScoped ? { id: 'a1', name: 'TI' } : null }),
      hasPermission: () => true,
    };

    await TestBed.configureTestingModule({
      imports: [UserListComponent, NoopAnimationsModule],
      providers: [
        { provide: UsersService, useValue: usersServiceMock },
        { provide: RolesService, useValue: { findAll: () => of(emptyPage) } },
        { provide: AreasService, useValue: { findAll: () => of(emptyPage) } },
        { provide: PermissionsService, useValue: { findAll: () => of(emptyPage) } },
        { provide: AuthService, useValue: authServiceMock },
        { provide: Router, useValue: { url: areaScoped ? '/mi-area/users' : '/users', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { areaScoped } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    return { usersServiceMock };
  };

  it('should load global users when areaScoped is false', async () => {
    const { usersServiceMock } = await createSetup(false);
    expect(component).toBeTruthy();
    expect(component.isAreaScoped).toBeFalse();
    expect(usersServiceMock.findAll).toHaveBeenCalled();
    expect(component.users.length).toBe(1);
  });

  it('should load area-scoped users and disable creation when areaScoped is true', async () => {
    const { usersServiceMock } = await createSetup(true);
    expect(component.isAreaScoped).toBeTrue();
    expect(usersServiceMock.findAllByArea).toHaveBeenCalledWith('a1', jasmine.any(Object));
    expect(component.users[0].name).toBe('Renato Campos');
  });
});
