import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import UserFormComponent from './user-form.component';
import { UsersService } from '../services/users.service';
import { RolesService } from '../../roles/services/roles.service';
import { AreasService } from '../../areas/services/areas.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { AuthService } from '../../../core/auth';

describe('UserFormComponent', () => {
  let fixture: ComponentFixture<UserFormComponent>;
  let component: UserFormComponent;
  let usersServiceMock: { create: jasmine.Spy };

  const emptyPage = { data: [], total: 0, page: 1, limit: 100, totalPages: 0, hasNextPage: false, hasPreviousPage: false };

  beforeEach(async () => {
    usersServiceMock = {
      create: jasmine.createSpy('create').and.returnValue(of({ id: 'u-new' })),
    };

    await TestBed.configureTestingModule({
      imports: [UserFormComponent, NoopAnimationsModule],
      providers: [
        { provide: UsersService, useValue: usersServiceMock },
        { provide: RolesService, useValue: { findAll: () => of(emptyPage) } },
        { provide: AreasService, useValue: { findAll: () => of(emptyPage) } },
        { provide: PermissionsService, useValue: { findAll: () => of(emptyPage) } },
        { provide: AuthService, useValue: { isSuperAdmin: () => true, isAreaAdmin: () => false, userAreaId: () => null } },
        { provide: Router, useValue: { url: '/users/new', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: {}, paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize invalid reactive form with required name and email', () => {
    expect(component).toBeTruthy();
    expect(component.form.invalid).toBeTrue();

    component.form.patchValue({ name: 'Renato', email: 'correo-invalido' });
    expect(component.form.get('email')?.invalid).toBeTrue();
  });
});
