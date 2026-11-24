import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import RoleFormComponent from './role-form.component';
import { RolesService } from '../services/roles.service';

describe('RoleFormComponent', () => {
  let fixture: ComponentFixture<RoleFormComponent>;
  let component: RoleFormComponent;
  let rolesServiceMock: { create: jasmine.Spy; findById: jasmine.Spy; update: jasmine.Spy };

  beforeEach(async () => {
    rolesServiceMock = {
      create: jasmine.createSpy('create').and.returnValue(of({ id: 5, name: 'auditor' })),
      findById: jasmine.createSpy('findById').and.returnValue(of({ id: 1, name: 'superadministrador' })),
      update: jasmine.createSpy('update').and.returnValue(of({ id: 1, name: 'superadministrador' })),
    };

    await TestBed.configureTestingModule({
      imports: [RoleFormComponent, NoopAnimationsModule],
      providers: [
        { provide: RolesService, useValue: rolesServiceMock },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should validate required role name and call RolesService.create()', () => {
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(rolesServiceMock.create).not.toHaveBeenCalled();

    component.form.patchValue({ name: 'auditor', description: 'Solo lectura' });
    component.save();
    expect(rolesServiceMock.create).toHaveBeenCalledWith({
      name: 'auditor',
      description: 'Solo lectura',
    });
  });
});
