import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import AreaFormComponent from './area-form.component';
import { AreasService } from '../services/areas.service';

describe('AreaFormComponent', () => {
  let fixture: ComponentFixture<AreaFormComponent>;
  let component: AreaFormComponent;
  let areasServiceMock: { create: jasmine.Spy; findById: jasmine.Spy; update: jasmine.Spy };

  beforeEach(async () => {
    areasServiceMock = {
      create: jasmine.createSpy('create').and.returnValue(of({ id: 'a1', name: 'Recursos Humanos' })),
      findById: jasmine.createSpy('findById').and.returnValue(of({ id: 'a1', name: 'TI' })),
      update: jasmine.createSpy('update').and.returnValue(of({ id: 'a1', name: 'TI' })),
    };

    await TestBed.configureTestingModule({
      imports: [AreaFormComponent, NoopAnimationsModule],
      providers: [
        { provide: AreasService, useValue: areasServiceMock },
        { provide: Router, useValue: { navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AreaFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should validate required name before calling AreasService.create()', () => {
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(areasServiceMock.create).not.toHaveBeenCalled();

    component.form.patchValue({ name: 'Recursos Humanos', description: 'Gestión de personas' });
    component.save();
    expect(areasServiceMock.create).toHaveBeenCalledWith({
      name: 'Recursos Humanos',
      description: 'Gestión de personas',
    });
  });
});
