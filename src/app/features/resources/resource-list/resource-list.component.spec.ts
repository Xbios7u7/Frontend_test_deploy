import { TestBed, ComponentFixture } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import ResourceListComponent from './resource-list.component';
import { ResourcesService } from '../services/resources.service';
import { AreasService } from '../../areas/services/areas.service';
import { UsersService } from '../../users/services/users.service';
import { AuthService } from '../../../core/auth';

describe('ResourceListComponent', () => {
  let fixture: ComponentFixture<ResourceListComponent>;
  let component: ResourceListComponent;
  let resourcesServiceMock: { findAll: jasmine.Spy; findAllByArea: jasmine.Spy; findAllByAreaUser: jasmine.Spy };

  const emptyPage = { data: [], total: 0, page: 1, limit: 20, totalPages: 0, hasNextPage: false, hasPreviousPage: false };

  const setup = async (opts: { areaScoped?: boolean; userScoped?: boolean }) => {
    resourcesServiceMock = {
      findAll: jasmine.createSpy('findAll').and.returnValue(of({
        ...emptyPage,
        data: [{ id: 'r1', areaId: 'a1', name: 'Manual SGAR', type: 'DOCUMENT', status: 'ACTIVE' }],
        total: 1,
        totalPages: 1,
      })),
      findAllByArea: jasmine.createSpy('findAllByArea').and.returnValue(of({
        ...emptyPage,
        data: [{ id: 'r2', areaId: 'a1', name: 'Licencia Área', type: 'LICENSE', status: 'ACTIVE' }],
        total: 1,
        totalPages: 1,
      })),
      findAllByAreaUser: jasmine.createSpy('findAllByAreaUser').and.returnValue(of({
        ...emptyPage,
        data: [{ id: 'r3', areaId: 'a1', name: 'Guía Operador', type: 'DOCUMENT', status: 'ACTIVE' }],
        total: 1,
        totalPages: 1,
      })),
    };

    const url = opts.areaScoped ? '/mi-area/resources' : opts.userScoped ? '/mis-recursos' : '/resources';

    await TestBed.configureTestingModule({
      imports: [ResourceListComponent, NoopAnimationsModule],
      providers: [
        { provide: ResourcesService, useValue: resourcesServiceMock },
        { provide: AreasService, useValue: { findAll: () => of({ data: [] }) } },
        { provide: UsersService, useValue: { findAll: () => of({ data: [] }), findAllByArea: () => of({ data: [] }) } },
        {
          provide: AuthService,
          useValue: {
            isSuperAdmin: () => !opts.areaScoped && !opts.userScoped,
            isAreaAdmin: () => Boolean(opts.areaScoped),
            isAreaUser: () => Boolean(opts.userScoped),
            userAreaId: () => 'a1',
            userAreaName: () => 'TI',
            profile: () => ({ id: 'u1', areaId: 'a1', area: { id: 'a1', name: 'TI' } }),
            hasPermission: () => true,
          },
        },
        { provide: Router, useValue: { url, navigate: jasmine.createSpy('navigate') } },
        { provide: ActivatedRoute, useValue: { snapshot: { data: opts } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResourceListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  it('should load global resources for superadmin', async () => {
    await setup({});
    expect(component).toBeTruthy();
    expect(resourcesServiceMock.findAll).toHaveBeenCalled();
    expect(component.resources[0].name).toBe('Manual SGAR');
  });

  it('should load area-scoped resources for area admin', async () => {
    await setup({ areaScoped: true });
    expect(component.isAreaScoped).toBeTrue();
    expect(resourcesServiceMock.findAllByArea).toHaveBeenCalledWith('a1', jasmine.any(Object));
  });

  it('should load user-scoped resources for operator', async () => {
    await setup({ userScoped: true });
    expect(component.isUserScoped).toBeTrue();
    expect(resourcesServiceMock.findAllByAreaUser).toHaveBeenCalledWith('a1', jasmine.any(Object));
  });
});
