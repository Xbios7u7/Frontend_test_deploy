import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PermissionsService } from './permissions.service';
import { environment } from '../../../../environments/environment';

describe('Feature PermissionsService', () => {
  let service: PermissionsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PermissionsService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PermissionsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should list paginated permissions filtered by module', () => {
    service.findAll({ page: 1, limit: 20, module: 'users' }).subscribe((res) => {
      expect(res.data.length).toBe(1);
      expect(res.data[0].key).toBe('users.read');
    });

    const req = httpMock.expectOne((r) =>
      r.url === `${environment.apis.permissions}/admin/permissions` &&
      r.params.get('module') === 'users'
    );
    expect(req.request.method).toBe('GET');
    req.flush({
      data: [{ id: 1, key: 'users.read', name: 'Ver Usuarios', module: 'users', isActive: true, createdAt: '', updatedAt: '' }],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it('should create a permission via POST', () => {
    service.create({ key: 'resources.export', name: 'Exportar', module: 'resources' }).subscribe();
    const req = httpMock.expectOne(`${environment.apis.permissions}/admin/permissions`);
    expect(req.request.method).toBe('POST');
    req.flush({ id: 2, key: 'resources.export' });
  });
});

