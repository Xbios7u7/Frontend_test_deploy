import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import ResourceFormComponent from './resource-form.component';
import { ResourcesService } from '../services/resources.service';
import { AreasService } from '../../areas/services/areas.service';
import { AuthService } from '../../../core/auth';

describe('ResourceFormComponent', () => {
  let fixture: ComponentFixture<ResourceFormComponent>;
  let component: ResourceFormComponent;

  const setup = async (areaScoped: boolean) => {
    await TestBed.configureTestingModule({
      imports: [ResourceFormComponent, NoopAnimationsModule],
      providers: [
        { provide: ResourcesService, useValue: { create: () => of({ id: 'r1' }), createByArea: () => of({ id: 'r2' }) } },
        { provide: AreasService, useValue: { findAll: () => of({ data: [{ id: 'a1', name: 'TI', isActive: true }] }) } },
        {
          provide: AuthService,
          useValue: {
            isSuperAdmin: () => !areaScoped,
            isAreaAdmin: () => areaScoped,
            isAreaUser: () => false,
            userAreaId: () => (areaScoped ? 'a1' : null),
          },
        },
        { provide: Router, useValue: { url: areaScoped ? '/mi-area/resources/new' : '/resources/new', navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: { areaScoped }, paramMap: { get: () => null } } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourceFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should require name, type, status and areaId in global mode', async () => {
    await setup(false);
    expect(component).toBeTruthy();
    expect(component.form.invalid).toBeTrue();

    component.form.patchValue({ name: 'Licencia IDE', type: 'LICENSE', status: 'ACTIVE', areaId: 'a1' });
    expect(component.form.valid).toBeTrue();
  });

  it('should prefill and lock areaId when areaScoped is true', async () => {
    await setup(true);
    expect(component.areaLocked).toBeTrue();
    expect(component.form.get('areaId')?.disabled).toBeTrue();
    expect(component.form.getRawValue().areaId).toBe('a1');
  });
});
