import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { RolesService } from './roles.service';
import { environment } from '../../../../environments/environment';

describe('Feature RolesService', () => {
  let service: RolesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [RolesService, provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(RolesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('should list paginated roles and fetch role by id', () => {
    service.findAll({ page: 1, limit: 20 }).subscribe((res) => {
      expect(res.data.length).toBe(1);
      expect(res.data[0].name).toBe('superadministrador');
    });

    const listReq = httpMock.expectOne((r) => r.url === `${environment.apis.roles}/admin/roles`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush({
      data: [{ id: 1, name: 'superadministrador', description: 'Global', isActive: true, createdAt: '', updatedAt: '' }],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });

    service.findById(1).subscribe((role) => {
      expect(role.id).toBe(1);
    });
    const oneReq = httpMock.expectOne(`${environment.apis.roles}/admin/roles/1`);
    expect(oneReq.request.method).toBe('GET');
    oneReq.flush({ id: 1, name: 'superadministrador' });
  });

  it('should create and update a role', () => {
    service.create({ name: 'auditor', description: 'Solo lectura' }).subscribe();
    const postReq = httpMock.expectOne(`${environment.apis.roles}/admin/roles`);
    expect(postReq.request.method).toBe('POST');
    postReq.flush({ id: 4, name: 'auditor' });

    service.update(4, { description: 'Auditoría' }).subscribe();
    const patchReq = httpMock.expectOne(`${environment.apis.roles}/admin/roles/4`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush({ id: 4, name: 'auditor', description: 'Auditoría' });
  });
});

