import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ResourcesService } from './resources.service';
import { AuthService } from '../../../core/auth/auth.service';
import { environment } from '../../../../environments/environment';

describe('Feature ResourcesService', () => {
  let service: ResourcesService;
  let httpMock: HttpTestingController;
  let authServiceSpy: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    authServiceSpy = jasmine.createSpyObj<AuthService>('AuthService', ['isAreaAdmin']);
    authServiceSpy.isAreaAdmin.and.returnValue(false);

    TestBed.configureTestingModule({
      providers: [
        ResourcesService,
        { provide: AuthService, useValue: authServiceSpy },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    service = TestBed.inject(ResourcesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should filter resources by type and status', () => {
    service.findAll({ type: 'DOCUMENT', status: 'ACTIVE' }).subscribe((res) => {
      expect(res.total).toBe(1);
    });

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.resources}/admin/resources` &&
      r.params.get('type') === 'DOCUMENT' &&
      r.params.get('status') === 'ACTIVE'
    );
    expect(req.request.method).toBe('GET');
    req.flush({ data: [], total: 1, page: 1, limit: 20, totalPages: 1, hasNextPage: false, hasPreviousPage: false });
  });

  it('should query area-admin scoped resources endpoint', () => {
    service.findAllByArea('area-ti').subscribe();

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.resources}/area-admin/areas/area-ti/resources`
    );
    expect(req.request.method).toBe('GET');
    req.flush({ data: [], total: 0, page: 1, limit: 20, totalPages: 0, hasNextPage: false, hasPreviousPage: false });
  });
});

