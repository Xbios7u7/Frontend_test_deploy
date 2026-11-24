import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import AreaListComponent from './area-list.component';
import { AreasService } from '../services/areas.service';
import { PermissionsService } from '../../permissions/services/permissions.service';
import { RolesService } from '../../roles/services/roles.service';

describe('AreaListComponent', () => {
  let fixture: ComponentFixture<AreaListComponent>;
  let component: AreaListComponent;

  const mockAreasPage = {
    data: [{ id: 'a1', name: 'Innovación y Desarrollo', description: 'I+D', isActive: true, createdAt: '', updatedAt: '' }],
    total: 1,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AreaListComponent, NoopAnimationsModule],
      providers: [
        provideRouter([]),
        { provide: AreasService, useValue: { findAll: () => of(mockAreasPage) } },
        { provide: PermissionsService, useValue: { findAll: () => of({ data: [] }) } },
        { provide: RolesService, useValue: { findAll: () => of({ data: [] }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AreaListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should load and list areas and open create modal', () => {
    expect(component).toBeTruthy();
    expect(component.areas.length).toBe(1);
    expect(component.areas[0].name).toBe('Innovación y Desarrollo');

    component.openCreateModal();
    expect(component.isModalOpen).toBeTrue();
    expect(component.areaForm.invalid).toBeTrue();
  });
});
