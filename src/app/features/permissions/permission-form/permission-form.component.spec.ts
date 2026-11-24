import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import PermissionFormComponent from './permission-form.component';
import { PermissionsService } from '../services/permissions.service';

describe('PermissionFormComponent', () => {
  let fixture: ComponentFixture<PermissionFormComponent>;
  let component: PermissionFormComponent;
  let permissionsServiceMock: { create: jasmine.Spy; findById: jasmine.Spy; update: jasmine.Spy };

  beforeEach(async () => {
    permissionsServiceMock = {
      create: jasmine.createSpy('create').and.returnValue(of({ id: 10, key: 'resources.read' })),
      findById: jasmine.createSpy('findById').and.returnValue(of({ id: 1, key: 'users.read', name: 'Ver', module: 'users' })),
      update: jasmine.createSpy('update').and.returnValue(of({ id: 1 })),
    };

    await TestBed.configureTestingModule({
      imports: [PermissionFormComponent, NoopAnimationsModule],
      providers: [
        { provide: PermissionsService, useValue: permissionsServiceMock },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PermissionFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should enforce key pattern (module.action) and call PermissionsService.create()', () => {
    component.form.patchValue({ key: 'badformat', name: 'Ver Recursos', module: 'resources' });
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(permissionsServiceMock.create).not.toHaveBeenCalled();

    component.form.patchValue({ key: 'resources.read', name: 'Ver Recursos', module: 'resources' });
    component.save();
    expect(permissionsServiceMock.create).toHaveBeenCalledWith({
      key: 'resources.read',
      name: 'Ver Recursos',
      module: 'resources',
    });
  });
});
